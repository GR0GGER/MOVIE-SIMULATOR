import { isRailMode, railPlan } from './rail-travel.ts';
import type { TrackLevel } from './data/rail-networks.ts';
import { skidRowBus } from './data/skid-row-route.ts';
import { sites } from './data/places.ts';
import { fourTrain, sixTrain } from './data/bronx-rail.ts';
import { cities, hasBundledTransit, type CityId } from './cities.ts';
import { distanceKm, routePosition } from './simulation.ts';

export const placeIds = ['home', 'casting', 'library', 'photographer', 'school', 'shop', 'post', 'copy', 'representation', 'grocery', 'central-library'] as const;
export type PlaceId = typeof placeIds[number];
export type Coordinates = [number, number];
export type Destination = PlaceId | Coordinates;

export function isDestination(value: unknown): value is Destination {
  return isPlace(value) || Array.isArray(value) && value.length === 2
    && value.every(Number.isFinite) && Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 85;
}

export function sameDestination(a: Destination, b: Destination) {
  return typeof a === 'string' || typeof b === 'string' ? a === b : a[0] === b[0] && a[1] === b[1];
}

export const transports = ['walk', 'bus', 'taxi', 'train', 'cityRail', 'subway', 'intercityRail'] as const;
export type Transport = typeof transports[number];
type LegMode = Transport | 'wait' | 'flight' | 'ferry';
export const modeNames: Record<LegMode, string> = { walk: 'On foot', bus: 'City bus', taxi: 'Taxi', train: 'Subway', cityRail: 'City train', subway: 'Subway', intercityRail: 'Intercity train', wait: 'Waiting to board', flight: 'Flight', ferry: 'Ferry' };

export const placeDetails = {
  home: { icon: '⌂' },
  casting: { icon: 'A' },
  library: { icon: '▤' },
  photographer: { icon: '◉' },
  school: { icon: '🎭' },
  shop: { icon: '▣' },
  post: { icon: '✉' },
  copy: { icon: '⌨' },
  representation: { icon: '◆' },
  grocery: { icon: '▤' },
  'central-library': { icon: '▤' },
} satisfies Record<PlaceId, { icon: string }>;

export function placeName(city: CityId, place: Destination) {
  if (typeof place !== 'string') return 'Map waypoint';
  switch (place) {
    case 'grocery': return 'Neighborhood grocery';
    case 'home': return sites[city].home.name ?? 'Starter apartment';
    case 'representation': return 'Representation meeting offices';
    case 'casting': return cities[city].casting;
    case 'library': case 'central-library': return sites[city][place].name!;
    case 'photographer': return 'Portrait studio';
    case 'school': return sites[city][place].name!;
    case 'shop': return 'Electronics shop';
    case 'post': return 'Post office';
    case 'copy': return 'Internet café';
  }
}

export function isPlace(value: unknown): value is PlaceId {
  return typeof value === 'string' && Object.hasOwn(placeDetails, value);
}

export function placePosition(city: CityId, id: Destination): Coordinates {
  return typeof id === 'string' ? sites[city][id].coordinates : id;
}

const busStops: Record<'los-angeles' | 'new-york', [number, string, Coordinates][]> = {
  'los-angeles': [
    [0.0623, 'Sunset / Edgemont', [-118.295966, 34.098016]], [0.1401, 'Sunset / Alexandria', [-118.298483, 34.098007]], [0.2078, 'Sunset / Normandie', [-118.300677, 34.098002]],
    [0.2789, 'Sunset / Kingsley', [-118.302979, 34.097999]], [0.4620, 'Sunset / Western', [-118.308905, 34.097984]], [0.6018, 'Sunset / Wilton', [-118.313431, 34.098222]],
    [0.7371, 'Sunset / Bronson', [-118.317811, 34.098183]], [0.8809, 'Sunset / Gower', [-118.322467, 34.097907]],
  ],
  'new-york': [
    [0.0520, 'Hunts Point Av / Faile St', [-73.887208, 40.815915]], [0.0923, 'Hunts Point Av / Lafayette Av', [-73.88816, 40.81696]],
    [0.1594, 'Hunts Point Av / Seneca Av', [-73.889683, 40.819273]], [0.2185, 'Hunts Point Av / Bruckner Blvd', [-73.890936, 40.820353]],
    [0.2413, 'Hunts Point Av / Southern Blvd', [-73.891511, 40.820942]], [0.2828, 'E 163 St / Simpson St', [-73.893261, 40.82101]],
    [0.3633, 'E 163 St / Intervale Av', [-73.896763, 40.821064]], [0.4150, 'E 163 St / Westchester Av', [-73.898853, 40.820972]],
    [0.4947, 'E 163 St / Prospect Av', [-73.90107, 40.822313]], [0.5584, 'E 163 St / Tinton Av', [-73.903638, 40.822922]],
    [0.6228, 'E 163 St / Trinity Av', [-73.906235, 40.823544]], [0.6940, 'E 163 St / 3 Av', [-73.909103, 40.824299]],
    [0.8181, 'E 161 St / Melrose Av', [-73.913643, 40.824041]], [0.8893, 'E 161 St / Park Av', [-73.916451, 40.824865]],
    [0.9461, 'E 161 St / Morris Av', [-73.918605, 40.82569]],
  ],
};

