import type { LayerSpecification, Map } from 'maplibre-gl';

export const streetSource = 'osm-streets';
const host = 'https://tiles.openfreemap.org';
export const streetGlyphs = `${host}/fonts/{fontstack}/{range}.pbf`;

const streetLayers: LayerSpecification[] = [
  {
    id: 'real-water', type: 'fill', source: streetSource, 'source-layer': 'water', minzoom: 7,
    paint: { 'fill-color': '#171f23' },
  },
  {
    id: 'real-buildings', type: 'fill', source: streetSource, 'source-layer': 'building', minzoom: 15,
    paint: { 'fill-color': '#343a35', 'fill-outline-color': '#3f4740' },
  },
  {
    id: 'real-streets-case', type: 'line', source: streetSource, 'source-layer': 'transportation', minzoom: 10,
    filter: ['match', ['get', 'class'], ['rail', 'transit', 'ferry', 'aerialway'], false, true],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#171e1d',
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 15, 4, 19, 13],
    },
  },
  {
    id: 'real-streets', type: 'line', source: streetSource, 'source-layer': 'transportation', minzoom: 10,
    filter: ['match', ['get', 'class'], ['rail', 'transit', 'ferry', 'aerialway'], false, true],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['match', ['get', 'class'], ['path', 'service', 'track'], '#6d776e', '#929a8f'],
      'line-width': ['interpolate', ['linear'], ['zoom'],
        10, ['match', ['get', 'class'], ['minor', 'path', 'service', 'track'], 0, 0.8],
        15, 1.4, 18, ['match', ['get', 'class'], ['path', 'service', 'track'], 2, 4.5],
        20, ['match', ['get', 'class'], ['path', 'service', 'track'], 3, 8],
      ],
    },
  },
  {
    id: 'network-transit', type: 'circle', source: streetSource, 'source-layer': 'poi', minzoom: 14,
    filter: ['match', ['get', 'class'], ['bus', 'rail', 'entrance'], true, false],
    paint: { 'circle-color': '#7fcaff', 'circle-radius': 3.5, 'circle-stroke-color': '#1b3d58', 'circle-stroke-width': 1.4 },
  },
  {
    id: 'everyday-places', type: 'circle', source: streetSource, 'source-layer': 'poi', minzoom: 14,
    filter: ['match', ['get', 'subclass'],
      ['cafe', 'restaurant', 'fast_food', 'hairdresser', 'beauty', 'fitness_centre', 'gym', 'nightclub', 'supermarket', 'convenience', 'grocery', 'greengrocer'],
      true, false],
    paint: { 'circle-color': '#f4f3ea', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 3.5, 16, 6],
      'circle-stroke-color': '#474c46', 'circle-stroke-width': 1.4 },
  },
  {
    id: 'everyday-symbols', type: 'symbol', source: streetSource, 'source-layer': 'poi', minzoom: 16,
    layout: {
      'text-field': ['match', ['get', 'subclass'],
        'cafe', 'C', ['restaurant', 'fast_food'], 'R', ['hairdresser', 'beauty'], 'H',
        ['fitness_centre', 'gym'], 'G', 'nightclub', 'N', ['supermarket', 'convenience', 'grocery', 'greengrocer'], 'S', ''],
      'text-font': ['Noto Sans Regular'], 'text-size': 8, 'text-allow-overlap': true,
    },
    paint: { 'text-color': '#283126' },
  },
  {
    id: 'real-street-names', type: 'symbol', source: streetSource, 'source-layer': 'transportation_name', minzoom: 13,
    layout: {
      'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
      'text-font': ['Noto Sans Regular'], 'text-size': 11,
    },
    paint: { 'text-color': '#dce4d9', 'text-halo-color': '#202824', 'text-halo-width': 1.5 },
  },
];

export function addStreetMap(map: Map) {
  map.addSource(streetSource, { type: 'vector', url: `${host}/planet` });
  for (const layer of streetLayers) map.addLayer(layer, 'route-shadow');
}

export function removeStreetMap(map: Map) {
  for (const layer of streetLayers) if (map.getLayer(layer.id)) map.removeLayer(layer.id);
  if (map.getSource(streetSource)) map.removeSource(streetSource);
}
