import { isTooHungry } from './career-access.ts';
import type { Career } from './career.ts';
import { awardEdition, type AwardEntry } from './awards.ts';
import { airportAt, airportDate, airportIsOpen, lagoonPier, lidoPier, localTravelMinute, nearestAirport } from './air-travel.ts';
import { airports, awardHosts, awardVenue, type AirportId } from './data/award-travel.ts';
import { dateMs, day, epoch } from './game-calendar.ts';
import { placePosition, sameDestination, type Coordinates } from './mobility.ts';
import { distanceKm } from './simulation.ts';
import { conflicts } from './production-work.ts';

export const awardKey = (entry: Pick<AwardEntry, 'event' | 'year'>) => `${entry.event}:${entry.year}`;

export function awardTravelDetails(c: Career, entry: Pick<AwardEntry, 'event' | 'year'>) {
  const edition = awardEdition(c.year, entry.event, entry.year);
  if (!edition) return null;
  const venue = awardVenue(edition.event.location, entry.event, edition.year);
  if (!venue) return null;
  const zone = airports[venue.airport].zone;
  const date = epoch(c.year) + edition.start / day * dateMs;
  const firstDoors = localTravelMinute(c, date + (edition.event.kind === 'festival' ? 10 : 16) * 3600000, zone);
  const airport = !airportIsOpen(c, venue.airport, firstDoors) && venue.alternateAirport
    ? venue.alternateAirport : venue.airport;
  const lastEntry = localTravelMinute(c, epoch(c.year) + edition.end / day * dateMs + (edition.event.kind === 'festival' ? 22 : 19) * 3600000, zone);
  return { edition, venue, airport, zone, firstDoors, lastEntry };
}

export function recommendedGroundStop(c: Career, to: AirportId) {
  const current = placePosition(c.city, c.location);
  if (to === 'VCE' && distanceKm([current, lidoPier]) < 4) return lidoPier;
  return airports[to].terminal;
}

export type AwardTravelStep =
  | { kind: 'ground'; target: Coordinates; label: string }
  | { kind: 'flight'; target: AirportId }
  | { kind: 'ferry' }
  | { kind: 'venue' };

export function awardTravelStep(c: Career, details: NonNullable<ReturnType<typeof awardTravelDetails>>): AwardTravelStep {
  const { venue, airport } = details;
  if (sameDestination(c.location, venue.coordinates)) return { kind: 'venue' };
  const origin = nearestAirport(c);
  const landed = airportAt(c.location);
  if (origin === airport || landed === airport) {
    if (airport === 'VCE' && distanceKm([placePosition(c.city, c.location), lidoPier]) >= 4) {
      return sameDestination(c.location, lagoonPier) ? { kind: 'ferry' }
        : { kind: 'ground', target: lagoonPier, label: 'airport ferry pier' };
    }
    return { kind: 'ground', target: venue.coordinates, label: venue.name };
  }
  if (landed && airportIsOpen(c, landed, c.minute)) return { kind: 'flight', target: airport };
  const target = recommendedGroundStop(c, origin);
  return sameDestination(c.location, target) ? { kind: 'ferry' }
    : { kind: 'ground', target, label: `${airports[origin].code} departures` };
}

export function pendingAwardAtVenue(c: Career, key: string) {
  const entry = c.awardEntries.find(entry => entry.accepted && awardKey(entry) === key);
  const trip = entry && awardTravelDetails(c, entry);
  return entry && entry.attendedAt === undefined && trip && sameDestination(c.location, trip.venue.coordinates) ? { entry, trip } : null;
}

export function awardAttendance(c: Career, key: string) {
  const visit = pendingAwardAtVenue(c, key);
  if (!visit || isTooHungry(c) || c.minute > visit.trip.lastEntry) return null;
  const { entry, trip } = visit;
  const local = airportDate(c, trip.airport, c.minute);
  const localDay = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const firstDate = epoch(c.year) + trip.edition.start / day * dateMs;
  const lastDate = epoch(c.year) + trip.edition.end / day * dateMs;
  const localTime = local.getUTCHours() * 60 + local.getUTCMinutes();
  const festival = trip.edition.event.kind === 'festival';
  if (localDay < firstDate || localDay > lastDate || localTime < (festival ? 10 : 16) * 60 || localTime >= (festival ? 22 : 19) * 60) return null;
  const wait = festival ? 0 : Math.max(0, (18 * 60 - localTime) * 60 - c.second);
  const duration = (festival ? 90 : 120) * 60 + wait;
  return conflicts(c, c.minute, duration / 60) ? null : { entry, duration };
}

export function travelPlaceName(c: Career, location: Career['location']) {
  const airport = airportAt(location);
  if (airport) return `${airports[airport].code} · ${airports[airport].city} terminal`;
  if (sameDestination(location, lagoonPier)) return 'Marco Polo Airport ferry pier';
  if (sameDestination(location, lidoPier)) return 'Lido ferry terminal';
  for (const entry of c.awardEntries) {
    if (!entry.accepted) continue;
    const venue = awardTravelDetails(c, entry)?.venue;
    if (venue && sameDestination(location, venue.coordinates)) return venue.name;
  }
  return Object.values(awardHosts).find(venue => sameDestination(venue.coordinates, location))?.name;
}
