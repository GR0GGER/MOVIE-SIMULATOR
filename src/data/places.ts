import { actingSchools } from './acting-schools.ts';
import { expandedStarts, type ExpandedCityId } from './starter-cities.ts';
import type { CityId } from '../cities.ts';
import type { Coordinates, PlaceId } from '../mobility.ts';

type Site = {
  coordinates: Coordinates;
  corridor: number;
  name?: string;
  address?: string;
  access?: Coordinates[];
};

function localSites(id: ExpandedCityId, start: (typeof expandedStarts)[ExpandedCityId]): Record<PlaceId, Site> {
  const [lon, lat] = start.home;
  // Fictional career services use separate nearby destinations so each remains selectable on the map.
  const nearby = (east: number, north: number): Site => ({ coordinates: [lon + east, lat + north], corridor: 0 });
  const [name, address, coordinates] = start.library;
  const library = { name, address, coordinates, corridor: 1 };
  return {
    home: { coordinates: start.home, corridor: 0, name: `${start.neighborhood} starter apartment` },
    library, 'central-library': library,
    grocery: nearby(0.00135, 0.00055), copy: nearby(-0.00155, 0.00030),
    casting: nearby(0.00185, -0.00083), photographer: nearby(-0.00135, -0.00070),
    school: { ...actingSchools[id], corridor: 0 }, representation: nearby(0.00225, 0.00115),
    shop: nearby(-0.00200, 0.00074), post: nearby(0.00046, -0.00105),
  };
}

const expandedSites = Object.fromEntries(Object.entries(expandedStarts).map(([id, start]) => [id, localSites(id as ExpandedCityId, start)])) as Record<ExpandedCityId, Record<PlaceId, Site>>;

export const sites: Record<CityId, Record<PlaceId, Site>> = {
  'los-angeles': {
    home: { coordinates: [-118.24655, 34.04293], corridor: 0, name: 'Skid Row starter apartment',
      access: [[-118.252039, 34.04667], [-118.271, 34.064], [-118.29387, 34.090868], [-118.293949, 34.09815]] },
    'central-library': { coordinates: [-118.2551963, 34.0506708], corridor: 0,
      name: 'Los Angeles Central Library', address: '630 West Fifth Street, Los Angeles',
      access: [[-118.252039, 34.04667], [-118.271, 34.064], [-118.29387, 34.090868], [-118.293949, 34.09815]] },
    grocery: { coordinates: [-118.24808, 34.04397], corridor: 0,
      access: [[-118.252039, 34.04667], [-118.271, 34.064], [-118.29387, 34.090868], [-118.293949, 34.09815]] },
    representation: { coordinates: [-118.320, 34.09818], corridor: 0.81 },
    casting: { coordinates: [-118.326322, 34.098018], corridor: 1 },
    library: {
      coordinates: [-118.2889504, 34.0910406], corridor: 0,
      name: 'Cahuenga Branch Library', address: '4591 Santa Monica Blvd, Los Angeles',
      access: [[-118.29179, 34.09079], [-118.29176, 34.09816]],
    },
    photographer: { coordinates: [-118.305603, 34.09825], corridor: 0.36 },
    school: { ...actingSchools['los-angeles'], corridor: 0.56 },
    shop: { coordinates: [-118.317258, 34.09792], corridor: 0.72 },
    post: { coordinates: [-118.321466, 34.09789], corridor: 0.85 },
    copy: { coordinates: [-118.30269, 34.09828], corridor: 0.27 },
  },
  'new-york': {
    home: { coordinates: [-73.885889, 40.814582], corridor: 0 },
    'central-library': { coordinates: [-73.894598, 40.862976], corridor: 0,
      name: 'Bronx Library Center', address: '294 East Kingsbridge Road, The Bronx' },
    grocery: { coordinates: [-73.88825, 40.81704], corridor: 0.095 },
    representation: { coordinates: [-73.916, 40.8248], corridor: 0.9 },
    casting: { coordinates: [-73.920744, 40.826284], corridor: 1 },
    library: {
      coordinates: [-73.894164, 40.818686], corridor: 0.2477,
      name: 'Hunts Point Library', address: '877 Southern Boulevard, The Bronx',
    },
    photographer: { coordinates: [-73.896525, 40.82113], corridor: 0.36 },
    school: { ...actingSchools['new-york'], corridor: 0.56 },
    shop: { coordinates: [-73.910134, 40.82468], corridor: 0.72 },
    post: { coordinates: [-73.914859, 40.82435], corridor: 0.85 },
    copy: { coordinates: [-73.892718, 40.82082], corridor: 0.27 },
  },
  ...expandedSites,
};
