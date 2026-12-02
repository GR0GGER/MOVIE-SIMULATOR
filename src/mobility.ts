import { fourTrain, sixTrain } from './data/bronx-rail.ts';
import { cities, type CityId } from './cities.ts';
import { distanceKm, routePosition } from './simulation.ts';

export const placeIds = ['home', 'casting', 'library', 'photographer', 'school', 'shop', 'post', 'copy'] as const;
export type PlaceId = typeof placeIds[number];
export type Coordinates = [number, number];
export const transports = ['walk', 'bus', 'taxi', 'train'] as const;
export type Transport = typeof transports[number];
type LegMode = Transport | 'wait';
export const modeNames: Record<LegMode, string> = { walk: 'On foot', bus: 'City bus', taxi: 'Taxi', train: 'Subway', wait: 'Waiting to board' };

export const placeDetails = {
  home: { icon: '⌂', progress: 0 },
  casting: { icon: '★', progress: 1 },
  library: { icon: '▤', progress: 0.19 },
  photographer: { icon: '◉', progress: 0.36 },
  school: { icon: '🎭', progress: 0.56 },
  shop: { icon: '▣', progress: 0.72 },
  post: { icon: '✉', progress: 0.85 },
  copy: { icon: '⌨', progress: 0.27 },
} satisfies Record<PlaceId, { icon: string; progress: number }>;

export function placeName(city: CityId, place: PlaceId) {
  switch (place) {
    case 'home': return 'Starter apartment';
    case 'casting': return cities[city].casting;
    case 'library': return 'Public library';
    case 'photographer': return 'Portrait studio';
    case 'school': return 'Acting school';
    case 'shop': return 'Electronics shop';
    case 'post': return 'Post office';
    case 'copy': return 'Internet café';
  }
}

export function isPlace(value: unknown): value is PlaceId {
  return typeof value === 'string' && Object.hasOwn(placeDetails, value);
}

export function placePosition(city: CityId, id: PlaceId): Coordinates {
  return routePosition(city, placeDetails[id].progress);
}

const busStops: Record<CityId, [number, string][]> = {
  'los-angeles': [
    [0.0623, 'Sunset / Edgemont'], [0.1401, 'Sunset / Alexandria'], [0.2078, 'Sunset / Normandie'],
    [0.2789, 'Sunset / Kingsley'], [0.4620, 'Sunset / Western'], [0.6018, 'Sunset / Wilton'],
    [0.7371, 'Sunset / Bronson'], [0.8809, 'Sunset / Gower'],
  ],
  'new-york': [
    [0.0520, 'Hunts Point Av / Faile St'], [0.0923, 'Hunts Point Av / Lafayette Av'],
    [0.1594, 'Hunts Point Av / Seneca Av'], [0.2185, 'Hunts Point Av / Bruckner Blvd'],
    [0.2413, 'Hunts Point Av / Southern Blvd'], [0.2828, 'E 163 St / Simpson St'],
    [0.3633, 'E 163 St / Intervale Av'], [0.4150, 'E 163 St / Westchester Av'],
    [0.4947, 'E 163 St / Prospect Av'], [0.5584, 'E 163 St / Tinton Av'],
    [0.6228, 'E 163 St / Trinity Av'], [0.6940, 'E 163 St / 3 Av'],
    [0.8181, 'E 161 St / Melrose Av'], [0.8893, 'E 161 St / Park Av'],
    [0.9461, 'E 161 St / Morris Av'],
  ],
};

export type Leg = {
  mode: LegMode; from: number; to: number; seconds: number;
  phase?: 'pickup' | 'stop' | 'egress';
  stop?: string;
  path?: Coordinates[];
  label?: string;
};

export type Journey = {
  from: PlaceId; destination: PlaceId; method: Transport; leg: number; elapsed: number;
};

