import type { DayJobKind } from './day-jobs.ts';
import { isDestination, sameDestination, type Coordinates, type Destination } from './mobility.ts';

export const everydayKinds = {
  cafe: { letter: 'C', label: 'Café', subclasses: ['cafe'] },
  restaurant: { letter: 'R', label: 'Restaurant', subclasses: ['restaurant', 'fast_food'] },
  grocery: { letter: 'S', label: 'Grocery store', subclasses: ['supermarket', 'convenience', 'grocery', 'greengrocer'] },
  salon: { letter: 'H', label: 'Hair salon', subclasses: ['hairdresser', 'beauty'] },
  gym: { letter: 'G', label: 'Gym', subclasses: ['fitness_centre', 'gym'] },
  nightclub: { letter: 'N', label: 'Nightclub', subclasses: ['nightclub'] },
};

export type EverydayKind = keyof typeof everydayKinds;
export type EverydayPlace = { coordinates: Coordinates; name: string; kind: EverydayKind | DayJobKind };

export function everydayPlace(properties: Record<string, unknown> | undefined, coordinates: Coordinates): EverydayPlace | undefined {
  const kind = (Object.keys(everydayKinds) as EverydayKind[]).find(key =>
    everydayKinds[key].subclasses.some(subclass => subclass === properties?.subclass));
  if (!kind || !isDestination(coordinates)) return;
  const name = typeof properties?.name === 'string' && properties.name.trim() || everydayKinds[kind].label;
  return { kind, name: name.slice(0, 100), coordinates: coordinates.map(n => Number(n.toFixed(6))) as Coordinates };
}

export function knownPlaceAt<T extends { coordinates: Coordinates }>(places: T[], target: Destination) {
  return places.find(place => sameDestination(place.coordinates, target));
}
