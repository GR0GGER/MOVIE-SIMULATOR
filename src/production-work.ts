import { staminaFactor } from './conditioning.ts';
import { hungerAppointmentMessage, isTooHungry } from './career-access.ts';
import type { Career } from './career.ts';
import { roles, type Role } from './career-data.ts';
import { changeBalance, day } from './game-calendar.ts';
import { sameDestination, type PlaceId } from './mobility.ts';
import { productionCancelled, productionSchedule, type MovieCast } from './movie-production.ts';
import { hasStaff } from './representation.ts';

const locations = {
  casting: 'Casting office', school: 'Rehearsal studio', photographer: 'Publicity studio', representation: 'Production office', home: 'At home',
} as const;

export const workTypes = {
  script: ['Script distribution and character research', 'home', 120, 'Script supervisor'],
  table: ['Table read', 'school', 120, 'Director and principal cast'],
  fitness: ['Stunt and physical preparation', 'school', 180, 'Stunt coordinator'],
  accent: ['Accent and character coaching', 'school', 120, 'Dialect coach'],
  wardrobe: ['Costume fitting and hair and makeup tests', 'photographer', 90, 'Wardrobe and makeup teams'],
  camera: ['Camera test', 'casting', 90, 'Director of photography'],
  rehearsal: ['Scene rehearsal', 'school', 120, 'Director and scene partners'],
  shoot: ['Shooting day', 'casting', 480, 'Director, crew and scene partners'],
  location: ['Location shoot', 'representation', 420, 'Location crew and scene partners'],
  pickups: ['Pick-up shots', 'casting', 180, 'Second-unit director'],
  adr: ['ADR recording', 'school', 90, 'Sound team'],
  reshoot: ['Reshoot', 'representation', 240, 'Director and scene partners'],
  photo: ['Promotional photoshoot', 'photographer', 90, 'Publicity photographer'],
  epk: ['Electronic press kit interview', 'representation', 90, 'Publicity team'],
  press: ['Press junket and conference', 'representation', 180, 'Press and publicity team'],
  tv: ['Television appearance', 'casting', 90, 'Host and production team'],
  festival: ['Festival screening', 'casting', 180, 'Festival audience'],
  premiere: ['Premiere', 'casting', 180, 'Cast, press and guests'],
} as const satisfies Record<string, readonly [string, keyof typeof locations, number, string]>;

type WorkKind = keyof typeof workTypes;
type WorkStatus = 'Scheduled' | 'Confirmed' | 'Completed' | 'Missed' | 'Cancelled';
export type ProductionWork = {
  id: string; kind: WorkKind; when: number; duration: number; required: boolean;
  status: WorkStatus; scene?: string; difficulty?: number; score?: number; late?: boolean; note?: string;
};
export type ContractTerms = { premium: number; advance: number; travel: number; bonus: number; participation: number; sequel: boolean };
export type FilmResult = { audience: number; critics: number; performance: number; opening: number; domestic: number; international: number; careerGain: number; bonus: number };
export const defaultTerms: ContractTerms = { premium: 0, advance: 0, travel: 0, bonus: 0, participation: 0, sequel: false };
export const initialStanding = { fame: 0, regionalRecognition: 0, reputation: 0, acclaim: 0, appeal: 0, starPower: 0, fans: 0, stress: 0 };
export const workLocation = (work: ProductionWork) => workTypes[work.kind][1] as PlaceId;
export const workPlace = (work: ProductionWork) => locations[workTypes[work.kind][1]];
export const isShoot = (work: ProductionWork) => ['shoot', 'location', 'pickups'].includes(work.kind);
export const isPromo = (work: ProductionWork) => ['photo', 'epk', 'press', 'tv', 'festival', 'premiere'].includes(work.kind);
export const isPost = (work: ProductionWork) => ['adr', 'reshoot'].includes(work.kind);
const pending = (work: ProductionWork) => work.status === 'Scheduled' || work.status === 'Confirmed';
const preparation = (work: ProductionWork) => !isShoot(work) && !isPost(work) && !isPromo(work);
const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)));
export const roleScale = (role: Role) => role.role.startsWith('Background') ? 0
  : role.tier && role.tier >= 4 ? 3 : role.tier && role.tier >= 2 ? 2 : 1;
export const releaseType = (role: Role) => role.historical ? 'Theatrical release'
  : role.id === 'student' ? 'Limited theatrical release'
  : roleScale(role) === 3 ? 'International theatrical release'
  : roleScale(role) === 2 ? 'Wide theatrical release'
  : role.id === 'night-shift' ? 'Direct-to-video release' : 'Limited theatrical release';

