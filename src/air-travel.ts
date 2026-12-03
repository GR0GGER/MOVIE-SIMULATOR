import { cities } from './cities.ts';
import type { Career } from './career.ts';
import { airportIds, airports, type AirportId } from './data/award-travel.ts';
import { changeBalance, dateMs, epoch } from './game-calendar.ts';
import { placePosition, sameDestination, type Coordinates, type Leg, type TripPlan } from './mobility.ts';
import { distanceKm } from './simulation.ts';

const corridors: ReadonlyArray<readonly [AirportId, AirportId]> = [
  ['LAX', 'JFK'], ['LAX', 'SLC'], ['JFK', 'SLC'], ['LAX', 'YYZ'], ['JFK', 'YYZ'],
  ['LAX', 'LHR'], ['JFK', 'LHR'], ['LAX', 'CDG'], ['JFK', 'CDG'], ['YYZ', 'LHR'],
  ['LAX', 'NRT'], ['JFK', 'NRT'], ['LAX', 'HKG'], ['LAX', 'kai-tak'], ['LAX', 'TPE'],
  ['LHR', 'NRT'], ['CDG', 'NRT'], ['LHR', 'HKG'], ['LHR', 'kai-tak'], ['LHR', 'HAM'], ['CDG', 'HAM'], ['LHR', 'CDG'], ['LHR', 'ZRH'], ['CDG', 'ZRH'], ['CDG', 'TXL'], ['CDG', 'BER'],
  ['CDG', 'NCE'], ['CDG', 'BCN'], ['CDG', 'FCO'], ['CDG', 'VCE'], ['CDG', 'PRG'], ['CDG', 'MAD'],
  ['MAD', 'EAS'], ['NRT', 'PUS'], ['NRT', 'HKG'], ['NRT', 'kai-tak'], ['NRT', 'TPE'],
];

const formatters = new Map<string, Intl.DateTimeFormat>();
function fields(instant: number, zone: string) {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formatters.set(zone, formatter);
  }
  return Object.fromEntries(formatter.formatToParts(instant).map(part => [part.type, Number(part.value)]));
}
function zonedDate(instant: number, zone: string) {
  const local = fields(instant, zone);
  return Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute);
}
function localInstant(localDate: number, zone: string) {
  const first = localDate + (localDate - zonedDate(localDate, zone));
  return first + (localDate - zonedDate(first, zone));
}
const clocks = new Map<string, number>();
function origin(c: Pick<Career, 'year' | 'city'>) {
  const key = `${c.city}:${c.year}`;
  let instant = clocks.get(key);
  if (instant === undefined) {
    instant = localInstant(epoch(c.year), airports[cities[c.city].airport].zone);
    clocks.set(key, instant);
  }
  return instant;
}
export function localTravelMinute(c: Pick<Career, 'year' | 'city'>, date: number, zone: string) {
  return Math.round((localInstant(date, zone) - origin(c)) / 60000);
}
export function airportDate(c: Pick<Career, 'year' | 'city'>, id: AirportId, minute: number) {
  return new Date(zonedDate(origin(c) + minute * 60000, airports[id].zone));
}
export function airportIsOpen(c: Pick<Career, 'year' | 'city'>, id: AirportId, minute: number) {
  const date = airportDate(c, id, minute).toISOString().slice(0, 10);
  const airport = airports[id];
  return (!('since' in airport) || date >= airport.since) && (!('until' in airport) || date <= airport.until);
}
export function openAirports(c: Career) {
  return airportIds.filter(id => airportIsOpen(c, id, c.minute));
}
export function airportName(c: Career, id: AirportId) {
  const year = airportDate(c, id, c.minute).getUTCFullYear();
  if (id === 'PRG' && year >= 2012) return 'Václav Havel Airport Prague';
  if (id === 'TPE' && year < 2006) return 'Chiang Kai-shek International Airport';
  return airports[id].name;
}
export function airportAt(location: Career['location']) {
  return airportIds.find(id => sameDestination(airports[id].terminal, location));
}
export function homeAirport(c: Career): AirportId {
  const city = cities[c.city];
  return 'alternateAirport' in city && city.alternateAirport && !airportIsOpen(c, city.airport, c.minute)
    ? city.alternateAirport : city.airport;
}
export function nearestAirport(c: Career) {
  const point = placePosition(c.city, c.location);
  return openAirports(c).reduce((nearest, id) =>
    distanceKm([point, airports[id].terminal]) < distanceKm([point, airports[nearest].terminal]) ? id : nearest,
  homeAirport(c));
}

function airRoute(c: Career, from: AirportId, to: AirportId) {
  const queue: AirportId[][] = [[from]];
  const seen = new Set([from]);
  for (const path of queue) {
    const current = path.at(-1)!;
    if (current === to) return path;
    for (const [a, b] of corridors) {
      const next = a === current ? b : b === current ? a : null;
      if (!next || seen.has(next) || !airportIsOpen(c, next, c.minute)) continue;
      seen.add(next);
      queue.push([...path, next]);
    }
  }
  return null;
}