export function transitMapPoints(city: CityId) {
  if (!hasBundledTransit(city)) return [];
  const local: Array<[string, Coordinates]> = city === 'los-angeles' ? [
    ['6th / Broadway · Metro Line 4', [-118.25227, 34.046694]],
    ['Santa Monica / Madison · Metro Line 4', [-118.289121, 34.091001]],
    ['Santa Monica / Vermont · Metro Line 4', [-118.29203, 34.090771]],
    ['Santa Monica / Hobart · Metro Line 4', [-118.304446, 34.09093]],
    ['Santa Monica / Vine · Metro Line 4', [-118.326955, 34.090871]],
  ] : [
    ['Hunts Point Av subway', [-73.890442, 40.820819]],
    ['3 Av–138 St subway', [-73.925386, 40.810282]],
    ['138 St–Grand Concourse subway', [-73.929689, 40.813091]],
    ['161 St–Yankee Stadium subway', [-73.925745, 40.827854]],
  ];
  return [...local, ...busStops[city].map(([, name, point]): [string, Coordinates] => [name, point])];
}

export function placeAddress(city: CityId, id: Destination) {
  return typeof id === 'string' ? sites[city][id].address : `${id[1].toFixed(5)}, ${id[0].toFixed(5)}`;
}

export type Leg = {
  railLevel?: TrackLevel;
  service?: 'chauffeur' | 'private-jet';
  mode: LegMode; seconds: number;
  phase?: 'pickup' | 'stop' | 'egress';
  stop?: string;
  path: Coordinates[];
  label?: string;
  routed?: boolean;
  streetAccess?: [number, number];
  marker?: Coordinates;
};

export type TripPlan = { legs: Leg[]; fare: number; seconds: number };

export type Journey = {
  from: Destination; destination: Destination; method: Transport | 'flight' | 'ferry'; leg: number; elapsed: number; plan?: TripPlan;
};

