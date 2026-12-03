import { initialCondition, recordCoaching, staminaFactor, updateCondition, validCondition } from './conditioning.ts';
import { canUseService, finishVenueService, settleGym, venueServices, type GymMembership, type VenueService } from './venue-services.ts';
import { venueKind, venueOpen } from './venue-hours.ts';
import { isRailMode, needsRailStreetAccess } from './rail-travel.ts';
import { cities, isCityId, type CityId } from './cities.ts';
import { devices, roles, type Role } from './career-data.ts';

import { changeBalance, day, gameDate, mealStockCost, monthKey, monthlyRent, settleRent, type FinancialEvent } from './game-calendar.ts';
export { day, mealStockCost } from './game-calendar.ts';
export const years = [1996, 2000] as const;
export type Year = typeof years[number];
import { isDestination, isPlace, journeyPlan, journeyPosition, needsStreetRoute, placeIds, placePosition, sameDestination, transports, tripPlan, type Coordinates, type Destination, type Journey, type PlaceId, type Transport, type TripPlan } from './mobility.ts';

import { distanceKm } from './simulation.ts';
import { appointmentCondition, canBrowse, isExhausted, isTooHungry } from './career-access.ts';
export { canBrowse, isExhausted } from './career-access.ts';
import { actingBookCap, bookStudyGain, canReadBorrowedBook, isAtLibrary, makeResumeValue, resumeValue } from './acting-development.ts';
import { canonicalAgencyId, agencyById, agencyTier, attendAgencyMeeting, hasStaff, jobById, renewStaff,
  type Agency, type RepresentationApplication, type StaffContract } from './representation.ts';

import { shiftBlock, shiftEnd, shiftPay, validDayJob, type DayJob, type MappedEmployer } from './day-jobs.ts';

import { actorSchedule, castingPeriod, isMovie, movieReviewStatus, productionCancelled, productionSchedule, validMovieCast,
  type ActingPay, type CastingRound, type MovieCast } from './movie-production.ts';

import { conflicts, defaultTerms, finishProductionWork, initialStanding, isShoot, roleScale, scheduleWork, settleProduction,
  workBlock, workLocation, type ContractTerms } from './production-work.ts';

import { validAwardEntries, type AwardEntry } from './awards.ts';

import { airportAt, lagoonPier, lidoPier } from './air-travel.ts';
import { awardAttendance, awardKey, pendingAwardAtVenue } from './award-journey.ts';

export type Speed = 1 | 2 | 3 | 10;
type ActivityId = VenueService | 'phone' | 'research' | 'wap' | 'resume' | 'headshot' | 'training' | 'computer' | 'mobile' | 'audition' | 'apply' | 'rest' | 'eat' | 'sms' | 'internet' | 'showreel' | 'agencyResearch' | 'agencyMeeting' | 'legalReview' | 'fitnessTraining' | 'readActing' | 'agentScout' | 'dayShift' | 'production' | 'sides' | 'awardCeremony' | 'buyMeal';
type Activity = { id: ActivityId; remaining: number; duration?: number; role?: string; bold?: boolean };

export const activities: Record<ActivityId, { label: string; seconds: number; price: number; place?: PlaceId }> = {
  ...venueServices,
  phone: { label: 'Looking up casting offices', seconds: 900, price: 0 },
  research: { label: 'Researching casting listings', seconds: 900, price: 0 },
  wap: { label: 'Reading the casting bulletin', seconds: 1200, price: 0 },
  resume: { label: 'Writing a résumé', seconds: 1800, price: 0, place: 'copy' },
  headshot: { label: 'Taking headshots', seconds: 5400, price: 5000, place: 'photographer' },
  training: { label: 'Attending acting class', seconds: 7200, price: 3000, place: 'school' },
  computer: { label: 'Buying a computer', seconds: 2700, price: devices.computer.cost, place: 'shop' },
  mobile: { label: 'Buying a WAP handset', seconds: 1800, price: devices.mobile.cost, place: 'shop' },
  audition: { label: 'Reading for the role', seconds: 720, price: 0, place: 'casting' },
  rest: { label: 'Sleeping', seconds: 28800, price: 0, place: 'home' },
  buyMeal: { label: 'Eating a purchased meal', seconds: 900, price: 800 },
  eat: { label: 'Eating a meal', seconds: 900, price: 0, place: 'home' },
  sms: { label: 'Sending an SMS', seconds: 45, price: 10 },
  internet: { label: 'Setting up dial-up access', seconds: 1800, price: 1800, place: 'home' },
  showreel: { label: 'Recording a showreel scene', seconds: 3600, price: 0, place: 'school' },
  agencyResearch: { label: 'Researching representation', seconds: 900, price: 0 },
  agencyMeeting: { label: 'Attending a representation meeting', seconds: 1800, price: 0, place: 'representation' },
  legalReview: { label: 'Reviewing contract terms with a lawyer', seconds: 2700, price: 6000, place: 'representation' },
  fitnessTraining: { label: 'Training with a personal trainer', seconds: 3600, price: 3500, place: 'school' },
  readActing: { label: 'Studying an acting book', seconds: 7200, price: 0 },
  agentScout: { label: 'Agent is scouting opportunities', seconds: 1800, price: 0 },
  awardCeremony: { label: 'Taking part in the award event', seconds: 1, price: 0 },
  sides: { label: 'Preparing audition sides', seconds: 3600, price: 0 },
  production: { label: 'Attending production appointment', seconds: 1, price: 0 },
  dayShift: { label: 'Working a day shift', seconds: 28800, price: 0 },
  apply: { label: 'Submitting application', seconds: 600, price: 0 },
};
type Outcome = 'hungry' | 'exhausted' | 'callback' | 'credit' | 'missed' | 'unprepared' | 'declined' | 'consideration' | 'unsuccessful';
type Application = { role: string; prepared?: number; materials?: { headshot: boolean; reel: boolean; training: boolean; credits: number }; response: number; score: number; resumeValue?: number; submittedByAgent?: boolean; agentTier?: number };
type Invitation = { role: string; when: number; deadline: number; moved: boolean };
type Appointment = Invitation & { arrived: boolean; late?: boolean };
type Portfolio = { resume: boolean; resumeValue?: number; headshot: boolean; training: boolean; reel: boolean; credits: number };
type Character = { rested: number; hunger: number; fitness: number; weight: number; muscle: number; fat: number; acting: number };
const starterCharacter: Character = { rested: 90, hunger: 20, fitness: 45, weight: 72, muscle: 29, fat: 14, acting: 5 };