function greatCircle(from: Coordinates, to: Coordinates): Coordinates[] {
  const rad = Math.PI / 180;
  const vector = ([lon, lat]: Coordinates) => [Math.cos(lat * rad) * Math.cos(lon * rad),
    Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
  const a = vector(from);
  const b = vector(to);
  const angle = Math.acos(Math.max(-1, Math.min(1, a.reduce((sum, value, i) => sum + value * b[i], 0))));
  const segments = Math.max(2, Math.ceil(distanceKm([from, to]) / 125));
  const points: Coordinates[] = [from];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const k = Math.sin((1 - t) * angle) / Math.sin(angle);
    const l = Math.sin(t * angle) / Math.sin(angle);
    const [x, y, z] = a.map((value, j) => value * k + b[j] * l);
    points.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad]);
  }
  return [...points, to];
}

function nextDeparture(c: Career, id: AirportId, ready: number, longHaul: boolean) {
  const local = airportDate(c, id, ready);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const slots = longHaul ? [11, 18, 23] : [7, 11, 15, 20];
  for (let offset = 0; offset < 3; offset++) {
    for (const hour of slots) {
      const departure = localTravelMinute(c, midnight + offset * dateMs + hour * 3600000, airports[id].zone);
      if (departure >= ready) return departure;
    }
  }
  throw new Error('No departure time found.');
}

export type FlightPlan = TripPlan & { itinerary: AirportId[]; departure: number; arrival: number };

export function flightPlan(c: Career, to: AirportId): FlightPlan | null {
  const from = airportAt(c.location);
  if (!from || !airportIds.includes(to) || from === to || !airportIsOpen(c, from, c.minute) || !airportIsOpen(c, to, c.minute)) return null;
  const itinerary = airRoute(c, from, to);
  if (!itinerary) return null;
  const international = itinerary.some(id => airports[id].country !== airports[from].country);
  const legs: Leg[] = [];
  const inTerminal = (id: AirportId, label: string, seconds: number) => {
    if (seconds > 0) legs.push({ mode: 'wait', seconds, path: [airports[id].terminal], label });
  };
  const processing = international ? 110 : 65;
  const boarding = international ? 40 : 30;
  let clock = c.minute + c.second / 60;
  let fare = international ? 8500 : 4000;
  let firstDeparture = 0;
  let lastArrival = 0;
  for (let i = 0; i < itinerary.length - 1; i++) {
    const fromId = itinerary[i];
    const toId = itinerary[i + 1];
    const a = airports[fromId];
    const b = airports[toId];
    const km = distanceKm([a.coordinates, b.coordinates]);
    const minimum = (i === 0 ? processing : a.country !== b.country || international ? 130 : 75) + boarding;
    const departure = nextDeparture(c, fromId, clock + minimum, km > 5000);
    const duration = Math.max(50, Math.ceil(km * 60 / 805 + 28));
    const arrival = departure + duration;
    if (!airportIsOpen(c, fromId, departure) || !airportIsOpen(c, toId, arrival)) return null;
    if (i === 0) {
      firstDeparture = departure;
      inTerminal(fromId, a.code + ' · Check-in, bag drop and security', processing * 60);
      clock += processing;
    }
    inTerminal(fromId, i === 0 ? a.code + ' · Wait at departure gate' : a.code + ' · Connecting flight and terminal transfer',
      Math.round((departure - clock - boarding) * 60));
    inTerminal(fromId, a.code + ' · Boarding and pushback', boarding * 60);
    legs.push({ mode: 'flight', seconds: duration * 60, label: `${a.code} → ${b.code} · Flight`,
      path: greatCircle(a.terminal, b.terminal) });
    fare += Math.round(km * (international ? 6.4 : 7.8)) + 2200;
    clock = arrival;
    lastArrival = arrival;
  }
  const bags = international ? 65 : 28;
  inTerminal(to, airports[to].code + (international ? ' · Passport control and baggage claim' : ' · Baggage claim'), bags * 60);
  return { itinerary, departure: firstDeparture, arrival: lastArrival + bags, fare,
    legs, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}

export function startFlight(c: Career, to: AirportId): Career {
  if (c.journey || c.activity) return c;
  const plan = flightPlan(c, to);
  if (!plan || plan.fare > c.cash) return c;
  return { ...changeBalance(c, -plan.fare, 'Airfare', c.minute, plan.itinerary.map(id => airports[id].code).join(' → ')),
    speed: 1, journey: { method: 'flight', from: c.location, destination: airports[to].terminal, leg: 0, elapsed: 0, plan } };
}

export const lagoonPier: Coordinates = [12.34236, 45.50222];
export const lidoPier: Coordinates = [12.37075, 45.41712];
export function startLagoonTransfer(c: Career): Career {
  const outbound = sameDestination(c.location, lagoonPier);
  if (c.journey || c.activity || (!outbound && !sameDestination(c.location, lidoPier)) || c.cash < 2900) return c;
  const path: Coordinates[] = [lagoonPier, [12.353, 45.475], [12.361, 45.456], [12.382, 45.438], lidoPier];
  if (!outbound) path.reverse();
  const legs: Leg[] = [
    { mode: 'wait', seconds: 900, path: [path[0]], label: 'Venice lagoon pier · Wait for boarding' },
    { mode: 'ferry', seconds: 3900, path, label: 'Lagoon ferry · Marco Polo Airport and Lido' },
  ];
  return { ...changeBalance(c, -2900, 'Lagoon ferry fare'), speed: 1,
    journey: { method: 'ferry', from: c.location, destination: path.at(-1)!, leg: 0, elapsed: 0, plan: { fare: 2900, legs, seconds: 4800 } } };
}

export function displayAirportTime(c: Career, id: AirportId, minute: number) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(airportDate(c, id, minute));
}
