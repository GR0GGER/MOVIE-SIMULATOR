import { useEffect, useRef, useState } from 'react';
import { Crosshair, Globe2, MapPin, Minus, Plus } from 'lucide-react';
import maplibregl, { type Map as MapInstance } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import countries from './data/countries.json';
import roads from './data/roads.json';
import corridors from './data/hollywood-corridors.json';
import { places, route, routePosition, type Save } from './simulation.ts';
import 'maplibre-gl/dist/maplibre-gl.css';

const overview: [number, number] = [-118.31, 34.098];
const labels: [string, [number, number], boolean?][] = [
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

export function WorldMap({ stage, progress, onSelect }: {
  stage: Save['stage']; progress: number; onSelect: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const player = useRef<maplibregl.Marker | null>(null);
  const [hasMap, setHasMap] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    let instance: MapInstance;
    try {
      instance = new maplibregl.Map({
        container: container.current,
        center: overview, zoom: 12.4, minZoom: 1, maxZoom: 17,
        dragRotate: false, pitchWithRotate: false,
        style: {
          version: 8,
          sources: {
            countries: { type: 'geojson', data: countries as FeatureCollection, maxzoom: 8 },
            corridors: { type: 'geojson', data: corridors as FeatureCollection },
            roads: { type: 'geojson', data: roads as FeatureCollection },
            route: { type: 'geojson', data: {
              type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route },
            } },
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
            { id: 'route-shadow', type: 'line', source: 'route', minzoom: 10,
              layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#4f6755', 'line-width': 6 } },
            { id: 'route', type: 'line', source: 'route', minzoom: 10,
              layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: {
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
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    const markers: maplibregl.Marker[] = [];
    const sunsetLabel = document.createElement('span');
    sunsetLabel.className = 'street-label';
    sunsetLabel.textContent = 'Sunset Blvd';
    const sunsetMarker = new maplibregl.Marker({ element: sunsetLabel, offset: [0, -13] })
      .setLngLat(route[Math.floor(route.length / 2)]).addTo(instance);
    for (const [name, coordinates, major] of labels) {
      const label = document.createElement('span');
      label.className = major ? 'map-label major' : 'map-label';
      label.textContent = name;
      label.setAttribute('aria-hidden', 'true');
      markers.push(new maplibregl.Marker({ element: label }).setLngLat(coordinates).addTo(instance));
    }
    const destination = document.createElement('button');
    destination.type = 'button';
    destination.className = 'destination-pin';
    destination.setAttribute('aria-label', 'Select Silverline Casting on map');
    destination.innerHTML = '<span class="pin-square" aria-hidden="true">✦</span><span class="pin-caption">Silverline Casting</span>';
    destination.addEventListener('click', onSelect);
    const destinationMarker = new maplibregl.Marker({ element: destination, anchor: 'bottom' })
      .setLngLat([...places.casting.coordinates]).addTo(instance);
    const dot = document.createElement('div');
    dot.className = 'player-pin';
    dot.setAttribute('role', 'img');
    dot.setAttribute('aria-label', 'Player location');
    player.current = new maplibregl.Marker({ element: dot }).setLngLat([...places.home.coordinates]).addTo(instance);
    const updateVisibility = () => {
      const zoom = instance.getZoom();
      markers.forEach((marker, index) => {
        marker.getElement().hidden = zoom < (labels[index][2] ? 9 : 11.6);
      });
      destination.hidden = zoom < 10;
      sunsetLabel.hidden = zoom < 11.6;
    };
    instance.on('zoom', updateVisibility);
    instance.once('load', () => setHasMap(true));
    updateVisibility();
    return () => {
      destination.removeEventListener('click', onSelect);
      destinationMarker.remove();
      sunsetMarker.remove();
      markers.forEach(marker => marker.remove());
      player.current?.remove();
      player.current = null;
      instance.remove();
      map.current = null;
    };
  }, [onSelect]);

  useEffect(() => {
    const location = stage === 'home' ? 0 : stage === 'travel' ? progress : 1;
    player.current?.setLngLat(routePosition(location));
  }, [stage, progress]);

  const recenter = () => map.current?.flyTo({
    center: routePosition(stage === 'home' ? 0 : stage === 'travel' ? progress : 1), zoom: 13,
  });

  return <section className="map-frame" aria-label="World map">
    <div className="map-canvas" ref={container} data-ready={hasMap} />
    {mapError && <p className="map-error" role="status">WebGL is unavailable. You can continue your trip from the audition panel.</p>}
    <div className="map-location"><MapPin size={14} /> <span>LOS ANGELES <b> / </b> CALIFORNIA</span></div>
    <div className="map-controls">
      <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}><Plus size={19} /></button>
      <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}><Minus size={19} /></button>
      <button type="button" aria-label="Show entire world" onClick={() => map.current?.flyTo({ center: [0, 20], zoom: 1.25 })}><Globe2 size={17} /></button>
      <button type="button" aria-label="Center on player" onClick={recenter}><Crosshair size={18} /></button>
    </div>
    <div className="attribution">
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      <span> · </span>
      <a href="https://github.com/LACMTA/gtfs-bus" target="_blank" rel="noreferrer">LA Metro</a>
    </div>
  </section>;
}
