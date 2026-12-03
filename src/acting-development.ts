import { venueOpen } from './venue-hours.ts';
import { changeBalance } from './game-calendar.ts';
import type { Career } from './career.ts';

export const actingBookCap = 25;
export const bookStudyGain = 0.04;
export const libraryPassPrice = 500;
export const libraryLoanMinutes = 14 * 1440;

export function isAtLibrary(c: Career) {
  return !c.journey && (c.location === 'library' || c.location === 'central-library' && c.city === 'los-angeles');
}

export function buyLibraryPass(c: Career): Career {
  if (!isAtLibrary(c) || !venueOpen(c) || c.activity || c.libraryPass || c.cash < libraryPassPrice) return c;
  return { ...changeBalance(c, -libraryPassPrice, 'Library pass'), libraryPass: true };
}

export function checkOutActingBook(c: Career): Career {
  if (!isAtLibrary(c) || !venueOpen(c) || c.activity || !c.libraryPass || canReadBorrowedBook(c)) return c;
  return { ...c, bookDue: c.minute + libraryLoanMinutes };
}

export function canReadBorrowedBook(c: Career) {
  return c.bookDue !== null && c.minute < c.bookDue;
}

export function resumeValue(c: Career) {
  if (!c.portfolio.resume) return 0;
  return c.portfolio.resumeValue ?? makeResumeValue(c);
}

export function makeResumeValue(c: Career) {
  return Math.min(100, Math.round(c.character.acting + c.portfolio.credits * 8));
}