export function preparationScore(work: ProductionWork[]) {
  return Math.min(100, work.filter(item => preparation(item) && item.status === 'Completed').length * 14);
}

export function productionPerformance(work: ProductionWork[]) {
  const filmed = work.filter(item => (isShoot(item) || isPost(item)) && item.score !== undefined);
  return filmed.length ? Math.round(filmed.reduce((sum, item) => sum + item.score!, 0) / filmed.length) : null;
}

function overlaps(a: number, duration: number, b: number, length: number, buffer = 60) {
  return a < b + length + buffer && b < a + duration + buffer;
}

export function conflicts(c: Career, when: number, duration: number, except?: string) {
  return (c.appointment && overlaps(when, duration, c.appointment.when, 30))
    || c.movieCast.some(cast => cast.work?.some(work => work.id !== except && pending(work) && (work.required || work.status === 'Confirmed')
      && overlaps(when, duration, work.when, work.duration)));
}

export function scheduleWork(c: Career, role: Role): ProductionWork[] | null {
  const scale = roleScale(role);
  const [, , , filming, post, , , release] = productionSchedule(role, c.year, c.minute);
  const nextDay = (Math.floor(c.minute / day) + 1) * day;
  const planned: ProductionWork[] = [];
  function add(kind: WorkKind, date: number, end: number, required = true, scene?: string, difficulty?: number) {
    const [, , duration] = workTypes[kind];
    for (let when = date; when + duration < end; when += day) {
      if (conflicts(c, when, duration) || planned.some(work => work.required && overlaps(when, duration, work.when, work.duration))) continue;
      planned.push({ id: `${role.id}:${planned.length}`, kind, when, duration, required,
        status: required ? 'Confirmed' : 'Scheduled', ...(scene ? { scene, difficulty } : {}) });
      return true;
    }
    return !required;
  }
  if (scale > 0) {
    const prep: WorkKind[] = ['script', 'wardrobe', ...(scale > 1 ? ['table', 'camera', 'rehearsal'] as const : []),
      ...(scale === 3 ? [role.id.includes('zoolander') || role.id.includes('prestige') ? 'accent' as const : 'fitness' as const] : [])];
    for (const [i, kind] of prep.entries()) {
      if (!add(kind, nextDay + i * day + 13 * 60, filming.minute, i < 2)) return null;
    }
  }
  for (let i = 0; i <= scale; i++) {
    const kind = i && i % 2 ? 'location' : 'shoot';
    const date = filming.minute + i * (scale > 1 ? 3 : 2) * day + (i % 2 ? 8 : 9) * 60;
    if (!add(kind, date, post.minute, true, i ? 'Revised scene and reaction coverage' : 'Opening coverage and key dialogue', 25 + scale * 10 + i * 4)) return null;
  }
  if (scale > 0) {
    add('photo', filming.minute + 5 * day + 14 * 60, post.minute, false);
    if (!add('adr', post.minute + 2 * day + 11 * 60, release.minute, scale > 1)) return null;
    if (scale > 1) {
      add('epk', post.minute + 5 * day + 13 * 60, release.minute, false);
      add('reshoot', post.minute + 9 * day + 9 * 60, release.minute, false, 'Alternate coverage requested in editing', 43 + scale * 9);
      add('press', release.minute - 7 * day + 12 * 60, release.minute, false);
      if (scale === 3) add('tv', release.minute - 4 * day + 13 * 60, release.minute, false);
    }
    if (!add(scale === 1 && !role.historical ? 'festival' : 'premiere', release.minute - day + 18 * 60, release.minute, scale > 1)) return null;
  }
  return planned.sort((a, b) => a.when - b.when);
}

export function workBlock(c: Career, work: ProductionWork) {
  if (work.status !== 'Confirmed') return 'Confirm attendance first.';
  if (workLocation(work) !== 'home' && isTooHungry(c)) return hungerAppointmentMessage;
  if (!sameDestination(c.location, workLocation(work))) return 'Travel to the appointment first.';
  if (c.minute < work.when) return 'Wait until the appointment starts.';
  if (c.minute > work.when + 30) return 'The appointment has closed.';
  if (conflicts(c, c.minute, work.duration, work.id)) return 'This would overlap another commitment.';
  return '';
}

