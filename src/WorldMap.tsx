import { useEffect, useRef, useState } from 'react';
import { Crosshair, Globe2, MapPin, Minus, Plus } from 'lucide-react';
import maplibregl, { type GeoJSONSource, type Map as MapInstance } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import countries from './data/countries.json';
import roads from './data/roads.json';
import corridors from './data/hollywood-corridors.json';
import { routePosition } from './simulation.ts';
import { journeyPlan, journeyPosition, placeAddress, placeDetails, placeName, placePosition, transitMapPoints, type Coordinates, type Destination, type Journey, type PlaceId, type TripPlan } from './mobility.ts';
import type { DayJobKind } from './day-jobs.ts';
import { cities, type CityId } from './cities.ts';
import { addStreetMap, removeStreetMap, streetGlyphs, streetSource } from './street-map.ts';
import 'maplibre-gl/dist/maplibre-gl.css';

const employerKinds = new Map<string, DayJobKind>([
  ['cafe', 'cafe'], ['restaurant', 'restaurant'], ['fast_food', 'restaurant'],
  ['supermarket', 'grocery'], ['convenience', 'grocery'], ['grocery', 'grocery'], ['greengrocer', 'grocery'],
  ['fitness_centre', 'gym'], ['gym', 'gym'], ['hairdresser', 'salon'], ['beauty', 'salon'],
]);
const venueNames = { cafe: 'Café', restaurant: 'Restaurant', grocery: 'Grocery store', gym: 'Gym', salon: 'Salon', shop: 'Shop' };

const laLabels: [string, [number, number], boolean?][] = [
  ['LOS ANGELES', [-118.276, 34.074], true],
  ['HOLLYWOOD', [-118.329, 34.108]],
  ['EAST HOLLYWOOD', [-118.287, 34.111]],
  ['WEST HOLLYWOOD', [-118.373, 34.089]],
  ['SILVER LAKE', [-118.263, 34.093]],
  ['LOS FELIZ', [-118.292, 34.122]],
  ['HANCOCK PARK', [-118.336, 34.075]],
  ['KOREATOWN', [-118.305, 34.064]],
  ['GRIFFITH PARK', [-118.297, 34.144]],
  ['BEVERLY HILLS', [-118.404, 34.074]],
  ['GLENDALE', [-118.246, 34.144]],
];

