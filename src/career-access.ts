import type { Career } from './career.ts';

export function canBrowse(c: Career) {
  return !c.journey && (c.location === 'library' || c.location === 'copy' || c.location === 'home' && c.computer && c.internet);
}