export function changeWork(c: Career, id: string, action: 'confirm' | 'move' | 'cancel'): Career {
  if (c.activity || c.journey) return c;
  const cast = c.movieCast.find(item => item.work?.some(work => work.id === id));
  const work = cast?.work?.find(item => item.id === id);
  if (!cast || !work || !pending(work) || c.minute >= work.when) return c;
  let next: ProductionWork;
  if (action === 'cancel') {
    if (work.required) return c;
    next = { ...work, status: 'Cancelled' };
  } else if (action === 'confirm') {
    if (conflicts(c, work.when, work.duration, id)) return c;
    next = { ...work, status: 'Confirmed' };
  } else {
    const role = roles.find(role => role.id === cast.role)!;
    const [, , , filming, post, , , release] = productionSchedule(role, c.year, c.minute);
    const limit = preparation(work) ? filming.minute : isShoot(work) ? post.minute : release.minute;
    const assistant = hasStaff(c, 'assistant');
    if (!assistant && !c.agent && c.minute + day > work.when) return c;
    const when = work.when + day;
    if (when + work.duration >= limit || conflicts(c, when, work.duration, id)) return c;
    next = { ...work, when, note: assistant ? 'Rescheduled by your assistant.' : 'Rescheduled with production.' };
  }
  return { ...c, movieCast: c.movieCast.map(item => item === cast ? { ...item, work: item.work!.map(entry => entry === work ? next : entry) } : item) };
}

export function finishProductionWork(c: Career, id: string): Career {
  const cast = c.movieCast.find(record => record.work?.some(work => work.id === id));
  const work = cast?.work?.find(item => item.id === id);
  if (!cast || !work || work.status !== 'Confirmed') return c;
  const role = roles.find(role => role.id === cast.role)!;
  const late = c.minute - work.duration > work.when;
  const ready = preparationScore(cast.work!);
  const chemistry = cast.work!.filter(item => ['table', 'rehearsal', 'shoot', 'location'].includes(item.kind) && item.status === 'Completed').length;
  const score = clamp(c.character.acting * staminaFactor(c) * .50 + ready * .27 + c.character.rested * .15
    + c.character.fitness * .08 - c.character.hunger * .07 - c.standing.stress * .10
    + chemistry * 3 + 25 - (work.difficulty ?? 25) * .22 - (late ? 12 : 0));
  const evaluated = isShoot(work) || isPost(work);
  const publicity = isPromo(work);
  const publicist = hasStaff(c, 'publicist');
  const impact = publicity ? (roleScale(role) + 1) * (publicist ? 2 : 1) : 0;
  const revisable = (work.kind === 'shoot' || work.kind === 'location') && score < 65
    ? cast.work!.find(entry => isShoot(entry) && entry.when > work.when && pending(entry) && !entry.note) : undefined;
  const next: ProductionWork = { ...work, status: 'Completed', late,
    ...(evaluated ? { score, note: score >= 65 ? 'Director feedback · Strong take.' : 'Director feedback · Rehearse the next scene before call time.' } : {}) };
  return { ...c, standing: { ...c.standing, stress: clamp(c.standing.stress + (publicity || evaluated ? 4 : -1)),
    fame: clamp(c.standing.fame + impact), regionalRecognition: clamp(c.standing.regionalRecognition + impact),
    fans: c.standing.fans + impact * 50, reputation: clamp(c.standing.reputation + (late ? -2 : work.required ? 1 : 0)) },
    movieCast: c.movieCast.map(item => item === cast ? { ...item, work: item.work!.map(entry => entry === work ? next : entry === revisable
      ? { ...entry, difficulty: (entry.difficulty ?? 25) + 8, note: 'New pages issued after the previous shoot. Review the revised dialogue.' } : entry) } : item) };
}

