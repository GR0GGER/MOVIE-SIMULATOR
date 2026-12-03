import { cities, hasBundledTransit, type CityId } from './cities.ts';

export function distanceKm(points: readonly (readonly [number, number])[]) {
  const rad = Math.PI / 180;
  return points.slice(1).reduce((sum, [lon, lat], index) => {
    const [prevLon, prevLat] = points[index];
    const a = Math.sin((lat - prevLat) * rad / 2) ** 2
      + Math.cos(prevLat * rad) * Math.cos(lat * rad) * Math.sin((lon - prevLon) * rad / 2) ** 2;
    return sum + 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  }, 0);
}

function measureRoute(route: [number, number][]) {
  const segments = route.slice(1).map((point, index) => distanceKm([route[index], point]));
  return { segments, total: segments.reduce((sum, segment) => sum + segment, 0) };
}

const measuredRoutes = {
  'los-angeles': measureRoute(cities['los-angeles'].route),
  'new-york': measureRoute(cities['new-york'].route),
};

export function routePosition(city: CityId, progress: number): [number, number] {
  const { route } = cities[city];
  if (progress <= 0) return route[0];
  if (progress >= 1) return route[route.length - 1];
  const { segments, total } = hasBundledTransit(city) ? measuredRoutes[city] : measureRoute(route);
  let remaining = progress * total;
  for (const [index, segment] of segments.entries()) {
    if (remaining <= segment && segment > 0) {
      const [x, y] = route[index];
      const [nextX, nextY] = route[index + 1];
      const fraction = remaining / segment;
      return [x + (nextX - x) * fraction, y + (nextY - y) * fraction];
    }
    remaining -= segment;
  }
  return route[route.length - 1];
}

export function clock(minute: number, second?: number) {
  const hour = String(Math.floor(minute / 60) % 24).padStart(2, '0');
  const minutes = String(minute % 60).padStart(2, '0');
  return `${hour}:${minutes}${second === undefined ? '' : `:${String(second).padStart(2, '0')}`}`;
}

export const money = (cents: number) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD',
}).format(cents / 100);
