import type { Career } from './career.ts';
import { day, gameDate } from './game-calendar.ts';
import { sameDestination } from './mobility.ts';

type Range = readonly [open: number, close: number];
type Hours = readonly [weekday: Range | null, saturday: Range | null, sunday: Range | null];
const profiles: Record<string, Hours> = {
  library: [[9, 19], [9, 17], [12, 17]], 'central-library': [[9, 19], [9, 17], [12, 17]],
  cafe: [[7, 20], [8, 20], [8, 18]], copy: [[8, 22], [8, 22], [9, 21]],
  restaurant: [[10, 23], [10, 24], [10, 22]], grocery: [[8, 22], [8, 22], [9, 20]],
  salon: [[9, 19], [9, 18], null], gym: [[6, 22], [8, 20], [8, 20]],
  nightclub: [[21, 26], [21, 28], [21, 26]], school: [[9, 21], [9, 18], null],
  photographer: [[9, 19], [9, 18], [10, 17]], casting: [[8, 19], [9, 17], [10, 16]],
  representation: [[9, 18], [9, 18], [10, 16]], post: [[9, 18], [9, 14], null], shop: [[9, 20], [9, 19], [10, 18]],
};

export function venueKind(c: Career, location = c.location) {
  if (typeof location === 'string') return location;
  const venue = c.mappedEmployers.find(entry => sameDestination(entry.coordinates, location));
  if (venue) return venue.kind;
  return c.mappedGroceries.some(entry => sameDestination(entry.coordinates, location)) ? 'grocery' : undefined;
}

function rangeFor(c: Career, minute: number, hours: Hours) {
  const weekday = gameDate(c.year, minute).getUTCDay();
  return hours[weekday === 0 ? 2 : weekday === 6 ? 1 : 0];
}

export function venueHours(c: Career, location = c.location) {
  const type = venueKind(c, location);
  const hours = type && profiles[type];
  if (!hours) return null;
  const now = c.minute % day;
  const today = rangeFor(c, c.minute, hours);
  const yesterday = rangeFor(c, c.minute - day, hours);
  const overnight = !!yesterday && now < (yesterday[1] - 24) * 60;
  const eligible = !!today && now >= today[0] * 60 && now < today[1] * 60;
  const hour = (value: number) => `${String(value % 24).padStart(2, '0')}:00`;
  return { open: overnight || eligible, description: overnight ? `Open until ${hour(yesterday![1])}`
    : today ? `${eligible ? 'Open' : 'Closed'} · Today ${hour(today[0])}–${hour(today[1])}${today[1] > 24 ? ' next day' : ''}`
    : 'Closed today' };
}

export const venueOpen = (c: Career, location = c.location) => venueHours(c, location)?.open ?? true;
