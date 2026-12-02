import { auditionRoute } from './data/audition-route.ts';
import { bronxRoute } from './data/bronx-route.ts';

export const cities = {
  'los-angeles': {
    name: 'Los Angeles', region: 'California', neighborhood: 'East Hollywood',
    housing: 'Room in a shared apartment', casting: 'Silverline Casting',
    venue: 'Hollywood, Los Angeles', corridor: 'Sunset Boulevard', streetLabel: 'Sunset Blvd',
    route: auditionRoute, minutes: 24, fare: 275, savings: 35000,
  },
  'new-york': {
    name: 'New York City', region: 'New York', neighborhood: 'Hunts Point',
    housing: 'Room in a shared apartment', casting: 'Crosstown Casting',
    venue: 'Concourse, The Bronx', corridor: 'East 163rd Street', streetLabel: 'E 163rd St',
    route: bronxRoute, minutes: 28, fare: 275, savings: 35000,
  },
} as const;

export type CityId = keyof typeof cities;

export function isCityId(value: unknown): value is CityId {
  return typeof value === 'string' && Object.hasOwn(cities, value);
}
