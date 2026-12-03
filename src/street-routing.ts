import { distanceKm } from './simulation.ts';
import type { Coordinates, Leg, TripPlan } from './mobility.ts';

export const routingProvider = 'https://routing.openstreetmap.de/';
const cache = new Map<string, Promise<{ path: Coordinates[]; seconds: number }>>();
let queue = Promise.resolve();
let nextRequest = 0;

async function requestRoute(from: Coordinates, to: Coordinates, profile: 'foot' | 'car') {
  const wait = nextRequest - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  nextRequest = Date.now() + 1500;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const overview = distanceKm([from, to]) > 50 ? 'simplified' : 'full';
    const url = `${routingProvider}routed-${profile}/route/v1/driving/${from.join(',')};${to.join(',')}?overview=${overview}&geometries=geojson&alternatives=false`;
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok) throw new Error('Route service unavailable.');
    const payload = await response.json();
    const route = payload.routes?.[0];
    const coordinates = route?.geometry?.coordinates as unknown;
    if (payload.code !== 'Ok' || !Number.isFinite(route?.duration) || route.duration <= 0
      || !Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > 1000
      || !coordinates.every(point => Array.isArray(point) && point.length === 2
        && point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90)) {
      throw new Error('The service did not return a usable street route.');
    }
    const startAccess = distanceKm([from, coordinates[0]]);
    const endAccess = distanceKm([coordinates[coordinates.length - 1], to]);
    const seconds = Math.ceil(route.duration + (startAccess + endAccess) * 750);
    if (startAccess > 0.035 || endAccess > 0.035 || seconds > 14400)
      throw new Error('The service could not route close to this location.');
    return { path: [from, ...coordinates, to] as Coordinates[], seconds };
  } finally {
    clearTimeout(timeout);
  }
}

async function routeLeg(leg: Leg): Promise<Leg> {
  if (leg.railLevel || leg.mode !== 'walk' && leg.mode !== 'taxi') return leg;
  const first = leg.streetAccess?.[0] ?? 0;
  const last = leg.streetAccess?.[1] ?? leg.path.length - 1;
  const from = leg.path[first];
  const to = leg.path[last];
  if (!from || !to) throw new Error('Route endpoints unavailable.');
  if (distanceKm([from, to]) < 0.001) return { ...leg, routed: true };
  const profile = leg.mode === 'walk' ? 'foot' : 'car';
  const key = `${profile}/${from.join(',')};${to.join(',')}`;
  let request = cache.get(key);
  if (!request) {
    request = queue.then(() => requestRoute(from, to, profile));
    queue = request.then(() => {}, () => { if (cache.get(key) === request) cache.delete(key); });
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(key, request);
  }
  const route = await request;
  const before = leg.path.slice(0, first);
  const after = leg.path.slice(last + 1);
  const connectors = distanceKm([...before, from]) + distanceKm([to, ...after]);
  const path = [...before, ...route.path, ...after];
  const seconds = route.seconds + Math.ceil(connectors * 750);
  if (path.length > 1002 || seconds > 14400) throw new Error('Street route exceeds the supported travel distance.');
  return { ...leg, path, seconds, routed: true };
}

export async function streetEstimate(plan: TripPlan): Promise<TripPlan> {
  const legs: Leg[] = [];
  for (const leg of plan.legs) legs.push(await routeLeg(leg));
  return { ...plan, legs, seconds: legs.reduce((total, leg) => total + leg.seconds, 0) };
}
