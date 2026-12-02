import { auditionRoute } from './data/audition-route.ts';

export const route = auditionRoute;

export const places = {
  home: { name: 'East Hollywood', coordinates: route[0] },
  casting: { name: 'Silverline Casting', coordinates: route[route.length - 1] },
} as const;

export const trip = { minutes: 24, fare: 275, appointment: 9 * 60, corridor: 'Sunset Boulevard' };

export function distanceKm(points: readonly (readonly [number, number])[]) {
  const rad = Math.PI / 180;
  return points.slice(1).reduce((sum, [lon, lat], index) => {
    const [prevLon, prevLat] = points[index];
    const a = Math.sin((lat - prevLat) * rad / 2) ** 2
      + Math.cos(prevLat * rad) * Math.cos(lat * rad) * Math.sin((lon - prevLon) * rad / 2) ** 2;
    return sum + 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  }, 0);
}

const segmentLengths = route.slice(1).map((point, index) => distanceKm([route[index], point]));
const tripLength = segmentLengths.reduce((total, segment) => total + segment, 0);

export function routePosition(progress: number): [number, number] {
  let remaining = progress * tripLength;
  for (const [index, segment] of segmentLengths.entries()) {
    if (remaining <= segment && segment > 0) {
      const [x, y] = route[index];
      const [nextX, nextY] = route[index + 1];
      const fraction = remaining / segment;
      return [x + (nextX - x) * fraction, y + (nextY - y) * fraction];
    }
    remaining -= segment;
  }
  return places.casting.coordinates;
}

export type Choice = 'grounded' | 'bold';
export type Save = {
  version: 1;
  stage: 'home' | 'travel' | 'arrived' | 'auditioned';
  choice: Choice | null;
};

export const initialSave: Save = { version: 1, stage: 'home', choice: null };

export function parseSave(value: unknown): Save {
  if (typeof value !== 'object' || value === null) throw new Error('Invalid save file.');
  const { version, stage, choice } = value as Partial<Save>;
  if (version !== 1 || (stage !== 'home' && stage !== 'travel' && stage !== 'arrived' && stage !== 'auditioned')) {
    throw new Error('This save version is unsupported or invalid.');
  }
  if (stage === 'auditioned' ? choice !== 'grounded' && choice !== 'bold' : choice !== null) {
    throw new Error('Invalid audition state.');
  }
  return { version, stage, choice: choice ?? null };
}

export function startTrip(save: Save): Save {
  return save.stage === 'home' ? { ...save, stage: 'travel' } : save;
}

export function finishTrip(save: Save): Save {
  return save.stage === 'travel' ? { ...save, stage: 'arrived' } : save;
}

export function audition(save: Save, choice: Choice): Save {
  return save.stage === 'arrived' ? { ...save, stage: 'auditioned', choice } : save;
}

export function status(save: Save, progress = 0) {
  const elapsed = save.stage === 'home' ? 0
    : save.stage === 'travel' ? Math.floor(trip.minutes * progress)
    : save.stage === 'arrived' ? trip.minutes : trip.appointment - 8 * 60 + 12;
  return {
    minute: 8 * 60 + elapsed,
    balance: 35000 - (save.stage === 'home' ? 0 : trip.fare),
    location: save.stage === 'home' ? places.home.name
      : save.stage === 'travel' ? 'In transit' : places.casting.name,
  };
}

export function clock(minute: number) {
  const hour = Math.floor(minute / 60) % 24;
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export const money = (cents: number) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD',
}).format(cents / 100);
