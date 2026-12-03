import { railEdges, railStations, type RailEdge, type RailMode } from './data/rail-networks.ts';
import { distanceKm } from './simulation.ts';
import type { Coordinates, Leg, Transport, TripPlan } from './mobility.ts';

export const railModes: RailMode[] = ['cityRail', 'subway', 'intercityRail'];
export function isRailMode(mode: Transport | 'flight' | 'ferry'): mode is RailMode {
  return railModes.includes(mode as RailMode);
}
export const railStationList = [...railStations.values()];
const through = new Set(['folk', 'coq']);
const stationTransfers: [string, string][] = [
  ['par-nord', 'par-lyon'], ['par-nord', 'par-mont'], ['par-nord', 'par-est-main'],
  ['par-est-main', 'par-lyon'], ['par-est-main', 'par-mont'], ['par-lyon', 'par-mont'],
  ['lon-waterloo', 'lon-stp'], ['hendaye', 'irun'], ['hendaye-topo', 'hendaye'],
  ['portbou', 'cerbere'], ['bcn', 'bcn-sants'],
];

export function activeRailEdges(year: number, mode?: RailMode) {
  return railEdges.filter(edge => edge.since <= year && (edge.until === undefined || year <= edge.until) && (!mode || mode === edge.mode));
}

export function railStationAt(point: Coordinates) {
  return railStationList.find(station => station.point[0] === point[0] && station.point[1] === point[1]);
}

export function operatingStations(year: number, mode?: RailMode) {
  const open = new Set(activeRailEdges(year, mode).flatMap(edge => [edge.from, edge.to]));
  return railStationList.filter(station => open.has(station.id) && !through.has(station.id));
}

export function nearestRailStation(point: Coordinates, year: number, mode: RailMode = 'intercityRail') {
  return operatingStations(year, mode).map(station => ({ station, km: distanceKm([point, station.point]) }))
    .sort((a, b) => a.km - b.km)[0];
}

type Step = RailEdge | { from: string; to: string; mode: 'transfer'; path: Coordinates[]; minutes?: number };
function reverse<T extends Step>(edge: T): T {
  return { ...edge, from: edge.to, to: edge.from, path: [...edge.path].reverse() };
}

function walk(path: Coordinates[], label: string): Leg {
  return { mode: 'walk', path, seconds: Math.max(1, Math.ceil(distanceKm(path) * 750)), label };
}

function stepSeconds(step: Step) {
  if (step.minutes) return step.minutes * 60;
  const km = distanceKm(step.path);
  return step.mode === 'transfer' ? Math.ceil(km * 750) : Math.ceil(Math.max(80, km * (step.mode === 'subway' ? 100 : 75) + 35));
}

