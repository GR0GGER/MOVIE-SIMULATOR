import { expandedStarts, type ExpandedCityId } from './data/starter-cities.ts';
import type { AirportId } from './data/award-travel.ts';
import { auditionRoute } from './data/audition-route.ts';
import { bronxRoute } from './data/bronx-route.ts';

type City = {
  name: string; region: string; neighborhood: string; housing: string;
  casting: string; venue: string; corridor: string; streetLabel: string;
  route: [number, number][]; minutes: number; fare: number; savings: number;
  airport: AirportId; alternateAirport?: AirportId;
};

const expandedCities = Object.fromEntries(Object.entries(expandedStarts).map(([id, start]): [string, City] => [id, {
  ...start, housing: 'Room in a shared apartment', casting: `${start.name} Casting`,
  venue: start.name, corridor: start.neighborhood, streetLabel: start.neighborhood,
  route: [start.home, start.library[2]], minutes: 25, fare: 275, savings: 35000,
}])) as Record<ExpandedCityId, City>;

export const cities = {
  'los-angeles': {
    name: 'Los Angeles', region: 'California', neighborhood: 'Skid Row',
    housing: 'Room in a shared apartment', casting: 'Silverline Casting',
    venue: 'Hollywood, Los Angeles', corridor: 'Sunset Boulevard', streetLabel: 'Sunset Blvd',
    route: auditionRoute, minutes: 24, fare: 275, savings: 35000, airport: 'LAX',
  },
  'new-york': {
    name: 'New York City', region: 'New York', neighborhood: 'Hunts Point',
    housing: 'Room in a shared apartment', casting: 'Crosstown Casting',
    venue: 'Concourse, The Bronx', corridor: 'East 163rd Street', streetLabel: 'E 163rd St',
    route: bronxRoute, minutes: 28, fare: 275, savings: 35000, airport: 'JFK',
  },
  ...expandedCities,
} satisfies Record<string, City>;

export type CityId = keyof typeof cities;

export function isCityId(value: unknown): value is CityId {
  return typeof value === 'string' && Object.hasOwn(cities, value);
}

export const hasBundledTransit = (city: CityId): city is 'los-angeles' | 'new-york' => city === 'los-angeles' || city === 'new-york';
