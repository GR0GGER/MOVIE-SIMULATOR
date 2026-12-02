import type { Career } from './career.ts';
import { day, gameDate, mealStockCost, monthlyRent } from './game-calendar.ts';
import { isDestination, sameDestination, type Coordinates, type Destination } from './mobility.ts';

const jobRoles = {
  cafe: 'Café attendant',
  restaurant: 'Kitchen assistant',
  grocery: 'Grocery clerk',
  gym: 'Gym receptionist',
  salon: 'Salon assistant',
  shop: 'Shop assistant',
} as const;

export type DayJobKind = keyof typeof jobRoles;
export type DayJob = { location: Destination; name: string; kind: DayJobKind };
export type MappedEmployer = { coordinates: Coordinates; name: string; kind: DayJobKind | 'nightclub' };

export const shiftStart = 9 * 60;
export const shiftEnd = 17 * 60;

export function isWeekday(date: Date) {
  return date.getUTCDay() >= 1 && date.getUTCDay() <= 5;
}

export function shiftPay(c: Career, minute = c.minute) {
  const date = gameDate(c.year, minute);
  date.setUTCDate(1);
  const month = date.getUTCMonth();
  let weekdays = 0;
  while (date.getUTCMonth() === month) {
    weekdays += Number(isWeekday(date));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  const monthlyBudget = monthlyRent(c.city) + 31 * 3 * mealStockCost + 1500;
  return Math.ceil(monthlyBudget / weekdays);
}

export const dayJobRole = (job: DayJob) => jobRoles[job.kind];

export function dayJobAt(c: Career): DayJob | null {
  if (c.journey) return null;
  const location = c.location;
  if (location === 'copy') return { location, name: 'Internet café', kind: 'cafe' };
  if (location === 'grocery') return { location, name: 'Neighborhood grocery', kind: 'grocery' };
  if (location === 'shop') return { location, name: 'Electronics shop', kind: 'shop' };
  const employer = c.mappedEmployers.find(entry => sameDestination(entry.coordinates, location));
  if (employer && employer.kind !== 'nightclub') return { location, name: employer.name, kind: employer.kind };
  const grocery = c.mappedGroceries.find(entry => sameDestination(entry.coordinates, location));
  return grocery ? { location, name: grocery.name, kind: 'grocery' } : null;
}

export function takeDayJob(c: Career): Career {
  const job = dayJobAt(c);
  return c.activity || c.dayJob || !job ? c : { ...c, dayJob: job };
}

export function leaveDayJob(c: Career): Career {
  return c.activity || !c.dayJob ? c : { ...c, dayJob: null };
}

export function shiftBlock(c: Career) {
  if (!c.dayJob || !sameDestination(c.location, c.dayJob.location) || c.journey) return 'Report to your workplace.';
  if (!isWeekday(gameDate(c.year, c.minute))) return 'Shifts run Monday to Friday.';
  const time = c.minute % day;
  if (time < 8 * 60) return 'You can clock in from 08:00.';
  if (time > shiftStart || time === shiftStart && c.second > 0) return 'Clock in by 09:00 for the next weekday shift.';
  return '';
}

export function recordEmployer(c: Career, employer: MappedEmployer): Career {
  if (c.mappedEmployers.some(entry => sameDestination(entry.coordinates, employer.coordinates))) return c;
  const name = employer.name.trim().slice(0, 100) || (employer.kind === 'nightclub' ? 'Nightclub' : jobRoles[employer.kind]);
  return { ...c, mappedEmployers: [...c.mappedEmployers, { ...employer, name }] };
}

export function validDayJob(c: Career) {
  return (c.dayJob === null || isDestination(c.dayJob.location) && typeof c.dayJob.name === 'string'
    && Object.hasOwn(jobRoles, c.dayJob.kind))
    && Array.isArray(c.mappedEmployers) && c.mappedEmployers.every(entry => entry
      && Array.isArray(entry.coordinates) && isDestination(entry.coordinates) && typeof entry.name === 'string'
      && (entry.kind === 'nightclub' || Object.hasOwn(jobRoles, entry.kind)));
}