export type Career = {
  condition: typeof initialCondition; gymMembership: GymMembership | null;
  awardEntries: AwardEntry[];
  movieCast: MovieCast[]; discoveredFilms: string[]; standing: typeof initialStanding;
  dayJob: DayJob | null; mappedEmployers: MappedEmployer[];
  libraryPass: boolean; bookDue: number | null; agentLeadIds: string[]; agentScoutedAt: number | null;
  creditsEarned: { role: string; minute: number }[];
  calendarOrigin: 'current'; lastWake: number; lastWakeSecond: number;
  mappedGroceries: { name: string; coordinates: Coordinates }[]; foodStock: number; rentThrough: number; rentArrears: number; ledger: FinancialEvent[];
  internet: boolean; agenciesResearched: boolean; agentAgreement: Agency['id'] | null; managerAgreement: Agency['id'] | null;
  representation: RepresentationApplication[]; staff: StaffContract[];
  legalBrief: boolean;
  lastPay: { gross: number; agent: number; manager: number; negotiated?: number } | null;
  character: Character; phoneOwned: boolean; smsAt: number | null;
  version: 4; second: number; speed: Speed; discovered: PlaceId[]; journey: Journey | null; activity: Activity | null; city: CityId; year: Year; minute: number; cash: number;
  computer: boolean; mobile: boolean; researched: boolean; phoneBook: boolean;
  portfolio: Portfolio; agent: boolean; manager: boolean;
  applications: Application[]; declined: string[];
  appointment: Appointment | null; location: Destination; outcome: Outcome | null;
};

export function createCareer(city: CityId, year: Year): Career {
  return {
    version: 4, condition: { ...initialCondition }, gymMembership: null, awardEntries: [], movieCast: [], discoveredFilms: [], standing: { ...initialStanding }, dayJob: null, mappedEmployers: [], libraryPass: false, bookDue: null, agentLeadIds: [], agentScoutedAt: null, creditsEarned: [], calendarOrigin: 'current', lastWake: 480, lastWakeSecond: 0, mappedGroceries: [], foodStock: 0,
    rentThrough: monthKey(gameDate(year, 0)), rentArrears: 0,
    ledger: [{ minute: 0, label: 'Rent prepaid', amount: 0, detail: `Rent $${monthlyRent(city) / 100}` }],
    internet: false, agenciesResearched: false, agentAgreement: null, managerAgreement: null,
    representation: [], staff: [], legalBrief: false, lastPay: null, character: { ...starterCharacter }, phoneOwned: true, smsAt: null, second: 0, speed: 1, discovered: city === 'los-angeles' ? ['home', 'library', 'central-library'] : ['home', 'library'], journey: null, activity: null, city, year, minute: 480, cash: cities[city].savings, computer: false,
    mobile: false, researched: false, phoneBook: false, agent: false, manager: false,
    portfolio: { resume: false, headshot: false, training: false, reel: false, credits: 0 },
    applications: [], declined: [], appointment: null, location: 'home', outcome: null,
  };
}

export const roleById = (id: string) => roles.find(role => role.id === id);


const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
export function dated(year: Year, minute: number) {
  return dateFormatter.format(gameDate(year, minute));
}

export function castingDates(role: Role, year: Year) {
  return castingPeriod(role, year).map(offset => dated(year, offset * day)).join(' – ');
}

export function availableRoles(career: Career) {
  const offset = Math.floor(career.minute / day);
  return roles.filter(role => {
    const [opens, closes] = castingPeriod(role, career.year);
    return offset >= opens && offset <= closes && (!role.city || role.city === career.city)
      && (role.access === 'public' || (role.access === 'agent' ? agencyTier(career) >= (role.tier ?? 1) : career.portfolio.credits >= 3))
      && (career.researched || career.phoneBook && role.source === 'Industry directory'
        || career.agent && role.access === 'agent' || role.access === 'invite');
  });
}