function subwayPlan(city: CityId, from: PlaceId, to: PlaceId) {
  if (city !== 'new-york' || !((from === 'home' && to === 'casting') || (from === 'casting' && to === 'home'))) return null;
  const forward = from === 'home';
  const lines = forward ? [sixTrain, fourTrain] : [[...fourTrain].reverse(), [...sixTrain].reverse()];
  const services = forward ? ['6 train', '4 train'] : ['4 train', '6 train'];
  const stations = forward
    ? ['Hunts Point Av', '3 Av–138 St', '138 St–Grand Concourse', '161 St–Yankee Stadium']
    : ['161 St–Yankee Stadium', '138 St–Grand Concourse', '3 Av–138 St', 'Hunts Point Av'];
  const walk = (a: Coordinates, b: Coordinates, label: string, stop?: string): Leg => ({
    mode: 'walk', from: 0, to: 0, seconds: Math.max(1, Math.ceil(distanceKm([a, b]) * 750)), path: [a, b], label, stop,
  });
  const wait = (point: Coordinates, stop: string): Leg => ({ mode: 'wait', from: 0, to: 0, seconds: 300, path: [point], stop });
  const rail = (path: Coordinates[], label: string): Leg => ({
    mode: 'train', from: 0, to: 0, seconds: Math.ceil(distanceKm(path) * 145), path, label,
  });
  const [first, second] = lines;
  const legs = [
    walk(placePosition(city, from), first[0], 'Walk to the subway'),
    wait(first[0], stations[0]),
    rail(first, services[0]),
    walk(first[first.length - 1], second[0], 'Walk to transfer station', stations[2]),
    wait(second[0], stations[2]),
    rail(second, services[1]),
    walk(second[second.length - 1], placePosition(city, to), 'Walk from the subway', stations[3]),
  ];
  return { legs, fare: 550, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}

export function tripPlan(city: CityId, from: PlaceId, destination: PlaceId, method: Transport) {
  if (from === destination) return null;
  if (method === 'train') return subwayPlan(city, from, destination);
  const start = placeDetails[from].progress;
  const end = placeDetails[destination].progress;
  const length = distanceKm(cities[city].route);
  const direction = Math.sign(end - start);
  const makeLeg = (mode: Transport, a: number, b: number, kph: number, phase?: Leg['phase']): Leg => ({
    mode, from: a, to: b, seconds: Math.max(1, Math.ceil(length * Math.abs(b - a) * 3600 / kph)), phase,
  });

  if (method === 'walk') {
    const legs = [makeLeg('walk', start, end, 4.8)];
    return { legs, fare: 0, seconds: legs[0].seconds };
  }

  const gap = Math.abs(end - start);
  const stops = busStops[city].filter(([position]) => direction * (position - start) > 0 && direction * (end - position) > 0);
  if (method === 'bus' && stops.length < 2) return null;
  if (direction < 0) stops.reverse();
  const access = Math.min(gap * 0.22, 0.035);
  const [pickup, pickupName] = method === 'bus' ? stops[0] : [start + direction * access, 'Taxi pickup'] as const;
  const [dropoff, dropoffName] = method === 'bus' ? stops[stops.length - 1] : [end - direction * access, 'Taxi drop-off'] as const;
  const legs: Leg[] = [
    makeLeg('walk', start, pickup, 4.8, method === 'bus' ? 'stop' : 'pickup'),
    { mode: 'wait', from: pickup, to: pickup, seconds: method === 'bus' ? 300 : 180, stop: pickupName },
    makeLeg(method, pickup, dropoff, method === 'bus' ? 18 : 28),
    { ...makeLeg('walk', dropoff, end, 4.8, 'egress'), stop: dropoffName },
  ];
  return {
    legs, fare: method === 'bus' ? cities[city].fare : 450 + Math.ceil(gap * length * 160),
    seconds: legs.reduce((total, leg) => total + leg.seconds, 0),
  };
}

export function legName(leg: Leg) {
  if (leg.label) return leg.label;
  if (leg.phase === 'stop') return 'Walk to the bus stop';
  if (leg.phase === 'pickup') return 'Walk to the taxi pickup';
  if (leg.phase === 'egress') return 'Walk from drop-off';
  return modeNames[leg.mode];
}

export function journeyPosition(city: CityId, journey: Journey) {
  const leg = tripPlan(city, journey.from, journey.destination, journey.method)?.legs[journey.leg];
  if (!leg) return placePosition(city, journey.from);
  if (leg.path) return pathPosition(leg.path, journey.elapsed / leg.seconds);
  return routePosition(city, leg.from + (leg.to - leg.from) * Math.min(journey.elapsed / leg.seconds, 1));
}

export function legStart(city: CityId, leg: Leg) {
  return leg.path?.[0] ?? routePosition(city, leg.from);
}

function pathPosition(path: Coordinates[], fraction: number): Coordinates {
  let remaining = distanceKm(path) * Math.max(0, Math.min(1, fraction));
  for (let index = 1; index < path.length; index++) {
    const [lon, lat] = path[index - 1];
    const [nextLon, nextLat] = path[index];
    const length = distanceKm([path[index - 1], path[index]]);
    if (length && remaining <= length) {
      return [lon + (nextLon - lon) * remaining / length, lat + (nextLat - lat) * remaining / length];
    }
    remaining -= length;
  }
  return path[path.length - 1];
}

export function journeyLine(city: CityId, from: PlaceId, to: PlaceId, method: Transport): Coordinates[] {
  if (method === 'train') return subwayPlan(city, from, to)?.legs.flatMap(leg => leg.path ?? []) ?? [];
  const start = placeDetails[from].progress;
  const end = placeDetails[to].progress;
  const route = cities[city].route;
  const total = distanceKm(route);
  const low = Math.min(start, end);
  const high = Math.max(start, end);
  let length = 0;
  const between = route.filter((point, index) => {
    if (index) length += distanceKm([route[index - 1], point]);
    return length > low * total && length < high * total;
  });
  return [placePosition(city, from), ...(start < end ? between : between.reverse()), placePosition(city, to)];
}
