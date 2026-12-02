import { cities, isCityId, type CityId } from './cities.ts';
import { roles, type Role } from './career-data.ts';

export const day = 1440;
export const years = [1996, 2000] as const;
export type Year = typeof years[number];
export type Transport = 'bus' | 'taxi' | 'walk';
type Outcome = 'callback' | 'credit' | 'missed' | 'unprepared' | 'declined';
type Application = { role: string; response: number; score: number };
type Invitation = { role: string; when: number; deadline: number; moved: boolean };
type Appointment = Invitation & { arrived: boolean };
type Portfolio = { resume: boolean; headshot: boolean; training: boolean; reel: boolean; credits: number };
export type Career = {
  version: 3; city: CityId; year: Year; minute: number; cash: number;
  computer: boolean; mobile: boolean; researched: boolean; phoneBook: boolean;
  portfolio: Portfolio; agent: boolean; manager: boolean;
  applications: Application[]; declined: string[];
  appointment: Appointment | null; location: 'home' | 'casting'; outcome: Outcome | null;
};

export function createCareer(city: CityId, year: Year): Career {
  return {
    version: 3, city, year, minute: 480, cash: cities[city].savings, computer: false,
    mobile: false, researched: false, phoneBook: false, agent: false, manager: false,
    portfolio: { resume: false, headshot: false, training: false, reel: false, credits: 0 },
    applications: [], declined: [], appointment: null, location: 'home', outcome: null,
  };
}

export const roleById = (id: string) => roles.find(role => role.id === id);
const epoch = (year: Year) => Date.UTC(year, 2, 18);
const dateMs = 86400000;

export function dated(year: Year, minute: number) {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
    .format(epoch(year) + Math.floor(minute / day) * dateMs);
}

function castingPeriod(role: Role, year: Year): [number, number] {
  if (!role.historical) return [role.opens, role.closes];
  const release = (Date.parse(role.historical.release) - epoch(year)) / dateMs;
  const [first, last] = role.historical.castingLead;
  return [release - first, release - last];
}

export function castingDates(role: Role, year: Year) {
  return castingPeriod(role, year).map(offset => dated(year, offset * day)).join(' – ');
}

export function availableRoles(career: Career) {
  const offset = Math.floor(career.minute / day);
  return roles.filter(role => {
    const [opens, closes] = castingPeriod(role, career.year);
    return offset >= opens && offset <= closes && (!role.city || role.city === career.city)
      && (role.access === 'public' || (role.access === 'agent' ? career.agent : career.portfolio.credits >= 3))
      && (career.researched || career.phoneBook && role.source === 'Industry directory'
        || career.agent && role.access === 'agent' || role.access === 'invite');
  });
}

function requirementMet(c: Career, role: Role) {
  const p = c.portfolio;
  switch (role.requirements) {
    case 'Headshot and résumé': return p.headshot && p.resume;
    case 'Acting training and headshot': return p.training && p.headshot;
    case 'Two professional credits': return p.credits >= 2;
    case 'A demo reel': return p.reel;
    case 'Résumé': return p.resume;
    default: return true;
  }
}

function portfolioScore(c: Career) {
  return Number(c.portfolio.resume) + Number(c.portfolio.headshot) * 2 + Number(c.portfolio.training)
    + Number(c.portfolio.reel) + c.portfolio.credits + Number(c.agent);
}

export function applicationBlock(c: Career, role: Role) {
  const previous = c.applications.find(app => app.role === role.id);
  if (previous && (responseFor(c, previous) !== 'portfolio' || portfolioScore(c) <= previous.score)) return 'Already submitted';
  if (!availableRoles(c).includes(role)) return 'This listing is closed or unavailable';
  if (!requirementMet(c, role)) return `Requires ${role.requirements}`;
  if (role.channel === 'call' && (c.minute % day < 9 * 60 || c.minute % day >= 17 * 60)) return 'Casting desk hours 9 AM–5 PM';
  if (c.cash < applicationCost(c, role)) return 'Insufficient funds';
  return '';
}

export function applicationCost(c: Career, role: Role) {
  if (role.channel === 'mail') return 150;
  if ((role.channel === 'email' || role.channel === 'online') && !c.computer) return 300;
  return 0;
}

export function apply(c: Career, role: Role): Career {
  if (applicationBlock(c, role)) return c;
  const cost = applicationCost(c, role);
  const score = portfolioScore(c);
  const next = advance({ ...c, cash: c.cash - cost }, 10);
  return { ...next, applications: [
    ...c.applications.filter(entry => entry.role !== role.id),
    { role: role.id, response: c.minute + role.reply * day + (role.reply ? (c.agent ? 30 : 60) : 0), score },
  ] };
}

export function responseFor(c: Career, application: Application): 'pending' | 'invited' | 'rejected' | 'no-response' | 'portfolio' {
  if (c.minute < application.response) return 'pending';
  const role = roleById(application.role);
  if (!role) return 'rejected';
  if (role.openCall || role.access === 'invite') return 'invited';
  const seed = [...application.role].reduce((sum, char) => sum + char.charCodeAt(0), c.city === 'new-york' ? 0 : 13);
  const chance = (seed + Math.floor(application.response / day) * 29) % 100;
  if (chance < Math.min(87, 52 + application.score * 8)) return 'invited';
  if (chance >= 90) return 'no-response';
  if (application.score < 2 && chance < 76) return 'portfolio';
  return 'rejected';
}

