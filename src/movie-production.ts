import type { Career, Year } from './career.ts';
import { roles, type Role } from './career-data.ts';
import { isPost, isPromo, isShoot, validProductionWork, type ContractTerms, type FilmResult, type ProductionWork } from './production-work.ts';
import { dateMs, day, epoch } from './game-calendar.ts';

export type ActingPay = { gross: number; agent: number; manager: number; negotiated?: number };
export type CastingRound = 'Callback Requested' | 'Screen Test Requested' | 'Chemistry Read Requested';
export type MovieCast = {
  auditioned?: boolean;
  round?: CastingRound; decision?: 'Rejected' | 'Withdrawn' | 'Offer Declined' | 'Recast';
  terms?: ContractTerms; work?: ProductionWork[]; wrappedAt?: number; terminated?: boolean; result?: FilmResult;
  role: string;
  reviewedAt: number;
  callback: boolean;
  contract?: { signedAt: number; pay: ActingPay };
};

export const movieStatuses = [
  'In Development', 'Casting', 'Pre-production', 'Principal Photography',
  'Post-production', 'Completed', 'Completed', 'Released',
] as const;

export const isMovie = (role: Role) => !['theatre', 'indie-voice', 'local-commercial', 'studio-tv'].includes(role.id);

export function castingPeriod(role: Role, year: Year): [number, number] {
  if (!role.historical) return [role.opens, role.closes];
  const release = (Date.parse(role.historical.release) - epoch(year)) / dateMs;
  const [first, last] = role.historical.castingLead;
  return [release - first, release - last];
}

export function productionSchedule(role: Role, year: Year, now = Number.NEGATIVE_INFINITY) {
  const windows = roles.filter(part => part.production === role.production).map(part => castingPeriod(part, year));
  const open = Math.min(...windows.map(([start]) => start));
  const close = Math.max(...windows.map(([, end]) => end));
  const baseRelease = role.historical ? (Date.parse(role.historical.release) - epoch(year)) / dateMs : close + (role.tier && role.tier >= 4 ? 160 : 90);
  const filming = close + (role.tier && role.tier >= 4 ? 18 : 10);
  const post = filming + Math.floor((baseRelease - filming) * 0.4);
  const delay = distributionDelay(role);
  const release = baseRelease + (now >= post * day ? delay : 0);
  const completed = release - Math.max(4, Math.floor((release - post) * 0.35));
  const dates = [open - 90, open, open + 1, filming, post, completed, release - 3, release];
  return movieStatuses.map((status, i) => ({ status, minute: dates[i] * day }));
}

export function productionCancelled(role: Role, year: Year, minute: number) {
  return role.cancelDaysBeforeFilming !== undefined
    && minute >= productionSchedule(role, year)[3].minute - role.cancelDaysBeforeFilming * day;
}

export function productionStatus(role: Role, year: Year, minute: number) {
  if (productionCancelled(role, year, minute)) return 'Cancelled';
  const stages = productionSchedule(role, year, minute);
  return stages.reverse().find(stage => stage.minute <= minute)?.status ?? 'In Development';
}

export function distributionDelay(role: Role) {
  return !role.historical && ['last-take', 'studio-prestige'].includes(role.id) ? 14 : 0;
}

export function actorSchedule(role: Role, year: Year, signedAt: number) {
  const [, , , filming, post, , awaiting, release] = productionSchedule(role, year);
  const wrap = filming.minute + Math.floor((post.minute - filming.minute) / (3 * day)) * day;
  const background = role.role.startsWith('Background performer');
  return [
    { status: 'Contract Signed', minute: signedAt },
    { status: 'Preparing for Role', minute: Math.min(signedAt + day, filming.minute) },
    { status: 'Filming', minute: filming.minute },
    { status: 'Wrapped', minute: wrap },
    ...(!background ? [
      { status: 'Additional Photography / ADR', minute: post.minute + day },
      { status: 'Promotional Duties', minute: awaiting.minute },
    ] : []),
    { status: 'Obligations Completed', minute: background ? wrap + day : release.minute },
  ];
}

export function movieReviewStatus(c: Career, role: Role, cast: MovieCast): string | null {
  if (productionCancelled(role, c.year, c.minute)) return cast.contract ? 'Contract Terminated' : 'Recast';
  if (cast.decision) return cast.decision;
  if (cast.work) {
    if (cast.terminated) return 'Contract Terminated';
    const remaining = cast.work.filter(work => work.status === 'Confirmed' || work.required && work.status === 'Scheduled');
    if (!cast.wrappedAt) {
      if (c.minute === cast.contract?.signedAt) return 'Cast Confirmed';
      if (c.minute >= productionSchedule(role, c.year)[3].minute) return 'Actively Filming';
      return remaining.some(work => work.when <= c.minute + 7 * day) ? 'Pre-production' : 'Cast Confirmed';
    }
    if (c.minute < cast.wrappedAt + day) return 'Cast Wrapped';
    const next = remaining.find(work => isPost(work) || isPromo(work));
    if (next && isPost(next)) return 'Additional Work Required';
    if (next && isPromo(next)) return 'Promotional Obligations';
    return remaining.some(isShoot) ? 'Actively Filming' : 'Commitments Completed';
  }
  if (cast.contract) return actorSchedule(role, c.year, cast.contract.signedAt).reverse().find(stage => stage.minute <= c.minute)!.status;
  if (c.appointment?.role === role.id && cast.callback) return cast.round ?? 'Callback / Screen Test';
  if (c.minute >= productionSchedule(role, c.year)[3].minute) return 'Recast';
  if (c.minute < cast.reviewedAt) return cast.auditioned ? 'Audition Completed' : 'Awaiting Response';
  return cast.callback ? cast.round ?? 'Callback / Screen Test' : cast.terms ? 'Contract Negotiation' : 'Offer Received';
}

export function validMovieCast(c: Career) {
  return Array.isArray(c.movieCast) && new Set(c.movieCast.map(record => record?.role)).size === c.movieCast.length
    && c.movieCast.every(record => {
      const role = roles.find(part => part.id === record?.role);
      return !!role && isMovie(role) && Number.isSafeInteger(record.reviewedAt) && record.reviewedAt >= 0
        && typeof record.callback === 'boolean' && validProductionWork(c, record)
        && (record.round === undefined || ['Callback Requested', 'Screen Test Requested', 'Chemistry Read Requested'].includes(record.round))
        && (record.decision === undefined || !record.contract && ['Rejected', 'Withdrawn', 'Offer Declined', 'Recast'].includes(record.decision)) && (record.contract === undefined || !record.callback
          && !!record.contract?.pay && Number.isSafeInteger(record.contract.signedAt)
          && record.contract.signedAt >= record.reviewedAt && record.contract.signedAt <= c.minute
          && record.contract.signedAt < productionSchedule(role, c.year)[3].minute
          && [record.contract.pay.gross, record.contract.pay.agent, record.contract.pay.manager,
            record.contract.pay.negotiated ?? 0].every(value => Number.isSafeInteger(value) && value >= 0)
          && record.contract.pay.agent + record.contract.pay.manager <= record.contract.pay.gross);
    });
}