export function settleProduction(c: Career): Career {
  let next = c;
  const movieCast = c.movieCast.map(cast => {
    if (!cast.contract || !cast.work) return cast;
    const role = roles.find(role => role.id === cast.role)!;
    if (productionCancelled(role, c.year, c.minute)) return cast.terminated ? cast : { ...cast, terminated: true,
      work: cast.work.map(work => pending(work) ? { ...work, status: 'Cancelled' as const, note: 'Production cancelled after financing fell through.' } : work) };
    const current = c.activity?.id === 'production' ? c.activity.role : undefined;
    let misses = 0;
    let work = cast.work.map(item => {
      if (!pending(item) || item.id === current || c.minute <= item.when + 30) return item;
      if (item.required) misses++;
      return { ...item, status: (item.status === 'Confirmed' ? 'Missed' : 'Cancelled') as WorkStatus };
    });
    const mandatoryMisses = work.filter(item => item.required && item.status === 'Missed').length;
    const shoots = work.filter(isShoot);
    const lostRole = shoots.every(item => !pending(item)) && shoots.every(item => item.status !== 'Completed');
    const terminated = !!cast.terminated || mandatoryMisses >= 2 || lostRole;
    if (terminated) work = work.map(item => pending(item) ? { ...item, status: 'Cancelled' } : item);
    if (misses) next = { ...next, standing: { ...next.standing, reputation: clamp(next.standing.reputation - misses * 4),
      stress: clamp(next.standing.stress + misses * 8) } };
    const release = productionSchedule(role, c.year, c.minute).at(-1)!.minute;
    const patch = work.some((item, index) => item !== cast.work![index]) || terminated !== !!cast.terminated;
    if (cast.result || (!cast.wrappedAt && !terminated) || c.minute < release)
      return patch ? { ...cast, work, terminated } : cast;

    const performance = productionPerformance(work) ?? 0;
    const seed = [...role.production].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const awareness = work.filter(item => isPromo(item) && item.status === 'Completed').length;
    const scale = roleScale(role);
    const audience = clamp(44 + seed % 27 + performance * (scale + 1) / 22 + awareness * 2);
    const critics = clamp(audience - 9 + seed % 17);
    const theatrical = releaseType(role).includes('theatrical') || releaseType(role) === 'Theatrical release';
    const opening = theatrical ? Math.round((role.tier ?? (role.historical ? 2 : 1)) ** 3 * audience * 8400) : 0;
    const domestic = Math.round(opening * (2 + audience / 100));
    const international = Math.round(domestic * (role.historical ? .85 : .20));
    const careerGain = terminated ? 0 : Math.round((scale === 0 ? 0.02 : scale / 11) * (performance + audience) / 4);
    const terms = cast.terms ?? defaultTerms;
    const bonus = terminated ? 0 : (audience >= 65 ? terms.bonus : 0) + Math.round((domestic + international) * terms.participation);
    next = changeBalance(next, bonus, 'Release bonus and participation', release, role.production);
    const state = next.standing;
    next = { ...next, standing: { ...state, fame: clamp(state.fame + careerGain), acclaim: clamp(state.acclaim + Math.round(careerGain * critics / 100)),
      appeal: clamp(state.appeal + careerGain), starPower: clamp(state.starPower + Math.floor(careerGain / 2)),
      fans: state.fans + careerGain * 250, reputation: clamp(state.reputation + Math.floor(careerGain / 2)) } };
    return { ...cast, work, terminated, result: { audience, critics, performance, opening, domestic, international, careerGain, bonus } };
  });
  return movieCast.some((cast, i) => cast !== c.movieCast[i]) ? { ...next, movieCast } : next;
}

export function validProductionWork(c: Career, cast: MovieCast) {
  return (cast.work === undefined || !!cast.contract && Array.isArray(cast.work) && cast.work.length <= 32
    && new Set(cast.work.map(work => work?.id)).size === cast.work.length
    && cast.work.every(work => work && work.id.startsWith(`${cast.role}:`) && Object.hasOwn(workTypes, work.kind)
      && Number.isSafeInteger(work.when) && work.when >= cast.contract!.signedAt && work.duration === workTypes[work.kind][2]
      && typeof work.required === 'boolean' && ['Scheduled', 'Confirmed', 'Completed', 'Missed', 'Cancelled'].includes(work.status)
      && (work.score === undefined || Number.isInteger(work.score) && work.score >= 0 && work.score <= 100)))
    && (cast.terms === undefined || typeof cast.terms.sequel === 'boolean'
      && [cast.terms.premium, cast.terms.advance, cast.terms.travel, cast.terms.bonus, cast.terms.participation].every(n => Number.isSafeInteger(n) && n >= 0)
      && cast.terms.premium <= 40 && cast.terms.advance <= 50 && cast.terms.participation <= 1)
    && (cast.wrappedAt === undefined || cast.work?.some(item => isShoot(item) && item.status === 'Completed')
      && Number.isSafeInteger(cast.wrappedAt) && cast.wrappedAt <= c.minute)
    && (cast.result === undefined || !!cast.contract && (!!cast.wrappedAt || !!cast.terminated)
      && Object.values(cast.result).every(n => Number.isSafeInteger(n) && n >= 0));
}