export function railPlan(from: Coordinates, to: Coordinates, mode: RailMode, year: number): TripPlan | null {
  const edges = activeRailEdges(year, mode);
  const stations = operatingStations(year, mode);
  const radius = mode === 'intercityRail' ? 2.5 : 2;
  const near = (point: Coordinates) => {
    const ordered = stations.map(station => ({ ...station, access: distanceKm([station.point, point]) }))
      .filter(station => station.access <= radius).sort((a, b) => a.access - b.access);
    return ordered[0]?.access < .005 ? ordered.slice(0, 1) : ordered.slice(0, 4);
  };
  const boarding = near(from);
  const dropoff = near(to);
  if (!boarding.length || !dropoff.length) return null;
  const all: Step[] = [...edges];
  if (mode === 'intercityRail') {
    for (const [a, b] of stationTransfers) {
      if (!stations.some(station => station.id === a) || !stations.some(station => station.id === b)) continue;
      all.push({ from: a, to: b, mode: 'transfer', path: [railStations.get(a)!.point, railStations.get(b)!.point] });
    }
  } else {
    // Allow a real street transfer between nearby stops on distinct lines.
    const services = new Map(stations.map(station => [station.id,
      new Set(edges.filter(edge => edge.from === station.id || edge.to === station.id).map(edge => edge.line))]));
    for (const [i, a] of stations.entries()) for (const b of stations.slice(i + 1)) {
      if (distanceKm([a.point, b.point]) > .65 || [...services.get(a.id)!].some(name => services.get(b.id)!.has(name))) continue;
      all.push({ from: a.id, to: b.id, mode: 'transfer', path: [a.point, b.point] });
    }
  }
  const graph = new Map<string, Step[]>();
  for (const edge of all.flatMap(edge => [edge, reverse(edge)])) {
    const list = graph.get(edge.from) ?? [];
    list.push(edge);
    graph.set(edge.from, list);
  }
  type Visit = { id: string; steps: Step[]; seconds: number };
  const queue: Visit[] = boarding.map(station => ({ id: station.id, steps: [], seconds: station.access * 750 }));
  const seen = new Set<string>();
  let best: Visit | undefined;
  let total = Infinity;
  while (queue.length) {
    queue.sort((a, b) => b.seconds - a.seconds);
    const visit = queue.pop()!;
    const last = visit.steps.at(-1);
    const service = last && last.mode !== 'transfer' ? last.line : '';
    const key = `${visit.id}:${service}:${visit.steps.some(step => step.mode !== 'transfer')}`;
    if (visit.seconds >= total || seen.has(key)) continue;
    seen.add(key);
    const drop = dropoff.find(station => visit.id === station.id);
    if (drop && visit.steps.some(step => step.mode !== 'transfer') && visit.seconds + drop.access * 750 < total) {
      best = visit;
      total = visit.seconds + drop.access * 750;
    }
    for (const step of graph.get(visit.id) ?? []) {
      if (visit.steps.some(part => part.from === step.to)) continue;
      const wait = step.mode === 'transfer' || step.line === service ? 0 : mode === 'intercityRail' ? 1200 : 300;
      queue.push({ id: step.to, steps: [...visit.steps, step], seconds: visit.seconds + stepSeconds(step) + wait });
    }
  }
  if (!best) return null;

  const start = railStations.get(best.steps[0].from)!;
  const end = railStations.get(best.id)!;
  const legs: Leg[] = [];
  if (distanceKm([from, start.point]) > .001) legs.push(walk([from, start.point], `Walk to ${start.name}`));
  let km = 0;
  let previous: Step | undefined;
  for (const step of best.steps) {
    if (step.mode === 'transfer') {
      if (previous?.mode === mode && previous.level === 'underground') {
        legs.push({ mode: 'walk', seconds: 45, path: [step.path[0]], railLevel: 'underground', label: 'Exit the underground station' });
      }
      legs.push(walk(step.path, `Transfer to ${railStations.get(step.to)!.name}`));
    } else {
      const connected = previous?.mode === mode && previous.line === step.line;
      if (!connected) {
        if (step.level === 'underground') {
          legs.push({ mode: 'walk', seconds: 45, path: [step.path[0]], railLevel: 'underground', label: 'Enter the underground platform' });
        }
        legs.push({ mode: 'wait', seconds: mode === 'intercityRail' ? 1200 : 300, railLevel: step.level,
          path: [step.path[0]], stop: railStations.get(step.from)!.name, label: `Wait for ${step.line}` });
      }
      const last = legs.at(-1);
      const label = `${step.line} · ${step.level === 'underground' ? 'Underground' : step.level === 'elevated' ? 'Elevated' : 'Surface'}`;
      if (connected && last?.mode === mode && last.railLevel === step.level) {
        last.path.push(...step.path.slice(1));
        last.seconds += stepSeconds(step);
        last.stop = railStations.get(step.to)!.name;
      } else {
        legs.push({ mode, seconds: stepSeconds(step), path: [...step.path], railLevel: step.level,
          label, stop: railStations.get(step.to)!.name });
      }
      km += distanceKm(step.path);
    }
    previous = step;
  }
  if (previous?.mode === mode && previous.level === 'underground') {
    legs.push({ mode: 'walk', seconds: 45, path: [end.point], railLevel: 'underground', label: 'Exit the underground station' });
  }
  if (distanceKm([end.point, to]) > .001) legs.push(walk([end.point, to], `Walk from ${end.name}`));
  const fare = mode === 'intercityRail' ? 2200 + Math.round(km * 11) : 325;
  return { legs, fare, seconds: legs.reduce((sum, leg) => sum + leg.seconds, 0) };
}

export function needsRailStreetAccess(plan: TripPlan) {
  return plan.legs.some(leg => leg.mode === 'walk' && !leg.railLevel && !leg.routed);
}


export function connectedRailStations(id: string, year: number, mode: RailMode) {
  const edges = activeRailEdges(year, mode);
  const operating = new Set(edges.flatMap(edge => [edge.from, edge.to]));
  const links = [...edges.map(edge => [edge.from, edge.to]),
    ...(mode === 'intercityRail' ? stationTransfers.filter(([a, b]) => operating.has(a) && operating.has(b)) : [])];
  const reached = new Set([id]);
  for (const point of reached) {
    for (const [a, b] of links) {
      if (a === point) reached.add(b);
      if (b === point) reached.add(a);
    }
  }
  return operatingStations(year, mode).filter(station => station.id !== id && reached.has(station.id))
    .sort((a, b) => a.name.localeCompare(b.name));
}