export function WorldMap({ cityId, location, discovered, journey, plan, line, waypoint, onSelect, onWaypoint }: {
  cityId: CityId; location: Destination; discovered: PlaceId[]; journey: Journey | null;
  plan: TripPlan | null; line: [number, number][] | null; waypoint: Coordinates | null; onSelect: (place: PlaceId) => void; onWaypoint: (position: Coordinates, venue?: { name: string; kind: DayJobKind }) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const retryStreetMap = useRef<() => void>(() => {});
  const pins = useRef(new Map<PlaceId, maplibregl.Marker>());
  const player = useRef<maplibregl.Marker | null>(null);
  const [hasMap, setHasMap] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [streetState, setStreetState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const city = cities[cityId];
  const { route } = city;
  const initialPosition = useRef(placePosition(cityId, location));
  const position = journey ? journeyPosition(cityId, journey) : placePosition(cityId, location);

  useEffect(() => {
    if (!container.current) return;
    let instance: MapInstance;
    try {
      instance = new maplibregl.Map({
        container: container.current,
        center: initialPosition.current, zoom: 12.4, minZoom: 1, maxZoom: 20,
        dragRotate: false, pitchWithRotate: false, cooperativeGestures: false,
        style: {
          version: 8, glyphs: streetGlyphs,
          sources: {
            countries: { type: 'geojson', data: countries as FeatureCollection, maxzoom: 8 },
            corridors: { type: 'geojson', data: corridors as FeatureCollection },
            transit: { type: 'geojson', data: {
              type: 'FeatureCollection', features: transitMapPoints(cityId).map(([name, coordinates]) => ({
                type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates },
              })),
            } },
            roads: { type: 'geojson', data: roads as FeatureCollection },
            'transit-corridor': { type: 'geojson', data: {
              type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route },
            } },
            route: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
          },
          layers: [
            { id: 'water', type: 'background', paint: { 'background-color': '#171f23' } },
            { id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': '#252b2b' } },
            { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': '#43504d', 'line-width': 1 } },
            { id: 'road-case', type: 'line', source: 'roads', minzoom: 8, paint: { 'line-color': '#171c1d', 'line-width': 6 } },
            { id: 'roads', type: 'line', source: 'roads', minzoom: 8, paint: { 'line-color': '#414848', 'line-width': 3 } },
            { id: 'corridor-case', type: 'line', source: 'corridors', minzoom: 10,
              layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: {
                'line-color': '#171e1d', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 13, 7, 17, 18],
              } },
            { id: 'corridors', type: 'line', source: 'corridors', minzoom: 10,
              layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: {
                'line-color': '#596561', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 13, 4, 17, 14],
              } },
            { id: 'bronx-corridor', type: 'line', source: 'transit-corridor', minzoom: 10,
              paint: { 'line-color': '#596561', 'line-width': 6 },
              layout: { visibility: cityId === 'new-york' ? 'visible' : 'none' } },
            { id: 'transit-stops', type: 'circle', source: 'transit', minzoom: 12,
              paint: { 'circle-radius': 4, 'circle-color': '#7fcaff', 'circle-stroke-color': '#1b3d58', 'circle-stroke-width': 1.5 } },
            { id: 'route-shadow', type: 'line', source: 'route', minzoom: 10,
              layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'none' }, paint: { 'line-color': '#4f6755', 'line-width': 6 } },
            { id: 'route', type: 'line', source: 'route', minzoom: 10,
              layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'none' }, paint: {
                'line-color': '#bce6a0', 'line-width': 3, 'line-dasharray': [2, 1.4],
              } },
          ],
        },
      });
    } catch {
      setMapError(true);
      return;
    }

    map.current = instance;
    let retryTimer: ReturnType<typeof setTimeout>;
    let streetReady = false;
    const fallbackLayers = cityId === 'los-angeles' ? ['corridor-case', 'corridors'] : ['bronx-corridor'];
    const setFallback = (visible: boolean) => {
      for (const id of fallbackLayers) instance.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    };
    const tryStreetMap = () => {
      clearTimeout(retryTimer);
      if (instance.getSource(streetSource)) removeStreetMap(instance);
      streetReady = false;
      setFallback(true);
      setStreetState('loading');
      addStreetMap(instance);
      retryTimer = setTimeout(() => setStreetState('unavailable'), 10000);
    };
    instance.on('sourcedata', event => {
      if (event.sourceId !== streetSource || event.tile?.state !== 'loaded') return;
      if (streetReady) return;
      streetReady = true;
      clearTimeout(retryTimer);
      setStreetState('ready');
      setFallback(false);
    });
    instance.on('error', event => {
      if ('sourceId' in event && event.sourceId === streetSource && !streetReady) setStreetState('unavailable');
    });
    instance.on('click', event => {
      const layers = ['transit-stops', 'network-transit', 'everyday-places'].filter(id => instance.getLayer(id));
      const match = layers.length ? instance.queryRenderedFeatures(event.point, { layers })[0] : undefined;
      const coords = match?.geometry.type === 'Point' ? match.geometry.coordinates : null;
      const point = coords ? new maplibregl.LngLat(coords[0], coords[1]).wrap() : event.lngLat.wrap();
      const kind = employerKinds.get(match?.properties?.subclass);
      const venue = coords && kind ? { kind, name: String(match?.properties?.name ?? venueNames[kind]) } : undefined;
      if (Math.abs(point.lat) <= 85) onWaypoint([point.lng, point.lat], venue);
    });
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    const markers: maplibregl.Marker[] = [];
    const sunsetLabel = document.createElement('span');
    sunsetLabel.className = 'street-label';
    sunsetLabel.textContent = city.streetLabel;
    const sunsetMarker = new maplibregl.Marker({ element: sunsetLabel, offset: [0, -13] })
      .setLngLat(routePosition(cityId, 0.5)).addTo(instance);
    const labels = cityId === 'los-angeles' ? laLabels : [];
    for (const [name, coordinates, major] of labels) {
      const label = document.createElement('span');
      label.className = major ? 'map-label major' : 'map-label';
      label.textContent = name;
      label.setAttribute('aria-hidden', 'true');
      markers.push(new maplibregl.Marker({ element: label }).setLngLat(coordinates).addTo(instance));
    }
    const dot = document.createElement('div');
    dot.className = 'player-pin';
    dot.setAttribute('role', 'img');
    dot.setAttribute('aria-label', 'Player location');
    player.current = new maplibregl.Marker({ element: dot }).setLngLat(routePosition(cityId, 0)).addTo(instance);
    const updateVisibility = () => {
      const zoom = instance.getZoom();
      markers.forEach((marker, index) => {
        marker.getElement().hidden = zoom < (labels[index][2] ? 9 : 11.6);
      });
      for (const marker of pins.current.values()) marker.getElement().hidden = zoom < 10;
      sunsetLabel.hidden = zoom < 11.6;
    };
    instance.on('zoom', updateVisibility);
    retryStreetMap.current = tryStreetMap;
    instance.once('load', () => {
      setHasMap(true);
      if (navigator.onLine) tryStreetMap();
      else setStreetState('unavailable');
    });
    updateVisibility();
    return () => {
      clearTimeout(retryTimer);
      retryStreetMap.current = () => {};
      for (const marker of pins.current.values()) marker.remove();
      pins.current.clear();
      sunsetMarker.remove();
      markers.forEach(marker => marker.remove());
      player.current?.remove();
      player.current = null;
      instance.remove();
      map.current = null;
    };
  }, [cityId, city, route, onWaypoint]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap) return;
    for (const id of discovered) {
      if (pins.current.has(id)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = id === 'grocery' ? 'destination-pin pin-amenity' : 'destination-pin';
      button.hidden = instance.getZoom() < 10;
      const name = placeName(cityId, id);
      button.setAttribute('aria-label', `Select ${name} on map`);
      button.title = placeAddress(cityId, id) ?? name;
      const icon = document.createElement('span');
      icon.className = 'pin-square';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = placeDetails[id].icon;
      const caption = document.createElement('span');
      caption.className = 'pin-caption';
      caption.textContent = name;
      button.append(icon, caption);
      button.addEventListener('click', event => { event.stopPropagation(); onSelect(id); });
      pins.current.set(id, new maplibregl.Marker({ element: button, anchor: 'center', subpixelPositioning: true })
        .setLngLat(placePosition(cityId, id)).addTo(instance));
    }
  }, [cityId, discovered, hasMap, onSelect]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap) return;
    instance.getSource<GeoJSONSource>('route')?.setData(line && line.length > 1
      ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } }
      : { type: 'FeatureCollection', features: [] });
    for (const id of ['route-shadow', 'route']) instance.setLayoutProperty(id, 'visibility', line ? 'visible' : 'none');
  }, [line, hasMap]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap || !plan) return;
    const stops = plan?.legs.filter(leg => leg.mode === 'wait' || leg.phase === 'egress') ?? [];
    const markers = stops.map(leg => {
      const pin = document.createElement('span');
      pin.className = 'transfer-pin';
      pin.title = leg.stop ?? (leg.mode === 'wait' ? 'Boarding point' : 'Drop-off point');
      pin.textContent = leg.mode === 'wait' ? '↑' : '↓';
      return new maplibregl.Marker({ element: pin }).setLngLat(leg.marker ?? leg.path[0]).addTo(instance);
    });
    return () => { markers.forEach(marker => marker.remove()); };
  }, [cityId, plan, hasMap]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap || !waypoint) return;
    const element = document.createElement('span');
    element.className = 'waypoint-pin';
    element.textContent = '＋';
    element.title = 'Selected waypoint';
    const marker = new maplibregl.Marker({ element }).setLngLat(waypoint).addTo(instance);
    return () => { marker.remove(); };
  }, [waypoint, hasMap]);

  useEffect(() => {
    const marker = player.current;
    if (!marker) return;
    marker.setLngLat(position);
    marker.getElement().dataset.mode = journey && journeyPlan(cityId, journey)
      ?.legs[journey.leg].mode || 'stationary';
  }, [cityId, position, journey]);

  const recenter = () => map.current?.flyTo({ center: position, zoom: 15 });

  return <section className="map-frame" aria-label="World map">
    <div className="map-canvas" ref={container} data-ready={hasMap} />
    {mapError && <p className="map-error" role="status">WebGL is unavailable. You can continue your trip from the audition panel.</p>}
    <div className="map-location"><MapPin size={14} /> <span>{city.name.toUpperCase()} <b> / </b> {city.region.toUpperCase()}</span></div>
    <div className="map-controls">
      <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}><Plus size={19} /></button>
      <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}><Minus size={19} /></button>
      <button type="button" aria-label="Show entire world" onClick={() => map.current?.flyTo({ center: [0, 20], zoom: 1.25 })}><Globe2 size={17} /></button>
      <button type="button" aria-label="Center on player" onClick={recenter}><Crosshair size={18} /></button>
    </div>
    {!mapError && <div className="street-status" data-streets={streetState}>
      <span role="status">{streetState === 'ready' ? 'Street map · Zoom in for alleys'
        : streetState === 'loading' ? 'Loading street map…' : 'Offline overview · Limited street detail'}</span>
      {streetState === 'unavailable' && <button type="button" onClick={() => retryStreetMap.current()}>Retry</button>}
    </div>}
    <div className="attribution">
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      <span> · </span>
      {cityId === 'los-angeles'
        ? <a href="https://github.com/LACMTA/gtfs-bus" target="_blank" rel="noreferrer">LA Metro</a>
        : <a href="https://www.mta.info/developers" target="_blank" rel="noreferrer">MTA</a>}
      {streetState !== 'unavailable' && <>
        {' · '}<a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>
        {' · '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      </>}
    </div>
  </section>;
}