export function getInvitation(c: Career, app: Application): Invitation | null {
  if (responseFor(c, app) !== 'invited' || c.declined.includes(app.role)) return null;
  const when = (Math.floor(app.response / day) + 1) * day + 11 * 60;
  if (c.minute > when - 60) return null;
  return { role: app.role, when, deadline: when - 60, moved: false };
}

export function confirm(c: Career, invitation: Invitation): Career {
  const app = c.applications.find(entry => entry.role === invitation.role);
  const actual = app && getInvitation(c, app);
  if (!actual || c.appointment) return c;
  const alternative = invitation.moved && !roleById(invitation.role)?.openCall;
  const when = alternative ? actual.when + day : actual.when;
  return { ...c, appointment: { ...actual, when, deadline: when - 60, moved: alternative, arrived: false }, outcome: null };
}

export function decline(c: Career, role: string): Career {
  return { ...c, declined: [...c.declined, role] };
}

export function advance(c: Career, minutes: number): Career {
  const minute = c.minute + minutes;
  if (c.appointment && !c.appointment.arrived && minute > c.appointment.when + 10) {
    return { ...decline(c, c.appointment.role), minute, appointment: null, outcome: 'missed' };
  }
  return { ...c, minute };
}

export function travelDetails(c: Career, method: Transport) {
  const city = cities[c.city];
  if (method === 'taxi') return { minutes: Math.ceil(city.minutes * 0.62), fare: 1250 };
  if (method === 'walk') return { minutes: city.minutes * 2, fare: 0 };
  return { minutes: city.minutes, fare: city.fare };
}

export function departureBlock(c: Career) {
  const appointment = c.appointment;
  if (!appointment || appointment.arrived) return 'No appointment requiring travel';
  if (Math.floor(c.minute / day) !== Math.floor(appointment.when / day)) return 'Travel on the appointment date';
  return '';
}

export function travel(c: Career, method: Transport): Career {
  if (departureBlock(c)) return c;
  const { minutes, fare } = c.location === 'casting' ? { minutes: 0, fare: 0 } : travelDetails(c, method);
  if (c.cash < fare) return c;
  const next = advance({ ...c, cash: c.cash - fare, location: 'casting' }, minutes);
  return next.appointment ? { ...next, appointment: { ...next.appointment, arrived: true } } : next;
}

export function returnHome(c: Career): Career {
  if (c.location !== 'casting' || c.appointment?.arrived) return c;
  return advance({ ...c, location: 'home' }, travelDetails(c, 'walk').minutes);
}

export function readForRole(c: Career, bold: boolean): Career {
  const appointment = c.appointment;
  if (!appointment?.arrived) return c;
  const role = roleById(appointment.role);
  const prepared = role ? requirementMet(c, role) : true;
  const earnsCredit = prepared && c.minute <= appointment.when && (!bold || c.portfolio.training || role?.openCall);
  const credits = c.portfolio.credits + Number(earnsCredit);
  return {
    ...decline(c, appointment.role), minute: Math.max(c.minute, appointment.when) + 12,
    appointment: null, outcome: !prepared ? 'unprepared' : earnsCredit ? 'credit' : 'callback',
    portfolio: { ...c.portfolio, credits, reel: c.portfolio.reel || credits >= 2 },
  };
}

export function parseCareer(input: unknown): Career {
  if (!input || typeof input !== 'object') throw new Error('Invalid save file.');
  const c = input as Career;
  if (c.version === 3 && (c.location === 'home' || c.location === 'casting') && isCityId(c.city) && years.includes(c.year) && Number.isSafeInteger(c.minute) && c.minute >= 0
    && Number.isSafeInteger(c.cash) && c.cash >= 0 && c.portfolio && Number.isSafeInteger(c.portfolio.credits)
    && c.portfolio.credits >= 0
    && [c.computer, c.mobile, c.researched, c.phoneBook, c.agent, c.manager, c.portfolio.resume, c.portfolio.headshot,
      c.portfolio.training, c.portfolio.reel].every(value => typeof value === 'boolean')
    && Array.isArray(c.declined) && c.declined.every(id => typeof id === 'string' && roleById(id))
    && Array.isArray(c.applications) && c.applications.every(a => a && !!roleById(a.role)
      && Number.isSafeInteger(a.response) && Number.isSafeInteger(a.score))
    && (c.appointment === null || c.appointment && !!roleById(c.appointment.role)
      && Number.isSafeInteger(c.appointment.when) && Number.isSafeInteger(c.appointment.deadline)
      && typeof c.appointment.moved === 'boolean' && typeof c.appointment.arrived === 'boolean')
    && (c.outcome === null || ['credit', 'callback', 'missed', 'unprepared', 'declined'].includes(c.outcome))) return c;
  if ((c.version as number) === 1 || (c.version as number) === 2) {
    const legacy = c as unknown as { version: number; city?: unknown; stage?: unknown };
    const city = isCityId(legacy.city) ? legacy.city : 'los-angeles';
    const fresh = createCareer(city, 1996);
    return legacy.stage === 'auditioned'
      ? { ...fresh, outcome: 'credit', portfolio: { ...fresh.portfolio, credits: 1 } } : fresh;
  }
  throw new Error('This save version is unsupported or invalid.');
}
