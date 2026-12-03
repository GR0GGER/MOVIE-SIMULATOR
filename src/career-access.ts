import { venueOpen } from './venue-hours.ts';
import type { Career } from './career.ts';

export function canBrowse(c: Career) {
  return !c.journey && venueOpen(c) && (c.location === 'central-library' && c.city === 'los-angeles' || c.location === 'library' || c.location === 'copy' || c.location === 'home' && c.computer && c.internet);
}

export const isExhausted = (c: Career) => (c.minute - c.lastWake) * 60 + c.second - c.lastWakeSecond > 18 * 3600;


export const hungerAppointmentLimit = 80;
export const hungerWarning = hungerAppointmentLimit - 20;
export const isTooHungry = (c: Career) => c.character.hunger >= hungerAppointmentLimit;
export const hungerAppointmentMessage = 'Too hungry to attend. Eat before the appointment.';

export function appointmentCondition(c: Career) {
  if (isExhausted(c)) return 'Too tired to attend. Sleep before the appointment.';
  return isTooHungry(c) ? hungerAppointmentMessage : '';
}
