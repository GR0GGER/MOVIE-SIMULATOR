import type { Career, Year } from './career.ts';
import { roles, type Role } from './career-data.ts';
import { dateMs, day, epoch } from './game-calendar.ts';

export type ActingPay = { gross: number; agent: number; manager: number; negotiated?: number };
export type MovieCast = {
  role: string;
  reviewedAt: number;
  callback: boolean;
  contract?: { signedAt: number; pay: ActingPay };
};

export const movieStatuses = [
  'In Development', 'Greenlit', 'Pre-production', 'Principal Photography',
  'Post-production', 'Completed', 'Awaiting Release', 'Released',
] as const;

export const isMovie = (role: Role) => !['theatre', 'indie-voice', 'local-commercial', 'studio-tv'].includes(role.id);

export function castingPeriod(role: Role, year: Year): [number, number] {
  if (!role.historical) return [role.opens, role.closes];
  const release = (Date.parse(role.historical.release) - epoch(year)) / dateMs;
  const [first, last] = role.historical.castingLead;
  return [release - first, release - last];
}

export function productionSchedule(role: Role, year: Year) {
  const windows = roles.filter(part => part.production === role.production).map(part => castingPeriod(part, year));
  const open = Math.min(...windows.map(([start]) => start));
  const close = Math.max(...windows.map(([, end]) => end));
  const release = role.historical ? (Date.parse(role.historical.release) - epoch(year)) / dateMs : close + 90;
  const filming = close + 10;
  const post = filming + Math.floor((release - filming) * 0.4);
  const completed = release - Math.max(4, Math.floor((release - post) * 0.35));
  const dates = [open - 90, open - 21, open, filming, post, completed, release - 3, release];
  return movieStatuses.map((status, i) => ({ status, minute: dates[i] * day }));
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
  if (cast.contract) return actorSchedule(role, c.year, cast.contract.signedAt).reverse().find(stage => stage.minute <= c.minute)!.status;
  if (c.appointment?.role === role.id && cast.callback) return 'Callback / Screen Test';
  if (c.minute >= productionSchedule(role, c.year)[3].minute) return null;
  if (c.minute < cast.reviewedAt) return 'Under Consideration';
  return cast.callback ? 'Callback / Screen Test' : 'Offer Received';
}

export function validMovieCast(c: Career) {
  return Array.isArray(c.movieCast) && new Set(c.movieCast.map(record => record?.role)).size === c.movieCast.length
    && c.movieCast.every(record => {
      const role = roles.find(part => part.id === record?.role);
      return !!role && isMovie(role) && Number.isSafeInteger(record.reviewedAt) && record.reviewedAt >= 0
        && typeof record.callback === 'boolean' && (record.contract === undefined || !record.callback
          && !!record.contract?.pay && Number.isSafeInteger(record.contract.signedAt)
          && record.contract.signedAt >= record.reviewedAt && record.contract.signedAt <= c.minute
          && record.contract.signedAt < productionSchedule(role, c.year)[3].minute
          && [record.contract.pay.gross, record.contract.pay.agent, record.contract.pay.manager,
            record.contract.pay.negotiated ?? 0].every(value => Number.isSafeInteger(value) && value >= 0)
          && record.contract.pay.agent + record.contract.pay.manager <= record.contract.pay.gross);
    });
}