function subwayPlan(city: CityId, from: PlaceId, to: PlaceId) {
  if (city !== 'new-york' || !((from === 'home' && to === 'casting') || (from === 'casting' && to === 'home'))) return null;
  const forward = from === 'home';
  const lines = forward ? [sixTrain, fourTrain] : [[...fourTrain].reverse(), [...sixTrain].reverse()];
  const services = forward ? ['6 train', '4 train'] : ['4 train', '6 train'];
  const stations = forward
    ? ['Hunts Point Av', '3 Av–138 St', '138 St–Grand Concourse', '161 St–Yankee Stadium']
    : ['161 St–Yankee Stadium', '138 St–Grand Concourse', '3 Av–138 St', 'Hunts Point Av'];
  // Entrances from the NYC Open Data subway entrances inventory.
  const entrances: Coordinates[] = [
    [-73.890442, 40.820819], [-73.925386, 40.810282],
    [-73.929689, 40.813091], [-73.925745, 40.827854],
  ];
  if (!forward) entrances.reverse();
  const walk = (path: Coordinates[], label: string, stop?: string): Leg => ({
    mode: 'walk', seconds: Math.max(1, Math.ceil(distanceKm(path) * 750)), path, label,
    ...(stop ? { stop } : {}),
  });
  const wait = (point: Coordinates, marker: Coordinates, stop: string): Leg => ({ mode: 'wait', seconds: 300, path: [point], marker, stop });
  const rail = (path: Coordinates[], label: string, railLevel: TrackLevel): Leg => ({
    mode: 'train', seconds: Math.ceil(distanceKm(path) * 145), path, label, railLevel,
  });
  const [first, second] = lines;
  const [entry, exitTransfer, entryTransfer, exit] = entrances;
  const legs: Leg[] = [
    { ...walk([placePosition(city, from), entry, first[0]], 'Walk to the subway'), streetAccess: [0, 1] },
    wait(first[0], entry, stations[0]),
    rail(first, services[0], forward ? 'underground' : 'elevated'),
    { ...walk([first[first.length - 1], exitTransfer, entryTransfer, second[0]], 'Walk to transfer station', stations[2]), streetAccess: [1, 2] },
    wait(second[0], entryTransfer, stations[2]),
    rail(second, services[1], forward ? 'elevated' : 'underground'),
    { ...walk([second[second.length - 1], exit, placePosition(city, to)], 'Walk from the subway', stations[3]),
      phase: 'egress' as const, marker: exit, streetAccess: [1, 2] },
  ];
  return { legs, fare: 550, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}

export function needsStreetRoute(city: CityId, from: Destination, to: Destination) {
  return !hasBundledTransit(city) || from === 'school' || to === 'school' || typeof from !== 'string' || typeof to !== 'string';
}

function downtownBusPlan(from: PlaceId, to: PlaceId): TripPlan {
  const startsAtHome = ['home', 'grocery', 'central-library'].includes(from);
  const home = placePosition('los-angeles', startsAtHome ? from : to);
  const venue = placePosition('los-angeles', startsAtHome ? to : from);
  const city = 'los-angeles';
  const stops: [number, string, Coordinates][] = [
    [240, 'Santa Monica / Madison', [-118.289121, 34.091001]],
    [243, 'Santa Monica / Vermont', [-118.29203, 34.090771]],
    [252, 'Santa Monica / Alexandria', [-118.298214, 34.09097]],
    [262, 'Santa Monica / Hobart', [-118.304446, 34.09093]],
    [274, 'Santa Monica / Western', [-118.309493, 34.090912]],
    [277, 'Santa Monica / Wilton', [-118.313393, 34.090894]],
    [283, 'Santa Monica / Bronson', [-118.31776, 34.090888]],
    [288, 'Santa Monica / Gower', [-118.322096, 34.090879]],
    [293, 'Santa Monica / Vine', [-118.326955, 34.090871]],
  ];
  const [dropIndex, venueStop, venuePoint] = stops.reduce((best, stop) =>
    distanceKm([venue, stop[2]]) < distanceKm([venue, best[2]]) ? stop : best);
  const downtownPoint: Coordinates = [-118.25227, 34.046694];
  const path = [downtownPoint, ...skidRowBus.slice(0, dropIndex + 1), venuePoint];
  if (!startsAtHome) path.reverse();
  const a = startsAtHome ? home : venue;
  const b = startsAtHome ? venue : home;
  const pickup = path[0];
  const exit = path[path.length - 1];
  const walkLeg = (begin: Coordinates, end: Coordinates, phase: 'stop' | 'egress'): Leg => {
    const points: Coordinates[] = [begin, [end[0], begin[1]], end];
    return { mode: 'walk', path: points, phase, seconds: Math.max(1, Math.ceil(distanceKm(points) * 750)) };
  };
  const boarding = startsAtHome ? '6th / Broadway' : venueStop;
  const legs: Leg[] = [
    walkLeg(a, pickup, 'stop'), { mode: 'wait', path: [pickup], seconds: 300, stop: boarding },
    { mode: 'bus', path, seconds: Math.max(1, Math.ceil(distanceKm(path) * 200)), label: 'Metro Line 4' },
    { ...walkLeg(exit, b, 'egress'), stop: startsAtHome ? venueStop : '6th / Broadway' },
  ];
  return { legs, fare: cities[city].fare, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}

export function tripPlan(city: CityId, from: Destination, destination: Destination, method: Transport, year = 2000): TripPlan | null {
  if (sameDestination(from, destination)) return null;
  if (isRailMode(method)) return railPlan(placePosition(city, from), placePosition(city, destination), method, year);
  if (!hasBundledTransit(city) || from === 'school' || destination === 'school' || typeof from !== 'string' || typeof destination !== 'string') {
    if (method !== 'walk' && method !== 'taxi') return null;
    const a = placePosition(city, from);
    const b = placePosition(city, destination);
    const distance = distanceKm([a, b]);
    const legs: Leg[] = [];
    if (method === 'taxi') legs.push({ mode: 'wait', seconds: 180, path: [a], stop: 'Taxi pickup' });
    legs.push({ mode: method, seconds: Math.max(1, Math.ceil(distance * (method === 'walk' ? 750 : 129))), path: [a, b] });
    return { legs, fare: method === 'walk' ? 0 : 450 + Math.ceil(distance * 160), seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
  }
  if (method === 'train') return subwayPlan(city, from, destination);
  const localDowntown = city === 'los-angeles' && ['home', 'grocery', 'central-library'].includes(from) && ['home', 'grocery', 'central-library'].includes(destination);
  if (localDowntown) {
    if (method === 'bus') return null;
    const a = placePosition(city, from);
    const b = placePosition(city, destination);
    const path: Coordinates[] = [a, [b[0], a[1]], b];
    const distance = distanceKm(path);
    const leg: Leg = { mode: method, path, seconds: Math.ceil(distance * (method === 'walk' ? 750 : 129)) };
    const legs: Leg[] = method === 'taxi' ? [{ mode: 'wait', path: [a], seconds: 180, stop: 'Taxi pickup' }, leg] : [leg];
    return { legs, fare: method === 'taxi' ? 450 + Math.ceil(distance * 160) : 0, seconds: legs.reduce((total, item) => total + item.seconds, 0) };
  }
  if (method === 'bus' && city === 'los-angeles' && (['home', 'grocery', 'central-library'].includes(from) || ['home', 'grocery', 'central-library'].includes(destination)))
    return downtownBusPlan(from, destination);
  const start = sites[city][from].corridor;
  const end = sites[city][destination].corridor;
  const direction = Math.sign(end - start);
  const accessPath = (place: PlaceId) => [placePosition(city, place), ...(sites[city][place].access ?? [])];
  const makeLeg = (mode: Transport, a: number, b: number, kph: number, startPlace?: PlaceId, endPlace?: PlaceId, phase?: Leg['phase']): Leg => {
    const path = [
      ...(startPlace ? accessPath(startPlace) : []),
      ...corridorPath(city, a, b),
      ...(endPlace ? accessPath(endPlace).reverse() : []),
    ];
    return { mode, path, seconds: Math.max(1, Math.ceil(distanceKm(path) * 3600 / kph)), ...(phase ? { phase } : {}) };
  };

  if (method === 'walk') {
    const legs = [makeLeg('walk', start, end, 4.8, from, destination)];
    return { legs, fare: 0, seconds: legs[0].seconds };
  }

  if (method === 'taxi') {
    const path = makeLeg('walk', start, end, 4.8, from, destination).path;
    const length = distanceKm(path);
    const edge = Math.min(0.12, 0.035 / length);
    const pickup = pathPosition(path, edge);
    const dropoff = pathPosition(path, 1 - edge);
    const make = (mode: Transport, points: Coordinates[], kph: number, phase?: Leg['phase']): Leg => ({
      mode, path: points, ...(phase ? { phase } : {}), seconds: Math.max(1, Math.ceil(distanceKm(points) * 3600 / kph)),
    });
    let cumulative = 0;
    const ride = path.filter((point, index) => {
      if (index) cumulative += distanceKm([path[index - 1], point]);
      return cumulative > edge * length && cumulative < (1 - edge) * length;
    });
    const legs = [
      make('walk', [path[0], pickup], 4.8, 'pickup'),
      { mode: 'wait', path: [pickup], seconds: 180, stop: 'Taxi pickup' } satisfies Leg,
      make('taxi', [pickup, ...ride, dropoff], 28),
      { ...make('walk', [dropoff, path[path.length - 1]], 4.8, 'egress'), stop: 'Taxi drop-off' },
    ];
    return { legs, fare: 450 + Math.ceil(distanceKm(legs[2].path) * 160), seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
  }

  const stops = busStops[city].filter(([position]) => direction * (position - start) > 0 && direction * (end - position) > 0);
  if (stops.length < 2) return null;
  if (direction < 0) stops.reverse();
  const [pickup, pickupName, pickupPoint] = stops[0];
  const [dropoff, dropoffName, dropoffPoint] = stops[stops.length - 1];
  const appendAccess = (leg: Leg, before: Coordinates[], after: Coordinates[], kph: number): Leg => {
    const path = [...before, ...leg.path, ...after];
    return { ...leg, path, seconds: Math.max(1, Math.ceil(distanceKm(path) * 3600 / kph)) };
  };
  const legs: Leg[] = [
    appendAccess(makeLeg('walk', start, pickup, 4.8, from, undefined, 'stop'), [], [pickupPoint], 4.8),
    { mode: 'wait', path: [pickupPoint], seconds: 300, stop: pickupName },
    appendAccess(makeLeg('bus', pickup, dropoff, 18), [pickupPoint], [dropoffPoint], 18),
    { ...appendAccess(makeLeg('walk', dropoff, end, 4.8, undefined, destination, 'egress'), [dropoffPoint], [], 4.8), stop: dropoffName },
  ];
  return { legs, fare: cities[city].fare, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}

export function legName(leg: Leg) {
  if (leg.label) return leg.label;
  if (leg.phase === 'stop') return 'Walk to the bus stop';
  if (leg.phase === 'pickup') return 'Walk to the taxi pickup';
  if (leg.phase === 'egress') return 'Walk from drop-off';
  return modeNames[leg.mode];
}

const travelLabels = {
  walk: 'On Foot', bus: 'Bus Travel', taxi: 'Taxi Travel', train: 'Train Travel', cityRail: 'City Train', subway: 'Subway Travel', intercityRail: 'Intercity Train',
  flight: 'Plane Flight', ferry: 'Ferry', chauffeur: 'Private Chauffeur', 'private-jet': 'Private Jet',
} as const;

export function travelPanelLabel(plan: TripPlan, index: number) {
  const active = plan.legs[index];
  const leg = active?.mode === 'wait'
    ? plan.legs.slice(index + 1).find(item => item.mode !== 'wait') ?? plan.legs.slice(0, index).reverse().find(item => item.mode !== 'wait')
    : active;
  if (!leg || leg.mode === 'wait') return undefined;
  const hiredCar = leg.mode === 'taxi' && plan.legs.some(item => item.stop === 'Prearranged pickup');
  return travelLabels[leg.service ?? (hiredCar ? 'chauffeur' : leg.mode)];
}

export function journeyPosition(city: CityId, journey: Journey) {
  const leg = journeyPlan(city, journey)?.legs[journey.leg];
  if (!leg) return placePosition(city, journey.from);
  return pathPosition(leg.path, journey.elapsed / leg.seconds);
}

function pathPosition(path: Coordinates[], fraction: number): Coordinates {
  let remaining = distanceKm(path) * Math.max(0, Math.min(1, fraction));
  for (let index = 1; index < path.length; index++) {
    const [lon, lat] = path[index - 1];
    const [nextLon, nextLat] = path[index];
    const length = distanceKm([path[index - 1], path[index]]);
    if (length && remaining <= length) {
      const span = nextLon - lon;
      const delta = Math.abs(span) > 180 ? span - 360 * Math.sign(span) : span;
      const lng = lon + delta * remaining / length;
      return [Math.abs(lng) > 180 ? lng - 360 * Math.sign(lng) : lng, lat + (nextLat - lat) * remaining / length];
    }
    remaining -= length;
  }
  return path[path.length - 1];
}

export function journeyPlan(city: CityId, journey: Journey) {
  return journey.plan ?? (journey.method === 'flight' || journey.method === 'ferry' ? null : tripPlan(city, journey.from, journey.destination, journey.method));
}

export function journeyLine(plan: TripPlan): Coordinates[] {
  return plan.legs.flatMap(leg => leg.path);
}

function corridorPath(city: CityId, start: number, end: number): Coordinates[] {
  const route = cities[city].route;
  const total = distanceKm(route);
  const low = Math.min(start, end);
  const high = Math.max(start, end);
  let length = 0;
  const between = route.filter((point, index) => {
    if (index) length += distanceKm([route[index - 1], point]);
    return length > low * total && length < high * total;
  });
  return [routePosition(city, start), ...(start < end ? between : between.reverse()), routePosition(city, end)];
}
