import type { Career } from './career.ts';

export function canBrowse(c: Career) {
  return !c.journey && (c.location === 'central-library' && c.city === 'los-angeles' || c.location === 'library' || c.location === 'copy' || c.location === 'home' && c.computer && c.internet);
}

export const isExhausted = (c: Career) => (c.minute - c.lastWake) * 60 + c.second - c.lastWakeSecond > 18 * 3600;
