import type { Career } from './career.ts';
import { changeBalance, dateForMonth, day, gameDate, minuteOn, monthKey } from './game-calendar.ts';
import { sameDestination, type Coordinates } from './mobility.ts';
import { recordWorkout } from './conditioning.ts';
import { venueKind, venueOpen } from './venue-hours.ts';

export const venueServices = {
  cafeDrink: { label: 'Having a café drink', action: 'Order coffee or tea', price: 250, seconds: 1200, kind: 'cafe' },
  haircut: { label: 'Getting a haircut', action: 'Get a haircut', price: 1800, seconds: 2400, kind: 'salon' },
  workout: { label: 'Working out at the gym', action: 'Strength workout', price: 0, seconds: 3000, kind: 'gym' },
  dance: { label: 'Dancing', action: 'Dance', price: 0, seconds: 1800, kind: 'nightclub' },
  clubDrink: { label: 'Having an alcoholic drink', action: 'Buy an alcoholic drink', price: 700, seconds: 1200, kind: 'nightclub' },
  socialise: { label: 'Socialising', action: 'Socialise and network', price: 0, seconds: 2700, kind: 'nightclub' },
} as const;
export type VenueService = keyof typeof venueServices;
export const gymPrice = 2400;
export type GymMembership = { gym: Coordinates; name: string; due: number; billingDay: number };

function nextGymPayment(c: Career, minute: number, billingDay: number) {
  const next = monthKey(gameDate(c.year, minute)) + 1;
  const days = new Date(dateForMonth(next + 1).getTime() - 86400000).getUTCDate();
  return minuteOn(c.year, dateForMonth(next, Math.min(billingDay, days)));
}

export function joinGym(c: Career): Career {
  if (c.journey || c.activity || c.gymMembership || c.cash < gymPrice || !venueOpen(c) || venueKind(c) !== 'gym' || !Array.isArray(c.location)) return c;
  const billingDay = gameDate(c.year, c.minute).getUTCDate();
  const name = c.mappedEmployers.find(place => sameDestination(place.coordinates, c.location))!.name;
  return { ...changeBalance(c, -gymPrice, 'Gym membership', c.minute, name),
    gymMembership: { gym: c.location, name, billingDay, due: nextGymPayment(c, c.minute, billingDay) } };
}

export function settleGym(c: Career) {
  let next = c;
  while (next.gymMembership && next.minute >= next.gymMembership.due) {
    const membership = next.gymMembership;
    if (next.cash < gymPrice) return changeBalance({ ...next, gymMembership: null }, 0, 'Gym membership expired', membership.due, membership.name);
    next = { ...changeBalance(next, -gymPrice, 'Gym membership renewal', membership.due, membership.name),
      gymMembership: { ...membership, due: nextGymPayment(next, membership.due, membership.billingDay) } };
  }
  return next;
}

export function canUseService(c: Career, id: VenueService) {
  const service = venueServices[id];
  const kind = venueKind(c);
  if ((kind !== service.kind && !(id === 'cafeDrink' && kind === 'copy')) || !venueOpen(c) || c.cash < service.price) return false;
  const date = Math.floor(c.minute / day);
  if (id === 'workout') return !!c.gymMembership && sameDestination(c.gymMembership.gym, c.location)
    && c.condition.lastWorkoutDay !== date && c.condition.stamina >= 10;
  if (id === 'haircut') return c.condition.lastHaircut === null || c.minute - c.condition.lastHaircut >= 21 * day;
  if (id === 'socialise') return c.condition.lastSocialDay !== Math.floor((c.minute - 240) / day);
  return true;
}

export function finishVenueService(c: Career, id: VenueService): Career {
  if (id === 'workout') return recordWorkout(c);
  if (id === 'haircut') return { ...c, standing: { ...c.standing, starPower: Math.min(100, c.standing.starPower + 2) },
    condition: { ...c.condition, lastHaircut: c.minute } };
  const reductions = { cafeDrink: 8, dance: 11, clubDrink: 6, socialise: 8 } as const;
  const next = { ...c, standing: { ...c.standing, stress: Math.max(0, c.standing.stress - reductions[id]) } };
  if (id === 'clubDrink') return { ...next, character: { ...c.character, rested: Math.max(0, c.character.rested - 4) } };
  if (id === 'socialise') return { ...next, condition: { ...c.condition, contacts: c.condition.contacts + 1, lastSocialDay: Math.floor((c.minute - 240) / day) } };
  return next;
}
