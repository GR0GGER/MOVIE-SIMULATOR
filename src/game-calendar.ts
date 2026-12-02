import type { Career, Year } from './career.ts';

export const day = 1440;
export const mealStockCost = 350;
export const dateMs = 86400000;
export const epoch = (year: Year) => year >= 2000 ? Date.UTC(year, 0, 1) : Date.UTC(year, 2, 18);

export function gameDate(year: Year, minute: number) {
  return new Date(epoch(year) + Math.floor(minute / day) * dateMs);
}

export function minuteOn(year: Year, date: Date) {
  return Math.round((date.getTime() - epoch(year)) / dateMs) * day;
}

export function monthKey(date: Date) {
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

export function dateForMonth(key: number, date = 1) {
  return new Date(Date.UTC(Math.floor(key / 12), key % 12, date));
}

export type FinancialEvent = { minute: number; label: string; amount: number; detail?: string };
export const monthlyRent = (city: Career['city']) => city === 'los-angeles' ? 30000 : 35000;

export function changeBalance(c: Career, amount: number, label: string, minute = c.minute, detail?: string): Career {
  if (amount === 0 && !detail) return c;
  return { ...c, cash: c.cash + amount, ledger: [...c.ledger, { minute, label, amount, ...(detail ? { detail } : {}) }] };
}

export function settleRent(c: Career) {
  const month = monthKey(gameDate(c.year, c.minute));
  let next = c;
  for (let due = c.rentThrough + 1; due <= month; due++) {
    const bill = monthlyRent(c.city);
    const minute = minuteOn(c.year, dateForMonth(due));
    if (next.cash >= bill) next = changeBalance(next, -bill, 'Rent paid', minute);
    else next = changeBalance({ ...next, rentArrears: next.rentArrears + bill }, 0, 'Rent overdue', minute, `$${bill / 100} owed`);
    next = { ...next, rentThrough: due };
  }
  return next;
}

export function payOverdueRent(c: Career) {
  const bill = c.rentArrears;
  return c.location === 'home' && bill > 0 && c.cash >= bill
    ? changeBalance({ ...c, rentArrears: 0 }, -bill, 'Overdue rent paid') : c;
}
