import { useMemo, useState } from 'react';
import { connectedRailStations, nearestRailStation, railModes, railStationAt } from './rail-travel.ts';
import type { RailMode } from './data/rail-networks.ts';
import { modeNames, placePosition, type Coordinates, type Destination } from './mobility.ts';
import type { CityId } from './cities.ts';

type Props = {
  city: CityId; location: Destination; year: number; busy: boolean;
  onPlan: (point: Coordinates, mode: 'walk' | 'taxi' | RailMode) => void;
};

export function RailDesk({ city, location, year, busy, onPlan }: Props) {
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState<RailMode>('intercityRail');
  const point = placePosition(city, location);
  const station = railStationAt(point);
  const nearest = useMemo(() => nearestRailStation(point, year, mode), [point, year, mode]);
  const destinations = useMemo(() => station ? connectedRailStations(station.id, year, mode) : [], [station, year, mode]);
  const target = destinations.find(destination => destination.id === selected);
  const atTerminal = destinations.length > 0;
  const nearby = nearest && (mode === 'intercityRail' || nearest.km <= 15);
  return <section className="location-service" aria-label="Rail travel">
    <h3>{atTerminal ? `${station!.name} · ${modeNames[mode]} departures` : 'Rail travel'}</h3>
    <label className="field">Rail service
      <select value={mode} onChange={event => { setMode(event.target.value as RailMode); setSelected(''); }} disabled={busy}>
        {railModes.map(service => <option key={service} value={service}>{modeNames[service]}</option>)}
      </select>
    </label>
    {atTerminal ? <>
      <label className="field">{mode === 'intercityRail' ? 'Intercity destination' : 'Rail destination'}
        <select value={target?.id ?? ''} onChange={event => setSelected(event.target.value)} disabled={busy}>
          <option value="">Choose a station</option>
          {destinations.map(destination => <option value={destination.id} key={destination.id}>{destination.name}</option>)}
        </select>
      </label>
      <button className="secondary" disabled={busy || !target} onClick={() => target && onPlan(target.point, mode)}>Plan train trip</button>
    </> : nearby ? <>
      <button className="secondary" disabled={busy} onClick={() => onPlan(nearest.station.point, nearest.km > 2 ? 'taxi' : 'walk')}>
        Plan trip to {nearest.station.name}
      </button>
      {nearest.km > 2 && <p className="action-note">Nearest {modeNames[mode].toLowerCase()} station · {nearest.km.toFixed(1)} km away</p>}
    </> : <p className="action-note">No station for this service nearby.</p>}
  </section>;
}
