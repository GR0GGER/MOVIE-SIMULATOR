import { distanceKm } from './simulation.ts';
import type { Coordinates, Transport, TripPlan } from './mobility.ts';

export const routingProvider = 'https://routing.openstreetmap.de/';
const cache = new Map<string, { path: Coordinates[]; seconds: number }>();
let nextRequest = 0;

export async function streetEstimate(plan: TripPlan, method: Transport): Promise<TripPlan> {
  const index = plan.legs.findIndex(leg => leg.mode === (method === 'walk' ? 'walk' : 'taxi'));
  if (index < 0 || (method !== 'walk' && method !== 'taxi')) throw new Error('Street estimate unavailable for this mode.');
  const leg = plan.legs[index];
  const from = leg.path[0];
  const to = leg.path.at(-1);
  if (!from || !to) throw new Error('Route endpoints unavailable.');
  const profile = method === 'walk' ? 'foot' : 'car';
  const key = `${profile}/${from.join(',')};${to.join(',')}`;
  let result = cache.get(key);
  if (!result) {
    if (Date.now() < nextRequest) throw new Error('Try again in a moment.');
    nextRequest = Date.now() + 1500;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const url = `${routingProvider}routed-${profile}/route/v1/driving/${from.join(',')};${to.join(',')}?overview=full&geometries=geojson&alternatives=false`;
      const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
      if (!response.ok) throw new Error('Route service unavailable.');
      const payload = await response.json();
      const route = payload.routes?.[0];
      const coordinates = route?.geometry?.coordinates as unknown;
      if (payload.code !== 'Ok' || !Number.isFinite(route?.duration) || route.duration <= 0 || route.duration > 14400
        || !Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > 1000
        || !coordinates.every(point => Array.isArray(point) && point.length === 2
          && point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90)) {
        throw new Error('The service did not return a usable street route.');
      }
      const access = distanceKm([from, coordinates[0]]) + distanceKm([coordinates[coordinates.length - 1], to]);
      if (access > 0.20) throw new Error('The service could not route close to this location.');
      result = { path: [from, ...coordinates, to], seconds: Math.ceil(route.duration + access * 750) };
      if (cache.size >= 64) cache.clear();
      cache.set(key, result);
    } finally {
      clearTimeout(timeout);
    }
  }
  const legs = plan.legs.map((item, i) => i === index ? { ...item, ...result, routed: true } : item);
  return { ...plan, legs, seconds: legs.reduce((total, item) => total + item.seconds, 0) };
}
