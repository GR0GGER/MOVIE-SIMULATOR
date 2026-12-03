import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Globe2, MapPin, Minus, Plus } from 'lucide-react';
import maplibregl, { type GeoJSONSource, type Map as MapInstance } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import countries from './data/countries.json';
import roads from './data/roads.json';
import corridors from './data/hollywood-corridors.json';
import { distanceKm, routePosition } from './simulation.ts';
import { journeyPlan, journeyPosition, placeAddress, placeDetails, placeName, placePosition, sameDestination, transitMapPoints, type Coordinates, type Destination, type Journey, type PlaceId, type TripPlan } from './mobility.ts';
import { everydayKinds, everydayPlace, type EverydayKind, type EverydayPlace } from './everyday-places.ts';
import { cities, hasBundledTransit, type CityId } from './cities.ts';
import { activeRailEdges, operatingStations } from './rail-travel.ts';
import { addStreetMap, removeStreetMap, streetGlyphs, streetSource } from './street-map.ts';
import 'maplibre-gl/dist/maplibre-gl.css';

function venueFromFeature(feature: { geometry: GeoJSON.Geometry; properties?: Record<string, unknown> }) {
  if (feature.geometry.type !== 'Point') return;
  const [lng, lat] = feature.geometry.coordinates;
  const point = new maplibregl.LngLat(lng, lat).wrap();
  return everydayPlace(feature.properties, [point.lng, point.lat]);
}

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

export type TravelMarker = { coordinates: Coordinates; name: string; kind: 'airport' | 'award' };

function splitAtDateLine(points: Coordinates[]) {
  const segments: Coordinates[][] = [[points[0]]];
  for (let i = 1; i < points.length; i++) {
    const [lon, lat] = points[i - 1];
    const [nextLon, nextLat] = points[i];
    const span = nextLon - lon;
    if (Math.abs(span) > 180) {
      const boundary = span > 0 ? -180 : 180;
      const ratio = (boundary - lon) / (span - 360 * Math.sign(span));
      const crossing = lat + (nextLat - lat) * ratio;
      segments.at(-1)!.push([boundary, crossing]);
      segments.push([[-boundary, crossing]]);
    }
    segments.at(-1)!.push(points[i]);
  }
  return segments;
}