function discoverFilms(c: Career): Career {
  const found = availableRoles(c).filter(role => isMovie(role) && !c.discoveredFilms.includes(role.id));
  return found.length ? { ...c, discoveredFilms: [...c.discoveredFilms, ...found.map(role => role.id)] } : c;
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

export function requiredResumeValue(role: Role) {
  if (role.openCall || role.access === 'invite' || role.channel === 'registration') return 0;
  if (role.resumeMin !== undefined) return role.resumeMin;
  if (role.tier) return [0, 10, 30, 48, 67, 85][role.tier];
  return role.requirements?.toLowerCase().includes('résumé') ? 12 : 5;
}

export function scoutRoles(c: Career) {
  if (!c.agent) return [];
  const profile = c.character.acting + Math.min(c.portfolio.credits, 10) * 5;
  return availableRoles(c)
    .filter(role => role.access === 'agent' && profile >= requiredResumeValue(role)
      && resumeValue(c) >= requiredResumeValue(role) && !applicationBlock(c, role))
    .sort((a, b) => Number(!!b.historical) - Number(!!a.historical) || requiredResumeValue(b) - requiredResumeValue(a));
}

function portfolioScore(c: Career) {
  return Math.floor(c.standing.appeal / 20) + Math.min(3, Math.floor(c.condition.contacts / 3)) + Number(c.portfolio.headshot) * 2 + Number(c.portfolio.training)
    + Number(c.portfolio.reel) + c.portfolio.credits + Number(c.agent);
}

export function applicationBlock(c: Career, role: Role) {
  const previous = c.applications.find(app => app.role === role.id);
  if (c.movieCast.some(cast => cast.role === role.id)) return 'Casting already recorded for this role';
  if (previous && (responseFor(c, previous) !== 'portfolio' || portfolioScore(c) + resumeValue(c) <= previous.score + (previous.resumeValue ?? 0))) return 'Already submitted';
  if (!availableRoles(c).includes(role)) return 'This listing is closed or unavailable';
  if (!requirementMet(c, role)) return `Requires ${role.requirements}`;
  if (role.channel === 'call' && !c.phoneOwned) return 'Requires a phone';
  if (role.channel === 'call' && (c.minute % day < 9 * 60 || c.minute % day >= 17 * 60)) return 'Casting desk hours 09:00–17:00';
  if (c.cash < applicationCost(c, role)) return 'Insufficient funds';
  return '';
}

export function applicationCost(c: Career, role: Role) {
  if (role.channel === 'mail') return 150;
  if ((role.channel === 'email' || role.channel === 'online') && !(c.location === 'home' && c.computer && c.internet)) return 300;
  return 0;
}

export function apply(c: Career, role: Role): Career {
  if (applicationBlock(c, role)) return c;
  const cost = applicationCost(c, role);
  const score = portfolioScore(c);
  const next = changeBalance(c, -cost, 'Casting submission');
  const offer = isMovie(role) && !role.openCall && (role.access === 'invite' || c.standing.reputation >= 70 && c.portfolio.credits >= 8);
  return { ...next, movieCast: offer ? [...next.movieCast, { role: role.id, reviewedAt: c.minute + day, callback: false }] : next.movieCast,
    applications: [
    ...c.applications.filter(entry => entry.role !== role.id),
    { role: role.id, response: c.minute + role.reply * day + (role.reply ? (c.agent ? 30 : 60) : 0), score, resumeValue: resumeValue(c), materials: { headshot: c.portfolio.headshot, reel: c.portfolio.reel, training: c.portfolio.training, credits: c.portfolio.credits }, submittedByAgent: role.channel === 'agent' && c.agent,
      ...(role.channel === 'agent' && c.agent ? { agentTier: agencyTier(c) } : {}) },
  ] };
}

export function responseFor(c: Career, application: Application): 'pending' | 'invited' | 'rejected' | 'no-response' | 'portfolio' {
  if (c.minute < application.response) return 'pending';
  const role = roleById(application.role);
  if (!role) return 'rejected';
  if (role.openCall || role.access === 'invite') return 'invited';
  if (application.resumeValue !== undefined && application.resumeValue < requiredResumeValue(role)) return 'portfolio';
  const seed = [...application.role].reduce((sum, char) => sum + char.charCodeAt(0), c.city === 'new-york' ? 0 : 13);
  const chance = (seed + Math.floor(application.response / day) * 29) % 100;
  if (chance < Math.min(87, 52 + application.score * 8 + (application.resumeValue ?? 0) * 0.35)) return 'invited';
  if (chance >= 90) return 'no-response';
  if (application.score < 2 && chance < 76) return 'portfolio';
  return 'rejected';
}

export function getInvitation(c: Career, app: Application): Invitation | null {
  if (responseFor(c, app) !== 'invited' || c.declined.includes(app.role) || c.movieCast.some(cast => cast.role === app.role)) return null;
  const when = (Math.floor(app.response / day) + 1) * day + 11 * 60;
  if (c.minute > when - 60) return null;
  return { role: app.role, when, deadline: when - 60, moved: false };
}

export function confirm(c: Career, invitation: Invitation): Career {
  const app = c.applications.find(entry => entry.role === invitation.role);
  const actual = app && getInvitation(c, app);
  if (!actual || c.appointment || productionCancelled(roleById(actual.role)!, c.year, c.minute)) return c;
  const alternative = invitation.moved && !roleById(invitation.role)?.openCall;
  const when = alternative ? actual.when + day : actual.when;
  if (conflicts(c, when, 30)) return c;
  return { ...discover(c, 'casting'), appointment: { ...actual, when, deadline: when - 60, moved: alternative, arrived: false }, outcome: null };
}

export function decline(c: Career, role: string): Career {
  return c.declined.includes(role) ? c : { ...c, declined: [...c.declined, role] };
}

export function advance(c: Career, minutes: number): Career {
  const minute = c.minute + minutes;
  let advanced = settleProduction(settleGym(settleRent(advanceMovieWraps(c, minute))));
  for (const cast of advanced.movieCast) {
    if (!cast.wrappedAt && !cast.terminated && cast.work?.some(work => isShoot(work) && work.status === 'Missed'))
      advanced = wrapCompletedRole(advanced, cast.work[0].id);
  }
  advanced = settleProduction(advanced);
  if (advanced.activity?.id === 'production' && advanced.movieCast.some(cast =>
    cast.work?.some(work => work.id === advanced.activity!.role && work.status === 'Cancelled'))) advanced = { ...advanced, activity: null };
  if (c.appointment && c.activity?.id !== 'audition' && minute > c.appointment.when + 10) {
    return { ...decline(advanced, c.appointment.role), appointment: null, outcome: 'missed',
      movieCast: advanced.movieCast.map(record => record.role === c.appointment!.role && record.callback
        ? { ...record, decision: 'Rejected' } : record) };
  }
  return Math.floor(c.minute / day) !== Math.floor(minute / day) ? discoverFilms(advanced) : advanced;
}

export function discover(c: Career, location: PlaceId): Career {
  return c.discovered.includes(location) ? c : { ...c, discovered: [...c.discovered, location] };
}

export function departureBlock(c: Career) {
  const appointment = c.appointment;
  if (!appointment || appointment.arrived) return 'No appointment requiring travel';
  const condition = appointmentCondition(c);
  if (condition) return condition;
  if (Math.floor(c.minute / day) !== Math.floor(appointment.when / day)) return 'Travel on the appointment date';
  return '';
}

export function travelPlanFor(c: Career, plan: TripPlan, method: Transport): TripPlan {
  if (method !== 'taxi' || !hasStaff(c, 'chauffeur')) return plan;
  const legs = plan.legs.map(leg => leg.mode === 'wait' ? { ...leg, seconds: Math.min(leg.seconds, 60), stop: 'Prearranged pickup' }
    : leg.mode === 'taxi' ? { ...leg, service: 'chauffeur' as const } : leg);
  return { ...plan, legs, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}

export function startJourney(c: Career, destination: Destination, method: Transport, provided?: TripPlan): Career {
  if (c.journey || c.activity || typeof destination === 'string' && !c.discovered.includes(destination)) return c;
  const basePlan = provided ?? tripPlan(c.city, c.location, destination, method, gameDate(c.year, c.minute).getUTCFullYear());
  const plan = basePlan && travelPlanFor(c, basePlan, method);
  if (!plan || plan.fare > c.cash || (isRailMode(method) ? needsRailStreetAccess(plan) || !plan.legs.some(leg => leg.mode === method)
    : needsStreetRoute(c.city, c.location, destination) && !plan.legs.some(leg => leg.routed))) return c;
  return { ...changeBalance(c, -plan.fare, 'Travel fare'), speed: 1, journey: { from: c.location, destination, method, leg: 0, elapsed: 0, plan } };
}

export function checkIn(c: Career): Career {
  if (c.location !== 'casting' || departureBlock(c)) return c;
  const appointment = c.appointment!;
  const late = c.minute * 60 + c.second > appointment.when * 60;
  return { ...c, appointment: { ...appointment, arrived: true, late } };
}

export function applicationPlace(c: Career, role: Role): PlaceId | null {
  if (role.channel === 'mail') return 'post';
  if (role.channel === 'email' || role.channel === 'online')
    return canBrowse(c) && typeof c.location === 'string' ? c.location : 'copy';
  return null;
}

export const awakeMinutes = (c: Career) => Math.max(0, Math.floor(((c.minute - c.lastWake) * 60 + c.second - c.lastWakeSecond) / 60));
export const effectiveActing = (c: Career) => isExhausted(c) ? Math.floor(c.character.acting * 0.3)
  : c.character.acting * (c.condition.stamina < 60 ? .75 + c.condition.stamina / 240 : 1);

export function groceryAt(c: Career): string | null {
  if (c.journey) return null;
  if (c.location === 'grocery') return 'Neighborhood grocery';
  return Array.isArray(c.location)
    ? c.mappedGroceries.find(store => sameDestination(store.coordinates, c.location))?.name ?? null : null;
}

export function recordGrocery(c: Career, coordinates: Coordinates, name: string): Career {
  if (c.mappedGroceries.some(store => sameDestination(store.coordinates, coordinates))) return c;
  const label = name.trim().slice(0, 100) || 'Grocery store';
  return { ...c, mappedGroceries: [...c.mappedGroceries, { name: label, coordinates }] };
}

export function buyGroceries(c: Career, amount: number): Career {
  if (!groceryAt(c) || !venueOpen(c) || c.activity || !Number.isSafeInteger(amount) || amount <= 0 || amount > c.cash) return c;
  return { ...changeBalance(c, -amount, 'Groceries'), foodStock: c.foodStock + amount };
}

export function canBuyMeal(c: Career) {
  if (airportAt(c.location)) return true;
  const kind = venueKind(c);
  return kind === 'cafe' || kind === 'restaurant' || kind === 'copy';
}

export function startActivity(c: Career, id: ActivityId, options: { role?: string; bold?: boolean } = {}): Career {
  if (c.journey || c.activity || id === 'dayShift' && shiftBlock(c)) return c;
  if (id === 'eat' && c.foodStock < mealStockCost || id === 'buyMeal' && !canBuyMeal(c)
    || (id === 'audition' || id === 'agencyMeeting' || id === 'legalReview') && appointmentCondition(c)) return c;
  if (id === 'headshot' && c.portfolio.headshot || id === 'training' && c.character.acting >= 100
    || id === 'computer' && c.computer
    || id === 'mobile' && (c.mobile || c.year < 2000) || id === 'legalReview' && c.legalBrief) return c;
  const award = id === 'awardCeremony' && awardAttendance(c, options.role ?? '');
  if (id === 'awardCeremony' && !award) return c;
  const work = id === 'production' && c.movieCast.flatMap(cast => cast.work ?? []).find(item => item.id === options.role);
  if (id === 'production' && (!work || workBlock(c, work))) return c;
  if (id === 'sides' && (!roleById(options.role ?? '') || !c.applications.some(app => app.role === options.role && (app.prepared ?? 0) < 3)
    || !(c.appointment?.role === options.role || c.applications.some(app => app.role === options.role && getInvitation(c, app))
      || c.movieCast.some(cast => cast.role === options.role && cast.callback && !cast.decision)))) return c;
  const activity = activities[id];
  if (Object.hasOwn(venueServices, id) && !canUseService(c, id as VenueService)) return c;
  if ((activity.place && !['audition', 'agencyMeeting'].includes(id) || id === 'buyMeal' || id === 'readActing' && isAtLibrary(c)) && !venueOpen(c)) return c;
  if (activity.place && c.location !== activity.place) return c;
  if (id === 'readActing' && (c.character.acting >= actingBookCap || !isAtLibrary(c) && !canReadBorrowedBook(c))
    || id === 'agentScout' && !c.agent) return c;
  if ((id === 'research' || id === 'agencyResearch') && !canBrowse(c)
    || id === 'internet' && (!c.computer || c.internet) || id === 'showreel' && (c.portfolio.reel || !c.portfolio.training)) return c;
  if (id === 'agencyMeeting' && !c.representation.some(app => app.agency === options.role
    && app.decision === 'invited' && app.meeting === 'pending' && c.minute >= app.reply)) return c;
  if (['phone', 'sms', 'wap'].includes(id) && !c.phoneOwned || id === 'sms' && c.smsAt !== null
    || id === 'wap' && !c.mobile || id === 'audition' && !c.appointment?.arrived) return c;
  const role = options.role && roleById(options.role);
  if (id === 'apply' && (!role || applicationBlock(c, role)
    || ![null, c.location].includes(applicationPlace(c, role)) || applicationPlace(c, role) && !venueOpen(c))) return c;
  if (c.cash < activity.price) return c;
  const seconds = id === 'phone' && hasStaff(c, 'assistant') ? 450
    : id === 'eat' && hasStaff(c, 'chef') ? 450
    : id === 'rest' && hasStaff(c, 'household') ? 27000
    : id === 'research' && c.location !== 'home' ? 2700
    : id === 'audition' ? Math.max(0, c.appointment!.when * 60 - (c.minute * 60 + c.second)) + 720
    : award ? award.duration
    : work ? work.duration * 60
    : id === 'dayShift' ? (shiftEnd - c.minute % day) * 60 - c.second
    : activity.seconds;
  if (id === 'dayShift' && conflicts(c, c.minute, seconds / 60)) return c;
  if (id === 'rest') return skipSleep(c, seconds);
  return { ...changeBalance(c, -activity.price, activity.label), foodStock: c.foodStock - (id === 'eat' ? mealStockCost : 0), activity: { id, remaining: seconds, duration: seconds, ...options } };
}

function finishActivity(c: Career, activity: Activity): Career {
  const next = { ...c, activity: null };
  switch (activity.id) {
    case 'cafeDrink': case 'haircut': case 'workout': case 'dance': case 'clubDrink': case 'socialise':
      return finishVenueService(next, activity.id);
    case 'phone': return discoverFilms({ ...next, phoneBook: true });
    case 'research': case 'wap': return discoverFilms({ ...next, researched: true });
    case 'resume': return { ...next, portfolio: { ...c.portfolio, resume: true, resumeValue: makeResumeValue(c) } };
    case 'readActing': return c.character.acting >= actingBookCap ? next
      : { ...next, character: { ...c.character, acting: Math.min(actingBookCap, c.character.acting + bookStudyGain) } };
    case 'awardCeremony': return { ...next, awardEntries: c.awardEntries.map(entry =>
      awardKey(entry) === activity.role ? { ...entry, attendedAt: c.minute } : entry) };
    case 'production': return wrapCompletedRole(finishProductionWork(next, activity.role!), activity.role!);
    case 'sides': return { ...next, applications: c.applications.map(app => app.role === activity.role
      ? { ...app, prepared: (app.prepared ?? 0) + 1 } : app) };
    case 'dayShift': return changeBalance(next, shiftPay(c), 'Day job wages', c.minute, c.dayJob!.name);
    case 'agentScout': return { ...discoverFilms(next), agentLeadIds: scoutRoles(next).map(role => role.id), agentScoutedAt: c.minute };
    case 'headshot': return { ...next, portfolio: { ...c.portfolio, headshot: true } };
    case 'training': return { ...next, character: { ...c.character, acting: Math.min(100, c.character.acting + (c.portfolio.training ? 4 : 8)) }, portfolio: { ...c.portfolio, training: true } };
    case 'computer': return { ...next, computer: true };
    case 'mobile': return { ...next, phoneOwned: true, mobile: true };
    case 'rest': return { ...next, character: { ...c.character, rested: 100 }, lastWake: c.minute, lastWakeSecond: c.second, condition: { ...c.condition, stamina: 100 }, standing: { ...c.standing, stress: Math.max(0, c.standing.stress - 16) } };
    case 'buyMeal': case 'eat': {
      const cafe = venueKind(c);
      return { ...next, character: { ...c.character, hunger: Math.max(0, c.character.hunger - 40) },
        standing: activity.id === 'buyMeal' && (cafe === 'cafe' || cafe === 'copy')
          ? { ...c.standing, stress: Math.max(0, c.standing.stress - 10) } : c.standing };
    }
    case 'internet': return { ...next, internet: true };
    case 'showreel': return { ...next, portfolio: { ...c.portfolio, reel: true } };
    case 'agencyResearch': return { ...next, agenciesResearched: true };
    case 'agencyMeeting': {
      const agency = activity.role && agencyById(activity.role);
      return agency ? attendAgencyMeeting(next, agency) : next;
    }
    case 'legalReview': return { ...next, legalBrief: true };
    case 'fitnessTraining': return recordCoaching(next);
    case 'sms': return { ...next, smsAt: c.minute };
    case 'audition': return readForRole(next, !!activity.bold);
    case 'apply': {
      const role = activity.role && roleById(activity.role);
      return role ? apply(next, role) : next;
    }
  }
}

function skipSleep(c: Career, seconds: number): Career {
  const end = c.second + seconds;
  const minutes = Math.floor(end / 60);
  let next = c;
  for (let elapsed = 0; elapsed < minutes; elapsed++) next = updateCondition(renewStaff(advance(next, 1)), true);
  return finishActivity({ ...next, second: end % 60 }, { id: 'rest', remaining: 0 });
}

export function stepStationary(c: Career, seconds: number): Career {
  if (c.activity?.id === 'rest') return skipSleep(c, c.activity.remaining);
  const elapsed = Math.min(seconds, 60 - c.second, c.activity?.remaining ?? 60);
  const second = c.second + elapsed;
  let next = second === 60 ? { ...advance(c, 1), second: 0 } : { ...c, second };
  if (next.second === 0) next = updateCondition(renewStaff(next));
  if (!next.activity) return next;
  const activity = { ...next.activity, remaining: next.activity.remaining - elapsed };
  return activity.remaining ? { ...next, activity } : finishActivity(next, activity);
}

export function tick(c: Career): Career {
  let next = stepStationary(c, 1);
  if (!next.journey) return next;
  const journey = next.journey;
  const plan = journeyPlan(next.city, journey)!;
  const leg = plan.legs[journey.leg];
  const progress = { ...journey, elapsed: journey.elapsed + 1 };
  const position = journeyPosition(next.city, progress);
  for (const place of leg.railLevel === 'underground' ? [] : placeIds) {
    if (place === 'central-library' && next.city !== 'los-angeles') continue;
    if (!next.discovered.includes(place) && distanceKm([position, placePosition(next.city, place)]) <= 0.06)
      next = discover(next, place);
  }
  if (progress.elapsed < leg.seconds) {
    return { ...next, journey: progress };
  }
  if (journey.leg + 1 < plan.legs.length) {
    return { ...next, speed: 1, journey: { ...journey, leg: journey.leg + 1, elapsed: 0 } };
  }
  const mappedVenue = [...next.mappedGroceries, ...next.mappedEmployers].some(venue => sameDestination(venue.coordinates, journey.destination));
  const exactVenue = typeof journey.destination !== 'string' && !mappedVenue && placeIds.find(place =>
    (place !== 'central-library' || next.city === 'los-angeles') && distanceKm([position, placePosition(next.city, place)]) < 0.025);
  const location = exactVenue || journey.destination;
  next = { ...next, speed: 1, location, journey: null };
  return location === 'casting' ? checkIn(next) : next;
}

function actingPay(c: Career, role: Role, premium?: number): ActingPay {
  const application = c.applications.find(app => app.role === role.id);
  const represented = c.agent && (application?.submittedByAgent ?? role.channel === 'agent');
  const base = role.pay ?? 12500;
  const negotiated = Math.round(base * (premium ?? ((represented ? (2 + 2 * (application?.agentTier ?? agencyTier(c))) : 0) + (c.legalBrief ? 3 : 0))) / 100);
  const gross = base + negotiated;
  const agent = represented ? Math.round(gross * 0.1) : 0;
  const manager = c.manager ? Math.round(gross * (agencyById(c.managerAgreement ?? '')?.commission ?? 12) / 100) : 0;
  return { gross, agent, manager, negotiated };
}

function creditRole(c: Career, role: Role, pay: ActingPay, minute: number, advance = 0): Career {
  const credits = c.portfolio.credits + 1;
  return {
    ...changeBalance(c, pay.gross - pay.agent - pay.manager - advance, 'Acting booking', minute, role.production),
    lastPay: pay,
    creditsEarned: [...c.creditsEarned, { role: role.id, minute }],
    portfolio: { ...c.portfolio, credits, reel: c.portfolio.reel || credits >= 2 },
  };
}

function advanceMovieWraps(c: Career, minute: number): Career {
  const wraps = c.movieCast.flatMap(record => {
    if (!record.contract || record.work || c.creditsEarned.some(credit => credit.role === record.role)) return [];
    const role = roleById(record.role)!;
    const schedule = actorSchedule(role, c.year, record.contract.signedAt);
    const wrap = schedule.find(stage => stage.status === 'Wrapped')!.minute;
    return wrap <= minute ? [{ role, pay: record.contract.pay, wrap }] : [];
  }).sort((a, b) => a.wrap - b.wrap);
  let next = c;
  for (const { role, pay, wrap } of wraps) next = creditRole(settleRent({ ...next, minute: wrap }), role, pay, wrap);
  return { ...next, minute };
}

function wrapCompletedRole(c: Career, workId: string): Career {
  const cast = c.movieCast.find(record => record.work?.some(work => work.id === workId));
  if (!cast?.work || !cast.contract || cast.terminated || cast.wrappedAt) return c;
  const shoots = cast.work.filter(isShoot);
  if (!shoots.length || !shoots.every(work => work.status === 'Completed' || work.status === 'Missed')) return c;
  if (!shoots.some(work => work.status === 'Completed')) return c;
  const pay = cast.contract.pay;
  const advance = Math.round((pay.gross - pay.agent - pay.manager) * (cast.terms?.advance ?? 0) / 100);
  const wrapped = { ...c, awardEntries: c.awardEntries ?? [], movieCast: c.movieCast.map(item => item === cast ? { ...item, wrappedAt: c.minute } : item) };
  return creditRole(wrapped, roleById(cast.role)!, pay, c.minute, advance);
}

export function negotiateMovieContract(c: Career, role: Role, priority: 'pay' | 'logistics' = 'pay'): Career {
  const cast = c.movieCast.find(record => record.role === role.id);
  if (c.activity || c.journey || !cast || movieReviewStatus(c, role, cast) !== 'Offer Received') return c;
  const tier = agencyTier(c);
  const scale = roleScale(role);
  const leverage = Math.min(28, 2 + tier * 3 + (c.legalBrief ? 5 : 0) + Math.floor(c.standing.appeal / 20));
  const logistics = priority === 'logistics';
  const terms: ContractTerms = { premium: Math.max(0, leverage - (logistics ? 3 : 0)), advance: logistics ? 50 : tier >= 2 ? 35 : 20,
    travel: (scale >= 2 ? 6000 + tier * 1500 : 2000) * (logistics ? 2 : 1), bonus: scale >= 2 ? Math.round((role.pay ?? 12500) * .1) : 0,
    participation: scale === 3 && tier >= 4 && c.legalBrief ? 1 : 0, sequel: scale === 3 };
  return { ...c, awardEntries: c.awardEntries ?? [], movieCast: c.movieCast.map(item => item === cast ? { ...item, terms } : item) };
}

export function declineMovieRole(c: Career, role: Role): Career {
  if (c.activity || c.journey) return c;
  const cast = c.movieCast.find(record => record.role === role.id);
  const application = c.applications.find(app => app.role === role.id);
  if ((!cast && !application) || cast?.contract || cast?.decision) return c;
  const status = cast && movieReviewStatus(c, role, cast);
  const decision = status === 'Offer Received' || status === 'Contract Negotiation' ? 'Offer Declined' : 'Withdrawn';
  const next = decline(c, role.id);
  return { ...next, appointment: c.appointment?.role === role.id ? null : c.appointment, movieCast: [
    ...c.movieCast.filter(item => item.role !== role.id),
    { ...(cast ?? { role: role.id, reviewedAt: c.minute, callback: false }), decision },
  ] };
}

export function signMovieContract(c: Career, role: Role): Career {
  const cast = c.movieCast.find(record => record.role === role.id);
  if (c.activity || c.journey || !cast) return c;
  if (!['Offer Received', 'Contract Negotiation'].includes(movieReviewStatus(c, role, cast) ?? '')) return c;
  const work = scheduleWork(c, role);
  if (!work) return c;
  const terms = cast.terms ?? defaultTerms;
  const pay = actingPay(c, role, cast.terms?.premium);
  const advance = Math.round((pay.gross - pay.agent - pay.manager) * terms.advance / 100);
  let next = changeBalance(c, advance + terms.travel, 'Contract advance and travel allowance', c.minute, role.production);
  for (const item of work) next = discover(next, workLocation(item));
  return { ...next, movieCast: c.movieCast.map(record => record === cast
    ? { ...record, terms, work, contract: { signedAt: c.minute, pay } } : record) };
}

export function scheduleMovieCallback(c: Career, role: Role): Career {
  const cast = c.movieCast.find(record => record.role === role.id);
  if (c.activity || c.journey || c.appointment || !cast?.callback || cast.decision || productionCancelled(role, c.year, c.minute) || c.minute < cast.reviewedAt) return c;
  const filming = productionSchedule(role, c.year)[3].minute;
  for (let when = (Math.floor(c.minute / day) + 1) * day + 11 * 60; when < filming; when += day) {
    if (conflicts(c, when, 30)) continue;
    return { ...discover(c, 'casting'), appointment: { role: role.id, when, deadline: when - 60, moved: false, arrived: false }, outcome: null };
  }
  return c;
}

export function readForRole(c: Career, bold: boolean): Career {
  const appointment = c.appointment;
  const role = appointment && roleById(appointment.role);
  if (!appointment?.arrived || !role) return c;
  const prepared = requirementMet(c, role);
  const exhausted = isExhausted(c);
  const hungry = isTooHungry(c);
  const passed = !exhausted && !hungry && prepared && !appointment.late && (!bold || c.portfolio.training || role.openCall);
  const isFilm = isMovie(role);
  const previous = c.movieCast.find(record => record.role === role.id);
  const practice = c.applications.find(app => app.role === role.id)?.prepared ?? 0;
  const scale = roleScale(role);
  const evaluation = c.character.acting * staminaFactor(c) + practice * 12 + c.character.rested / 8 + c.character.fitness / 12
    + Math.floor(c.standing.reputation / 10) - c.standing.stress / 5;
  const qualified = passed && (scale < 2 || evaluation >= (previous?.round === 'Chemistry Read Requested' ? 77 : scale === 3 ? 62 : 42));
  const nextRound: CastingRound | undefined = qualified && scale >= 2
    ? !previous?.callback ? 'Callback Requested'
      : previous.round === 'Callback Requested' ? 'Screen Test Requested'
      : previous.round === 'Screen Test Requested' && scale === 3 ? 'Chemistry Read Requested' : undefined
    : !qualified && !previous?.callback && scale === 1 && !appointment.late ? 'Callback Requested' : undefined;
  const canReview = isFilm && !exhausted && !hungry && prepared && (qualified || !!nextRound)
    && c.minute + day < productionSchedule(role, c.year)[3].minute;
  const next: Career = {
    ...decline(c, role.id),
    character: { ...c.character, acting: Math.min(100, c.character.acting + 2) },
    appointment: null,
    outcome: exhausted ? 'exhausted' : hungry ? 'hungry' : !prepared ? 'unprepared' : canReview ? 'consideration'
      : isFilm ? 'unsuccessful' : passed ? 'credit' : 'callback',
  };
  if (!isFilm) return passed ? creditRole(next, role, actingPay(c, role), c.minute) : next;
  const others = c.movieCast.filter(record => record.role !== role.id);
  return { ...next, movieCast: [...others, { role: role.id, reviewedAt: c.minute + day, callback: !!nextRound, auditioned: true,
    ...(nextRound ? { round: nextRound } : {}), ...(!canReview ? { decision: 'Rejected' as const } : {}) }] };
}

function validJourney(c: Career) {
  const j = c.journey;
  if (j === null) return true;
  if (!j || !isDestination(j.from) || !isDestination(j.destination) || !sameDestination(j.from, c.location)
    || typeof j.destination === 'string' && !c.discovered.includes(j.destination) || !(j.method === 'flight' || j.method === 'ferry' || transports.includes(j.method))) return false;
  const plan = journeyPlan(c.city, j);
  const flight = j.method === 'flight';
  const ferry = j.method === 'ferry';
  if (flight && (!airportAt(j.from) || !airportAt(j.destination) || sameDestination(j.from, j.destination))) return false;
  if (ferry && !((sameDestination(j.from, lagoonPier) && sameDestination(j.destination, lidoPier))
    || (sameDestination(j.from, lidoPier) && sameDestination(j.destination, lagoonPier)))) return false;
  return !!plan && Array.isArray(plan.legs) && plan.legs.length > 0 && plan.legs.length <= (isRailMode(j.method) ? 48 : j.method === 'flight' ? 20 : 8)
    && (!(flight || ferry) || plan.legs.some(leg => leg?.mode === j.method)
      && plan.legs.every(leg => leg?.mode === j.method || leg?.mode === 'wait'))
    && Number.isSafeInteger(plan.fare) && plan.fare >= 0
    && plan.legs.every(leg => !!leg && (transports.includes(leg.mode as Transport) || leg.mode === 'wait' || leg.mode === 'flight' && j.method === 'flight' || leg.mode === 'ferry' && j.method === 'ferry')
      && (leg.railLevel === undefined || ['surface', 'elevated', 'underground'].includes(leg.railLevel))
      && (leg.service === undefined || leg.service === 'chauffeur' && leg.mode === 'taxi'
        || leg.service === 'private-jet' && leg.mode === 'flight')
      && Number.isSafeInteger(leg.seconds) && leg.seconds > 0 && leg.seconds <= (j.method === 'flight' || isRailMode(j.method) ? 172800 : 14400)
      && Array.isArray(leg.path) && leg.path.length > 0 && leg.path.length <= 1002
      && (leg.marker === undefined || Array.isArray(leg.marker) && leg.marker.length === 2 && leg.marker.every(Number.isFinite))
      && leg.path.every(point => Array.isArray(point) && point.length === 2
        && point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90))
    && plan.seconds === plan.legs.reduce((seconds, leg) => seconds + leg.seconds, 0) && Number.isInteger(j.leg) && j.leg >= 0 && j.leg < plan.legs.length
    && Number.isInteger(j.elapsed) && j.elapsed >= 0 && j.elapsed < plan.legs[j.leg].seconds;
}

function validActivity(c: Career) {
  const a = c.activity;
  return a === null || !!a && Object.hasOwn(activities, a.id) && Number.isSafeInteger(a.remaining)
    && a.remaining > 0 && (a.duration === undefined || Number.isSafeInteger(a.duration) && a.duration >= a.remaining) && (a.id !== 'apply' || typeof a.role === 'string' && !!roleById(a.role))
    && (a.id !== 'awardCeremony' || typeof a.role === 'string' && !!pendingAwardAtVenue(c, a.role) && a.remaining <= 4 * 3600)
    && (a.id !== 'production' || c.movieCast.some(cast => cast.work?.some(work => work.id === a.role
      && work.status === 'Confirmed' && workLocation(work) === c.location && a.remaining <= work.duration * 60)))
    && (a.id !== 'sides' || c.applications.some(app => app.role === a.role))
    && (a.id !== 'dayShift' || !!c.dayJob && sameDestination(c.location, c.dayJob.location)
      && c.minute % day >= 8 * 60 && a.remaining === (shiftEnd - c.minute % day) * 60 - c.second)
    && (a.id !== 'agencyMeeting' || typeof a.role === 'string' && !!agencyById(a.role));
}

export function parseCareer(input: unknown): Career {
  if (!input || typeof input !== 'object') throw new Error('Invalid save file.');
  const source = input as Career & { version: number };
  let c: Career = (source.version as number) === 3
    ? { ...source, version: 4, second: 0, speed: 1, journey: null, activity: null,
      discovered: source.location === 'casting' || source.appointment ? ['home', 'casting'] : ['home'] }
    : source;
  if (c.version === 4) c = { ...c, condition: { ...initialCondition, ...c.condition, conditioning: c.condition?.conditioning ?? c.character?.fitness ?? 45 }, gymMembership: c.gymMembership ?? null, awardEntries: c.awardEntries ?? [], movieCast: c.movieCast ?? [], discoveredFilms: c.discoveredFilms ?? [], standing: { ...initialStanding, ...c.standing }, dayJob: c.dayJob ?? null, mappedEmployers: c.mappedEmployers ?? [], libraryPass: c.libraryPass ?? false, bookDue: c.bookDue ?? null,
    agentLeadIds: c.agentLeadIds ?? [], agentScoutedAt: c.agentScoutedAt ?? null, character: c.character ?? { ...starterCharacter },
    creditsEarned: c.creditsEarned ?? [], lastWakeSecond: c.lastWakeSecond ?? 0,
    mappedGroceries: c.mappedGroceries ?? [], phoneOwned: c.phoneOwned ?? true, smsAt: c.smsAt ?? null, internet: c.internet ?? Boolean(c.computer),
    agenciesResearched: c.agenciesResearched ?? false, agentAgreement: c.agentAgreement ?? null,
    managerAgreement: c.managerAgreement ?? null, representation: c.representation ?? [], staff: c.staff ?? [], lastPay: c.lastPay ?? null, legalBrief: c.legalBrief ?? false };
  if (c.version === 4 && c.portfolio?.resume && c.portfolio.resumeValue === undefined && c.character)
    c = { ...c, portfolio: { ...c.portfolio, resumeValue: makeResumeValue(c) } };
  if (c.version === 4 && c.agentAgreement && canonicalAgencyId(c.agentAgreement) !== c.agentAgreement)
    c = { ...c, agentAgreement: agencyById(c.agentAgreement)?.id ?? null };
  if (c.version === 4 && Array.isArray(c.representation) && c.representation.some(app => app && canonicalAgencyId(app.agency) !== app.agency)) {
    const records = new Map<string, RepresentationApplication>();
    for (const app of c.representation) {
      if (!app) throw new Error('Invalid representation record.');
      const id = agencyById(app.agency)?.id ?? app.agency;
      const prev = records.get(id);
      if (!prev || prev.meeting !== 'signed' && (app.meeting === 'signed' || app.reply >= prev.reply)) records.set(id, { ...app, agency: id });
    }
    c = { ...c, representation: [...records.values()] };
  }
  if (c.version === 4 && c.calendarOrigin !== 'current' && isCityId(c.city) && years.includes(c.year) && Number.isSafeInteger(c.minute)
    && Array.isArray(c.discovered) && Array.isArray(c.applications) && c.applications.every(Boolean)
    && Array.isArray(c.representation) && c.representation.every(Boolean) && Array.isArray(c.staff) && c.staff.every(Boolean)) {
    const offset = c.year === 2000 ? 77 * day : 0;
    const minute = c.minute + offset;
    c = { ...c, calendarOrigin: 'current', minute, lastWake: minute, lastWakeSecond: c.second, foodStock: 0,
      rentThrough: monthKey(gameDate(c.year, minute)), rentArrears: 0, ledger: [],
      discovered: [...new Set<PlaceId>([...c.discovered, 'library', ...(c.city === 'los-angeles' ? ['central-library' as const] : [])])],
      smsAt: c.smsAt === null ? null : c.smsAt + offset,
      applications: c.applications.map(app => ({ ...app, response: app.response + offset })),
      representation: c.representation.map(app => ({ ...app, reply: app.reply + offset })),
      staff: c.staff.map(contract => ({ ...contract, applicantsAt: contract.applicantsAt + offset,
        renewal: contract.renewal === null ? null : contract.renewal + offset })),
      appointment: c.appointment ? { ...c.appointment, when: c.appointment.when + offset, deadline: c.appointment.deadline + offset } : null,
    };
  }
  if (c.version === 4 && isCityId(c.city) && c.journey && !c.journey.plan
    && isPlace(c.journey.from) && isPlace(c.journey.destination) && c.journey.method !== 'flight' && c.journey.method !== 'ferry' && transports.includes(c.journey.method)) {
    const j = c.journey;
    const plan = tripPlan(c.city, j.from, j.destination, j.method as Transport);
    const leg = plan?.legs[j.leg];
    if (leg && Number.isInteger(j.elapsed) && j.elapsed >= 0)
      c = { ...c, journey: { ...j, plan: plan!, elapsed: Math.min(j.elapsed, leg.seconds - 1) } };
    else if (!plan && j.method === 'bus' && j.from === c.location && isPlace(j.destination) && c.discovered?.includes(j.destination))
      c = { ...c, journey: null, speed: 1, cash: c.cash + cities[c.city].fare };
  }
  if (c.version === 4 && c.calendarOrigin === 'current' && isDestination(c.location)
    && c.character && (Object.keys(starterCharacter) as (keyof Character)[]).every(key =>
      Number.isFinite(c.character[key]) && c.character[key] >= 0)
    && c.character.weight > 0 && c.character.fat + c.character.muscle <= c.character.weight
    && [c.character.hunger, c.character.rested, c.character.acting, c.character.fitness].every(value => value <= 100)
    && [c.lastWake, c.foodStock, c.rentThrough, c.rentArrears].every(value => Number.isSafeInteger(value) && value >= 0)
    && Number.isInteger(c.lastWakeSecond) && c.lastWakeSecond >= 0 && c.lastWakeSecond < 60
    && Array.isArray(c.mappedGroceries) && c.mappedGroceries.every(store => store && typeof store.name === 'string'
      && Array.isArray(store.coordinates) && isDestination(store.coordinates))
    && c.lastWake <= c.minute && c.rentThrough <= monthKey(gameDate(c.year, c.minute))
    && Array.isArray(c.creditsEarned) && c.creditsEarned.every(credit => credit && !!roleById(credit.role) && Number.isSafeInteger(credit.minute))
    && Array.isArray(c.ledger) && c.ledger.every(entry => entry && Number.isSafeInteger(entry.minute)
      && Number.isSafeInteger(entry.amount) && typeof entry.label === 'string'
      && (entry.detail === undefined || typeof entry.detail === 'string'))
    && typeof c.libraryPass === 'boolean' && (c.bookDue === null || Number.isSafeInteger(c.bookDue))
    && (c.agentScoutedAt === null || Number.isSafeInteger(c.agentScoutedAt))
    && Array.isArray(c.agentLeadIds) && c.agentLeadIds.every(id => typeof id === 'string' && roleById(id)?.access === 'agent')
    && typeof c.legalBrief === 'boolean' && typeof c.internet === 'boolean' && typeof c.agenciesResearched === 'boolean'
    && (c.agentAgreement === null || agencyById(c.agentAgreement)?.kind === 'agent')
    && (c.managerAgreement === null || agencyById(c.managerAgreement)?.kind === 'manager')
    && Array.isArray(c.representation) && c.representation.every(app => app && !!agencyById(app.agency)
      && Number.isSafeInteger(app.reply) && (app.replyHeard === undefined || typeof app.replyHeard === 'boolean') && ['invited', 'rejected'].includes(app.decision)
      && ['pending', 'offered', 'rejected', 'signed', 'declined'].includes(app.meeting))
    && Array.isArray(c.staff) && c.staff.every(contract => contract && !!jobById(contract.job)
      && Number.isSafeInteger(contract.applicantsAt) && (contract.renewal === null || Number.isSafeInteger(contract.renewal)))
    && (c.lastPay === null || [c.lastPay.gross, c.lastPay.agent, c.lastPay.manager, c.lastPay.negotiated ?? 0].every(value => Number.isSafeInteger(value) && value >= 0))
    && typeof c.phoneOwned === 'boolean' && (c.smsAt === null || Number.isSafeInteger(c.smsAt)) && isCityId(c.city) && years.includes(c.year) && Number.isSafeInteger(c.minute) && c.minute >= 0
    && Number.isSafeInteger(c.cash) && c.cash >= 0 && c.portfolio && Number.isSafeInteger(c.portfolio.credits)
    && c.portfolio.credits >= 0
    && (c.portfolio.resumeValue === undefined || Number.isInteger(c.portfolio.resumeValue) && c.portfolio.resumeValue >= 0 && c.portfolio.resumeValue <= 100)
    && [c.computer, c.mobile, c.researched, c.phoneBook, c.agent, c.manager, c.portfolio.resume, c.portfolio.headshot,
      c.portfolio.training, c.portfolio.reel].every(value => typeof value === 'boolean')
    && Array.isArray(c.declined) && c.declined.every(id => typeof id === 'string' && roleById(id))
    && Array.isArray(c.applications) && c.applications.every(a => a && !!roleById(a.role)
      && Number.isSafeInteger(a.response) && Number.isSafeInteger(a.score)
      && (a.resumeValue === undefined || Number.isInteger(a.resumeValue) && a.resumeValue >= 0 && a.resumeValue <= 100)
      && (a.prepared === undefined || Number.isInteger(a.prepared) && a.prepared >= 0 && a.prepared <= 3)
      && (a.agentTier === undefined || Number.isInteger(a.agentTier) && a.agentTier >= 1 && a.agentTier <= 5))
    && (c.appointment === null || c.appointment && !!roleById(c.appointment.role)
      && Number.isSafeInteger(c.appointment.when) && Number.isSafeInteger(c.appointment.deadline)
      && typeof c.appointment.moved === 'boolean' && typeof c.appointment.arrived === 'boolean'
      && (c.appointment.late === undefined || typeof c.appointment.late === 'boolean'))
    && Number.isInteger(c.second) && c.second >= 0 && c.second < 60 && [1, 2, 3, 10].includes(c.speed)
    && Array.isArray(c.discovered) && c.discovered.includes('home') && c.discovered.every(isPlace)
    && Object.keys(initialStanding).every(key => {
      const value = c.standing[key as keyof typeof initialStanding];
      return Number.isSafeInteger(value) && value >= 0 && (key === 'fans' || value <= 100);
    })
    && Array.isArray(c.discoveredFilms) && c.discoveredFilms.every(id => typeof id === 'string' && roles.some(role => role.id === id && isMovie(role)))
    && validCondition(c) && (c.gymMembership === null || Array.isArray(c.gymMembership.gym) && isDestination(c.gymMembership.gym)
      && typeof c.gymMembership.name === 'string' && Number.isSafeInteger(c.gymMembership.due) && c.gymMembership.due > c.minute
      && Number.isInteger(c.gymMembership.billingDay) && c.gymMembership.billingDay >= 1 && c.gymMembership.billingDay <= 31)
    && validAwardEntries(c) && validMovieCast(c) && validDayJob(c) && validJourney(c) && validActivity(c) && (!c.journey || !c.activity)
    && (c.outcome === null || ['credit', 'callback', 'missed', 'unprepared', 'declined', 'exhausted', 'hungry', 'consideration', 'unsuccessful'].includes(c.outcome))) return c;
  if ((c.version as number) === 1 || (c.version as number) === 2) {
    const legacy = c as unknown as { version: number; city?: unknown; stage?: unknown };
    const city = isCityId(legacy.city) ? legacy.city : 'los-angeles';
    const fresh = createCareer(city, 1996);
    return legacy.stage === 'auditioned'
      ? { ...fresh, outcome: 'credit', portfolio: { ...fresh.portfolio, credits: 1 } } : fresh;
  }
  throw new Error('This save version is unsupported or invalid.');
}