export function WorldMap({ cityId, location, discovered, venues, travelMarkers, travelRegion, railYear, journey, plan, line, waypoint, onSelect, onWaypoint, onDiscover }: {
  cityId: CityId; location: Destination; discovered: PlaceId[]; venues: EverydayPlace[]; travelMarkers: TravelMarker[]; travelRegion?: string; railYear: number; journey: Journey | null;
  plan: TripPlan | null; line: [number, number][] | null; waypoint: Coordinates | null; onSelect: (place: PlaceId) => void; onWaypoint: (position: Coordinates, venue?: EverydayPlace) => void;
  onDiscover: (venues: EverydayPlace[]) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const retryStreetMap = useRef<() => void>(() => {});
  const pins = useRef(new Map<string, { marker: maplibregl.Marker; destination: Destination; zoom: number }>());
  const player = useRef<maplibregl.Marker | null>(null);
  const followJourney = useRef(true);
  const [subwayMap, setSubwayMap] = useState(false);
  const railLayer = useMemo((): FeatureCollection => {
    const edges = activeRailEdges(railYear).filter(edge => subwayMap ? edge.level === 'underground' : edge.level !== 'underground');
    const stationIds = new Set(edges.flatMap(edge => [edge.from, edge.to]));
    return {
      type: 'FeatureCollection', features: [
        ...edges.map(edge => ({ type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: edge.path },
          properties: { kind: edge.mode, level: edge.level, line: edge.line },
        })),
        ...operatingStations(railYear).filter(station => stationIds.has(station.id)).map(station => ({
          type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: station.point },
          properties: { name: station.name, kind: 'railStation' },
        })),
      ],
    };
  }, [railYear, subwayMap]);
  const [hasMap, setHasMap] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [streetState, setStreetState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const city = cities[cityId];
  const { route } = city;
  const initialPosition = useRef(placePosition(cityId, location));
  const activeLevel = journey?.plan?.legs[journey.leg]?.railLevel;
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
            occupied: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
            'rail-network': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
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
            { id: 'occupied-building', type: 'fill', source: 'occupied', minzoom: 15,
              paint: { 'fill-color': '#c6e8aa', 'fill-opacity': 0.6, 'fill-outline-color': '#e0ffce' } },
            { id: 'route-shadow', type: 'line', source: 'route', minzoom: 2,
              layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'none' }, paint: { 'line-color': '#4f6755', 'line-width': 6 } },
            { id: 'rail-track', type: 'line', source: 'rail-network', minzoom: 5,
              filter: ['==', ['geometry-type'], 'LineString'], paint: {
                'line-color': ['match', ['get', 'level'], 'underground', '#c398ef', 'elevated', '#6fcdc4', '#8eafbe'],
                'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.6, 12, 2, 17, 4], 'line-opacity': .8,
              } },
            { id: 'rail-station', type: 'circle', source: 'rail-network', minzoom: 9,
              filter: ['==', ['geometry-type'], 'Point'], paint: {
                'circle-radius': 4.5, 'circle-color': '#162930', 'circle-stroke-color': '#b8dce7', 'circle-stroke-width': 1.5,
              } },
            { id: 'rail-station-label', type: 'symbol', source: 'rail-network', minzoom: 13,
              filter: ['==', ['geometry-type'], 'Point'], layout: {
                'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11,
                'text-offset': [0, 0.9], 'text-anchor': 'top',
              }, paint: { 'text-color': '#ecf0f3', 'text-halo-color': '#171f23', 'text-halo-width': 1.5 } },
            { id: 'route', type: 'line', source: 'route', minzoom: 2,
              layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'none' }, paint: {
                'line-color': ['case', ['==', ['get', 'level'], 'underground'], '#e7b6ff', '#bce6a0'], 'line-width': 3, 'line-dasharray': [2, 1.4],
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
    const fallbackLayers = cityId === 'los-angeles' ? ['corridor-case', 'corridors'] : cityId === 'new-york' ? ['bronx-corridor'] : [];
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
      const layers = ['rail-station', 'transit-stops', 'network-transit', 'everyday-places'].filter(id => instance.getLayer(id));
      const features = layers.length ? instance.queryRenderedFeatures(event.point, { layers }) : [];
      const match = features.find(feature => feature.layer.id === 'rail-station') ?? features[0];
      const coords = match?.geometry.type === 'Point' ? match.geometry.coordinates : null;
      const point = coords ? new maplibregl.LngLat(coords[0], coords[1]).wrap() : event.lngLat.wrap();
      const venue = match && venueFromFeature(match);
      if (Math.abs(point.lat) <= 85) onWaypoint(venue?.coordinates ?? [point.lng, point.lat], venue);
    });
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    const markers: maplibregl.Marker[] = [];
    const sunsetLabel = document.createElement('span');
    sunsetLabel.className = 'street-label';
    sunsetLabel.textContent = city.streetLabel;
    const sunsetMarker = hasBundledTransit(cityId) ? new maplibregl.Marker({ element: sunsetLabel, offset: [0, -13] })
      .setLngLat(routePosition(cityId, 0.5)).addTo(instance) : undefined;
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
      for (const pin of pins.current.values()) pin.marker.getElement().hidden = zoom < pin.zoom;
      sunsetLabel.hidden = zoom < 11.6;
    };
    instance.on('zoom', updateVisibility);
    instance.on('dragstart', () => { followJourney.current = false; });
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
      for (const { marker } of pins.current.values()) marker.remove();
      pins.current.clear();
      sunsetMarker?.remove();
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
    const markers = [
      ...discovered.map(id => ({ destination: id, name: placeName(cityId, id), title: id === 'casting' ? 'Casting office · Auditions' : placeAddress(cityId, id), icon: placeDetails[id].icon, everyday: id === 'grocery', category: '' as string, zoom: 10 })),
      ...venues.map(venue => ({ destination: venue.coordinates, name: venue.name, title: undefined,
        icon: everydayKinds[venue.kind as EverydayKind]?.letter ?? 'S', everyday: true, category: '', zoom: 10 })),
      ...travelMarkers.map(venue => ({ destination: venue.coordinates, name: venue.name, title: undefined,
        icon: venue.kind === 'airport' ? '✈' : '★', everyday: false, category: venue.kind, zoom: venue.kind === 'airport' ? 5 : 10 })),
    ];
    const keys = new Set(markers.map(item => String(item.destination)));
    for (const [key, { marker }] of pins.current) {
      if (!keys.has(key)) { marker.remove(); pins.current.delete(key); }
    }
    for (const { destination, name, title, icon: symbol, everyday, category, zoom } of markers) {
      const key = String(destination);
      if (pins.current.has(key)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = everyday ? 'destination-pin pin-amenity' : 'destination-pin';
      button.classList.toggle('pin-airport', category === 'airport');
      button.classList.toggle('pin-award', category === 'award');
      button.hidden = instance.getZoom() < zoom;
      button.setAttribute('aria-label', `Select ${name} on map`);
      button.title = title ?? name;
      const icon = document.createElement('span');
      icon.className = 'pin-square';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = symbol;
      const caption = document.createElement('span');
      caption.className = 'pin-caption';
      caption.textContent = name;
      button.append(icon, caption);
      button.addEventListener('click', event => {
        event.stopPropagation();
        if (typeof destination === 'string') onSelect(destination);
        else onWaypoint(destination);
      });
      const marker = new maplibregl.Marker({ element: button, anchor: 'center', subpixelPositioning: true })
        .setLngLat(placePosition(cityId, destination)).addTo(instance);
      pins.current.set(key, { marker, destination, zoom });
    }
  }, [cityId, discovered, venues, travelMarkers, hasMap, onSelect, onWaypoint]);

  const lastScan = useRef<Coordinates | undefined>(undefined);
  const underground = useRef(false);
  underground.current = activeLevel === 'underground';
  const scoutingPosition = useRef(position);
  scoutingPosition.current = position;
  const scan = useRef<() => void>(() => {});
  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap || streetState !== 'ready') return;
    const findNearby = () => {
      if (underground.current || !instance.getSource(streetSource)) return;
      const point = scoutingPosition.current;
      lastScan.current = point;
      const nearby = instance.querySourceFeatures(streetSource, { sourceLayer: 'poi' }).flatMap(feature => {
        const venue = venueFromFeature(feature);
        return venue && distanceKm([venue.coordinates, point]) <= 0.06 ? [venue] : [];
      });
      if (nearby.length) onDiscover(nearby);
    };
    scan.current = findNearby;
    instance.on('idle', findNearby);
    findNearby();
    return () => { instance.off('idle', findNearby); scan.current = () => {}; };
  }, [hasMap, onDiscover, streetState]);

  useEffect(() => {
    if (journey?.method === 'flight' || activeLevel === 'underground') return;
    if (!lastScan.current || distanceKm([lastScan.current, position]) >= 0.01) scan.current();
  }, [position, journey?.method, activeLevel]);

  const traveling = !!journey;
  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap) return;
    const updateHighlight = () => {
      for (const { marker, destination } of pins.current.values()) {
        const active = !traveling && sameDestination(destination, location);
        const element = marker.getElement();
        element.classList.toggle('pin-current', active);
        if (active) element.setAttribute('aria-current', 'location');
        else element.removeAttribute('aria-current');
      }
      const buildings = !traveling && instance.getLayer('real-buildings')
        ? instance.queryRenderedFeatures(instance.project(placePosition(cityId, location)), { layers: ['real-buildings'] })
        : [];
      const footprint = buildings[0]?.geometry;
      const source = instance.getSource<GeoJSONSource>('occupied');
      source?.setData(footprint ? { type: 'Feature', properties: {}, geometry: footprint } : { type: 'FeatureCollection', features: [] });
    };
    updateHighlight();
    // Recheck the footprint when the player zooms in or the building tiles arrive.
    instance.on('moveend', updateHighlight);
    instance.on('sourcedata', eventForHighlight);
    function eventForHighlight(event: { sourceId?: string; isSourceLoaded?: boolean }) {
      if (event.sourceId === streetSource && event.isSourceLoaded) updateHighlight();
    }
    return () => { instance.off('moveend', updateHighlight); instance.off('sourcedata', eventForHighlight); };
  }, [cityId, discovered, hasMap, location, streetState, traveling, venues, travelMarkers]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !hasMap) return;
    const features = line && plan ? plan.legs.filter(leg => leg.path.length > 1).map(leg => ({
      type: 'Feature' as const, properties: { level: leg.railLevel ?? 'surface' },
      geometry: { type: 'MultiLineString' as const, coordinates: splitAtDateLine(leg.path) },
    })) : [];
    instance.getSource<GeoJSONSource>('route')?.setData({ type: 'FeatureCollection', features });
    for (const id of ['route-shadow', 'route']) instance.setLayoutProperty(id, 'visibility', features.length ? 'visible' : 'none');
  }, [line, plan, hasMap]);

  useEffect(() => {
    if (hasMap) map.current?.getSource<GeoJSONSource>('rail-network')?.setData(railLayer);
  }, [hasMap, railLayer]);

  useEffect(() => {
    if (activeLevel) setSubwayMap(activeLevel === 'underground');
  }, [activeLevel]);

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
    const instance = map.current;
    if (instance && !journey && travelRegion) {
      const current = instance.getCenter();
      if (distanceKm([[current.lng, current.lat], position]) > 180) instance.jumpTo({ center: position, zoom: 13 });
    }
    marker.getElement().dataset.level = activeLevel ?? 'surface';
    marker.getElement().dataset.mode = journey && journeyPlan(cityId, journey)
      ?.legs[journey.leg].mode || 'stationary';
  }, [cityId, position, journey, travelRegion, activeLevel]);

  useEffect(() => {
    followJourney.current = true;
    if (traveling && map.current) {
      const international = journey?.method === 'flight' || journey?.method === 'intercityRail';
      map.current.jumpTo({ center: scoutingPosition.current, zoom: international ? 5 : Math.max(15, map.current.getZoom()) });
    }
  }, [traveling, journey?.method]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !traveling || !followJourney.current) return;
    const pixel = instance.project(position);
    const { clientWidth, clientHeight } = instance.getContainer();
    if (pixel.x < clientWidth * 0.2 || pixel.x > clientWidth * 0.8
      || pixel.y < clientHeight * 0.2 || pixel.y > clientHeight * 0.8) instance.jumpTo({ center: position });
  }, [position, traveling]);

  const recenter = () => { followJourney.current = true; map.current?.flyTo({ center: position, zoom: 15 }); };

  return <section className="map-frame" aria-label="World map">
    <div className="map-canvas" ref={container} data-ready={hasMap} />
    {mapError && <p className="map-error" role="status">WebGL is unavailable. You can continue your trip from the audition panel.</p>}
    <div className="map-location"><MapPin size={14} /> <span>{journey?.method === 'flight' ? 'IN FLIGHT' : travelRegion ?? <>{city.name.toUpperCase()} <b> / </b> {city.region.toUpperCase()}</>}</span></div>
    <div className="map-controls">
      <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}><Plus size={19} /></button>
      <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}><Minus size={19} /></button>
      <button type="button" aria-label="Show entire world" onClick={() => { followJourney.current = false; map.current?.flyTo({ center: [0, 20], zoom: 1.25 }); }}><Globe2 size={17} /></button>
      <button type="button" aria-label="Center on player" onClick={recenter}><Crosshair size={18} /></button>
    </div>
    {!mapError && <div className="street-status" data-streets={streetState}>
      <span role="status">{streetState === 'ready' ? 'Street map · Zoom in for alleys'
        : streetState === 'loading' ? 'Loading street map…' : 'Offline overview · Limited street detail'}</span>
      {streetState === 'unavailable' && <button type="button" onClick={() => retryStreetMap.current()}>Retry</button>}
    </div>}
    <details className="map-key">
      <summary>Map key</summary>
      <dl>{Object.values(everydayKinds).map(({ letter, label }) => <div key={letter}><dt>{letter}</dt><dd>{label}</dd></div>)}
        <div><dt>✈</dt><dd>Airport</dd></div><div><dt>A</dt><dd>Casting office</dd></div><div><dt>★</dt><dd>Confirmed award venue</dd></div>
        <div><dt className="map-legend-key transit" aria-label="Blue dot" /><dd>Transit stop</dd></div>
      </dl>
    </details>
    <div className="rail-map-controls" aria-label="Rail map layers">
      <button type="button" aria-pressed={!subwayMap} onClick={() => setSubwayMap(false)}>Surface rail</button>
      <button type="button" aria-pressed={subwayMap} onClick={() => setSubwayMap(true)}>Underground rail</button>
    </div>
    <div className="attribution">
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      {cityId === 'los-angeles'
        ? <> · <a href="https://github.com/LACMTA/gtfs-bus" target="_blank" rel="noreferrer">LA Metro</a></>
        : cityId === 'new-york' ? <> · <a href="https://www.mta.info/developers" target="_blank" rel="noreferrer">MTA</a></> : null}
      {streetState !== 'unavailable' && <>
        {' · '}<a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>
        {' · '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      </>}
    </div>
  </section>;
}
