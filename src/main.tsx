import { canSkipTask, simulateTime, skipTask, totalSeconds } from './time-skip.ts';
import { EthanDialogue } from './EthanDialogue.tsx';
import { venueHours, venueKind } from './venue-hours.ts';
import { canUseService, gymPrice, joinGym, venueServices, type VenueService } from './venue-services.ts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, CalendarDays, Clapperboard, Clock3, MapPin, Wallet } from 'lucide-react';
import { appointmentCondition } from './career-access.ts';
import { AgentPortrait } from './AgentPortrait.tsx';
import { actingBookCap, bookStudyGain, buyLibraryPass, canReadBorrowedBook, checkOutActingBook,
  isAtLibrary, libraryPassPrice, makeResumeValue, resumeValue } from './acting-development.ts';
import { dayJobAt, dayJobRole, leaveDayJob, recordEmployer, shiftBlock, shiftPay, takeDayJob } from './day-jobs.ts';
import { RailDesk } from './RailDesk.tsx';
import { isRailMode, needsRailStreetAccess, railStationAt } from './rail-travel.ts';
import { AirportDesk } from './AirportDesk.tsx';
import { airportAt, airportName, homeAirport, lagoonPier, lidoPier, nearestAirport, openAirports, startFlight, startLagoonTransfer } from './air-travel.ts';
import { awardTravelDetails, recommendedGroundStop, travelPlaceName } from './award-journey.ts';
import { airports, type AirportId } from './data/award-travel.ts';
import { AwardsView } from './AwardsView.tsx';
import { FilmSearch } from './FilmSearch.tsx';
import { CalendarView } from './CalendarView.tsx';
import { movieReviewStatus } from './movie-production.ts';
import { MoviesView } from './MoviesView.tsx';
import { ManagerDialogue } from './ManagerDialogue.tsx';
import { gameDate, monthlyRent, payOverdueRent } from './game-calendar.ts';
import { ResumeRating } from './ResumeRating.tsx';
import { RepresentationPanel } from './RepresentationPanel.tsx';
import { agencyById, canSignAgency, hasStaff } from './representation.ts';
import { CharacterOverview } from './CharacterOverview.tsx';
import { knownPlaceAt, type EverydayPlace } from './everyday-places.ts';
import { WorldMap } from './WorldMap.tsx';
import { cities, type CityId } from './cities.ts';
import { channels, companies, devices, type Role } from './career-data.ts';
import {
  activities, applicationBlock, applicationCost, applicationPlace, availableRoles, buyGroceries, canBrowse, canBuyMeal, castingDates, checkIn,
  confirm, createCareer, dated, day, decline, departureBlock, discover, getInvitation, groceryAt, parseCareer, recordGrocery,
  responseFor, roleById, requiredResumeValue, startActivity, startJourney, tick, travelPlanFor, mealStockCost,
  type Career, type Speed,
} from './career.ts';
import { clock, money, distanceKm } from './simulation.ts';
import { journeyLine, journeyPlan, legName, modeNames, needsStreetRoute, placeAddress, placeName, placePosition, sameDestination, travelPanelLabel, tripPlan, type Coordinates, type Destination, type PlaceId, type Transport, type TripPlan } from './mobility.ts';
import { routingProvider, streetEstimate } from './street-routing.ts';
import { version } from '../package.json';
import './style.css';

const citySearchText = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const saveKey = 'hollywood-playtest-v1';
const transportNames = { bus: modeNames.bus, taxi: modeNames.taxi, cityRail: modeNames.cityRail, subway: modeNames.subway, intercityRail: modeNames.intercityRail, walk: modeNames.walk };
const duration = (seconds: number) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
const outcomes = {
  hungry: 'You were too hungry to finish the audition.',
  exhausted: 'You were too exhausted to give a professional audition.',
  credit: 'You booked the role and earned a credit. It’s now in your Portfolio.',
  unsuccessful: 'Casting moved on to another actor.',
  consideration: 'Casting is reviewing your audition. Check Movies for your status.',
  callback: 'Casting kept your details for a callback.',
  missed: 'You missed your appointment. Casting moved on.',
  unprepared: 'Casting ended the appointment because your materials were incomplete.',
  declined: 'You declined the appointment.',
};
const responses = {
  pending: 'Awaiting a reply', invited: 'Invitation received', rejected: 'Application declined',
  'no-response': 'No response', portfolio: 'Casting requested a stronger portfolio',
};

function loadCareer(): Career | null {
  try {
    const stored = localStorage.getItem(saveKey);
    return stored ? parseCareer(JSON.parse(stored)) : null;
  } catch { return null; }
}

function Game() {
  const [career, setCareer] = useState(loadCareer);
  const [choosing, setChoosing] = useState(!career);
  const [managerOpen, setManagerOpen] = useState(false);
  const [groceryAmount, setGroceryAmount] = useState('10');
  const [menu, setMenu] = useState<'character' | 'phone'>('character');
  const [tab, setTab] = useState<'overview' | 'portfolio' | 'calendar' | 'movies' | 'awards'>('overview');
  const [browserAt, setBrowserAt] = useState<PlaceId | null>(null);
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('');
  const [flightTarget, setFlightTarget] = useState<AirportId | ''>('');
  const airportDesk = useRef<HTMLDivElement>(null);
  const [cityQuery, setCityQuery] = useState('');
  const [transport, setTransport] = useState<Transport>('bus');
  const [estimate, setEstimate] = useState<{ key: string; plan?: TripPlan; status: 'loading' | 'ready' | 'failed' }>();
  const estimateRequest = useRef(0);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [paused, setPaused] = useState(false);
  const journey = career?.journey;
  const activity = career?.activity;
  const speed = career?.speed ?? 1;
  const [replayEthan, setReplayEthan] = useState(false);
  const ethan = career?.representation.find(record => record.agency === 'local');
  const ethanDue = !!career && !!ethan && career.minute >= ethan.reply;
  const ethanOpen = !choosing && !managerOpen && !!career?.phoneOwned && ethanDue &&
    (replayEthan || !ethan.replyHeard && ethan.meeting === 'pending');
  const [skipTarget, setSkipTarget] = useState<number | null>(null);
  const playing = !!career && !choosing && !paused && !ethanOpen && skipTarget === null;
  const [message, setMessage] = useState('');
  const upload = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const planner = useRef<HTMLElement>(null);
  const chooseMenu = useCallback((next: 'character' | 'phone') => {
    setMenu(next);
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start' }));
  }, []);
  const [calendarFocus, setCalendarFocus] = useState<number>();
  const openCalendar = (minute?: number) => { setCalendarFocus(minute); setTab('calendar'); chooseMenu('character'); };

  useEffect(() => {
    if (!career) return;
    try { localStorage.setItem(saveKey, JSON.stringify(career)); }
    catch { setMessage('Autosave is unavailable. Use Export save to keep your progress.'); }
  }, [career]);

  useEffect(() => {
    if (!playing) return;
    const step = 100 / speed;
    let due = performance.now() + step;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      setCareer(current => current?.speed === speed ? tick(current) : current);
      due += step;
      if (due < performance.now() - 300) due = performance.now() + step;
      timer = setTimeout(run, Math.max(0, due - performance.now()));
    };
    timer = setTimeout(run, step);
    return () => clearTimeout(timer);
  }, [playing, speed]);

  useEffect(() => {
    if (skipTarget === null || !career || choosing) return;
    const timer = setTimeout(() => {
      const result = simulateTime(career, skipTarget);
      setCareer(result.career);
      if (result.stopped) {
        setSkipTarget(null);
        if (totalSeconds(result.career) >= skipTarget) setMessage('Reached the selected date.');
        else if (career.journey) setMessage('Fast-forward stopped at the travel leg change or incoming call.');
      }
    }, 16);
    return () => clearTimeout(timer);
  }, [career, choosing, skipTarget]);

  function skipToDate(minute: number) {
    setPaused(true);
    setMessage('');
    setSkipTarget(minute * 60);
  }

  function update(action: (current: Career) => Career) {
    setCareer(current => current && !current.journey && !current.activity && skipTarget === null ? action(current) : current);
  }
  const selectPlace = useCallback((place: PlaceId) => {
    setDestination(place);
    requestAnimationFrame(() => planner.current?.scrollIntoView({ block: 'nearest' }));
  }, []);
  const discoverVenues = useCallback((venues: EverydayPlace[]) => {
    setCareer(current => venues.reduce((next, venue) => {
      if (!next) return next;
      if (venue.kind === 'grocery') return recordGrocery(next, venue.coordinates, venue.name);
      return recordEmployer(next, venue);
    }, current));
  }, []);
  const selectWaypoint = useCallback((point: Coordinates, venue?: EverydayPlace) => {
    setDestination(point);
    if (venue) discoverVenues([venue]);
    requestAnimationFrame(() => planner.current?.scrollIntoView({ block: 'nearest' }));
  }, [discoverVenues]);
  function planRailStop(point: Coordinates, mode: Transport) {
    setTransport(mode);
    selectWaypoint(point);
  }
  function planGround(point: Coordinates) {
    setTransport('taxi');
    selectWaypoint(point);
  }
  function showFlight(id: AirportId) {
    setFlightTarget(id);
    requestAnimationFrame(() => airportDesk.current?.scrollIntoView({ block: 'center' }));
  }
  function departByAir(id: AirportId) {
    update(c => startFlight(c, id));
    setDestination(null);
    setPaused(false);
  }
  function takeFerry() {
    update(startLagoonTransfer);
    setDestination(null);
    setPaused(false);
  }

  function planReturnHome(c: Career) {
    const home = homeAirport(c);
    const nearest = nearestAirport(c);
    if (nearest === home) {
      setTransport('taxi');
      selectPlace('home');
    } else if (airportAt(c.location)) {
      showFlight(home);
    } else {
      const stop = recommendedGroundStop(c, nearest);
      if (sameDestination(c.location, stop)) takeFerry();
      else planGround(stop);
    }
  }

  function closeEthan() {
    setReplayEthan(false);
    setCareer(c => c && ({ ...c, representation: c.representation.map(record =>
      record.agency === 'local' && record.reply === ethan?.reply ? { ...record, replyHeard: true } : record) }));
  }
  function planVisit(place: PlaceId) {
    setCareer(current => current ? discover(current, place) : current);
    selectPlace(place);
  }
  function doWork(id: Parameters<typeof startActivity>[1], site?: PlaceId | null, role?: string) {
    if (site && career?.location !== site) planVisit(site);
    else update(current => startActivity(current, id, { role }));
  }
  function begin(city: CityId) {
    setCityQuery(''); setFlightTarget(''); setReplayEthan(false); setManagerOpen(false); setSkipTarget(null);
    setCareer(createCareer(city, 2000)); setChoosing(false); setDestination(null); setBrowserAt(null); setPaused(false); setMenu('character'); setTab('overview'); setCompany(''); setQuery(''); setMessage('');
  }
  function exportSave() {
    if (!career) return;
    const blob = URL.createObjectURL(new Blob([JSON.stringify(career, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = blob; anchor.download = 'hollywood-save.json'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(blob), 1000);
    setMessage('Save exported.');
  }
  async function importSave(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1048576) throw new Error('Save file is too large.');
      setCareer(parseCareer(JSON.parse(await file.text()))); setReplayEthan(false); setManagerOpen(false); setSkipTarget(null); setChoosing(false); setDestination(null); setBrowserAt(null); setMenu('character'); setTab('overview'); setMessage('Save loaded.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load save.'); }
  }

  const city = career && cities[career.city];
  const appointment = career?.appointment;
  const target = journey?.destination ?? destination;
  const routeCity = career?.city;
  const routeFrom = career?.location;
  const railYear = career ? gameDate(career.year, career.minute).getUTCFullYear() : 2000;
  const routePlans = useMemo(() => {
    const plans = new Map<Transport, TripPlan | null>();
    if (routeCity && routeFrom && target) for (const mode of [...Object.keys(transportNames), 'train'] as Transport[]) {
      plans.set(mode, tripPlan(routeCity, routeFrom, target, mode, railYear));
    }
    return plans;
  }, [routeCity, routeFrom, target, railYear]);
  const selectedTransport = routePlans.get(transport) ? transport : 'walk';
  const activeTransport = journey?.method === 'flight' || journey?.method === 'ferry' ? selectedTransport : journey?.method ?? selectedTransport;
  const transit = activeTransport === 'bus' || activeTransport === 'train' || isRailMode(activeTransport);
  const offlinePlan = routePlans.get(activeTransport) ?? null;
  const requiresRoute = !!career && !!target && (isRailMode(activeTransport)
    ? !!offlinePlan && needsRailStreetAccess(offlinePlan)
    : transit || needsStreetRoute(career.city, career.location, target));
  const estimateKey = JSON.stringify([routeCity, routeFrom, target, activeTransport, railYear]);
  const currentEstimate = estimate?.key === estimateKey ? estimate : undefined;
  const rawPlan = currentEstimate?.plan ?? offlinePlan;
  const hasDriver = !!career && hasStaff(career, 'chauffeur');
  const preparedPlan = useMemo(() => career && rawPlan && hasDriver ? travelPlanFor(career, rawPlan, activeTransport) : rawPlan,
    [rawPlan, hasDriver, activeTransport]);
  const plan = journey && career ? journeyPlan(career.city, journey) : preparedPlan;
  const transitDirections = career && target && transit
    ? `https://www.google.com/maps/dir/?${new URLSearchParams({
      api: '1', travelmode: 'transit',
      origin: [...placePosition(career.city, career.location)].reverse().join(','),
      destination: [...placePosition(career.city, target)].reverse().join(','),
    })}` : null;
  const airport = career && airportAt(career.location);
  const ferryPier = career && (sameDestination(career.location, lagoonPier) || sameDestination(career.location, lidoPier));
  const mapTravelDay = career && Math.floor(career.minute / day);
  const travelMarkers = useMemo(() => career ? [
    ...openAirports(career).map(id => ({
      coordinates: airports[id].terminal, name: `${airports[id].code} · ${airportName(career, id)}`, kind: 'airport' as const,
    })),
    ...career.awardEntries.flatMap(entry => {
      const travel = entry.accepted && awardTravelDetails(career, entry);
      return travel ? [{ coordinates: travel.venue.coordinates, name: travel.venue.name, kind: 'award' as const }] : [];
    }),
    { coordinates: lagoonPier, name: 'Marco Polo Airport ferry pier', kind: 'award' as const },
    { coordinates: lidoPier, name: 'Lido ferry terminal', kind: 'award' as const },
  ] : [], [career?.city, career?.year, mapTravelDay, career?.awardEntries]);
  const activeLeg = journey && plan?.legs[journey.leg];
  const travelLabel = journey && plan ? travelPanelLabel(plan, journey.leg) : undefined;
  const conditionBlock = career ? appointmentCondition(career) : '';
  const showLine = !requiresRoute || !!journey || !!currentEstimate?.plan;
  const line = useMemo(() => plan && showLine ? journeyLine(plan) : null, [plan, showLine]);

  const getEstimate = useCallback(async () => {
    if (!offlinePlan) return;
    const request = ++estimateRequest.current;
    setEstimate({ key: estimateKey, status: 'loading' });
    try {
      const updated = await streetEstimate(offlinePlan);
      if (request === estimateRequest.current) setEstimate({ key: estimateKey, status: 'ready', plan: updated });
    } catch {
      if (request === estimateRequest.current) setEstimate({ key: estimateKey, status: 'failed' });
    }
  }, [offlinePlan, estimateKey]);
  useEffect(() => {
    if (!offlinePlan || journey || !navigator.onLine || currentEstimate || isRailMode(activeTransport) && !requiresRoute) return;
    const timer = setTimeout(() => void getEstimate(), 200);
    return () => clearTimeout(timer);
  }, [offlinePlan, journey, currentEstimate, getEstimate, activeTransport, requiresRoute]);
  const busy = !!journey || !!activity || skipTarget !== null;
  const opening = career ? venueHours(career) : null;
  const closed = opening?.open === false;
  const kind = career && venueKind(career);
  const grocery = career && groceryAt(career);
  const localJob = career && dayJobAt(career);
  const venues = useMemo((): EverydayPlace[] => [
    ...(career?.mappedEmployers ?? []),
    ...(career?.mappedGroceries ?? []).map(store => ({ ...store, kind: 'grocery' as const })),
  ], [career?.mappedEmployers, career?.mappedGroceries]);
  const railName = (destination: Destination) => Array.isArray(destination) ? railStationAt(destination)?.name : undefined;
  const targetVenue = target && knownPlaceAt(venues, target);
  const localVenue = career && knownPlaceAt(venues, career.location);
  const signedAgent = career?.agentAgreement ? agencyById(career.agentAgreement) : undefined;
  const currentRoles = career ? availableRoles(career) : [];
  const agentLeads = career ? career.agentLeadIds
    .map(id => currentRoles.find(role => role.id === id))
    .filter((role): role is Role => !!role) : [];
  const browserAvailable = !!career && canBrowse(career);
  const showingBrowser = browserAvailable && career?.location === browserAt;
  useEffect(() => {
    if (!browserAvailable) setBrowserAt(null);
  }, [browserAvailable]);
  const matchingRoles = currentRoles.filter(role => {
    const organization = companies.find(item => item.id === role.company);
    return role.access !== 'agent' && (!company || company === role.company)
      && `${role.production} ${role.role} ${organization?.name}`.toLowerCase().includes(query.trim().toLowerCase());
  });

  function listing(c: Career, role: Role) {
    const blocked = applicationBlock(c, role);
    const cost = applicationCost(c, role);
    const site = applicationPlace(c, role);
    const needsTrip = !!site && c.location !== site;
    const knownSite = !!site && c.discovered.includes(site);
    return <article className="listing" key={role.id}>
      <strong>{role.production}</strong><small>{role.role} · {role.openCall ? 'Open casting' : role.access === 'agent' ? 'Agent exclusive' : role.access === 'invite' ? 'Direct offer' : 'Application'}</small>
      {role.historical && <small><a target="_blank" rel="noreferrer" href={`https://www.imdb.com/title/${role.historical.imdb}/releaseinfo/`}>IMDb release</a> {role.historical.release}<br />Estimated casting · {castingDates(role, c.year)}</small>}
      {requiredResumeValue(role) > 0 && <small>Playtest · Résumé minimum {requiredResumeValue(role)} / 100</small>}
      {blocked && <small>{blocked}</small>}
      <button className="secondary full" disabled={busy || needsTrip && !knownSite || !!blocked && !needsTrip}
        onClick={() => needsTrip && site ? selectPlace(site) : doWork('apply', site, role.id)}>
        {needsTrip ? knownSite ? `Plan trip to ${placeName(c.city, site!)}` : 'Look up the venue in the location Browser' : role.openCall ? 'Get open call details' : channels[role.channel]}{cost ? ` · ${money(cost)}` : ''}
      </button>
    </article>;
  }

  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Clapperboard size={23} strokeWidth={1.7} /></div><div><strong>HOLLYWOOD</strong><small>FROM EXTRA TO ICON</small></div></div>
      {career && !choosing && <nav className="top-menu" aria-label="Player menu">
        <button aria-pressed={menu === 'character'} onClick={() => chooseMenu('character')}>Character</button>
        {career.phoneOwned && <button aria-pressed={menu === 'phone'} onClick={() => chooseMenu('phone')}>Phone</button>}
      </nav>}
      {career && !choosing && <div className="top-status">
        <span><CalendarDays size={16} /> {dated(career.year, career.minute)}</span>
        <span><Clock3 size={16} /> <b data-testid="game-clock">{clock(career.minute % day)}</b></span>
        <span><Wallet size={16} /> <b>{money(career.cash)}</b></span>
      </div>}
      {career && !choosing && <div className="clock-controls" aria-label="Time controls">
        <button disabled={skipTarget !== null} aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        {([1, 2, 3, 10] as Speed[]).map(rate => <button key={rate} disabled={skipTarget !== null} aria-pressed={speed === rate} onClick={() =>
          setCareer(current => current && ({ ...current, speed: rate }))}>{rate}×</button>)}
      </div>}
      {career && !choosing && skipTarget === null && canSkipTask(career) &&
        <button className="secondary" onClick={() => setCareer(c => c && skipTask(c))}>Fast-forward task to 30 min left</button>}
      {skipTarget !== null && <button className="secondary" onClick={() => setSkipTarget(null)}>Stop fast-forward</button>}
      <div className="version">PLAYTEST <b>v{version}</b></div>
    </header>
    <main>
      {choosing ? <section className="city-picker" aria-labelledby="city-title">
        <h1 id="city-title">Choose your starting city.</h1>
        <p>You’ll start in a shared apartment with limited savings and an entry-level mobile phone.</p>
        <p>January 1, 2000 · Your first month of rent is prepaid.</p>
        <label className="field city-search">Search starting cities
          <input type="search" value={cityQuery} onChange={event => setCityQuery(event.target.value)} placeholder="City, region or neighborhood" />
        </label>
        <div className="city-options">{(Object.keys(cities) as CityId[]).filter(id => {
          const city = cities[id];
          return citySearchText(`${city.name} ${city.region} ${city.neighborhood}`).includes(citySearchText(cityQuery.trim()));
        }).map(id => <button className="city-option" key={id} onClick={() => begin(id)}>
          <span className="location-icon"><MapPin size={19} /></span>
          <span><strong>{cities[id].name}</strong><small>{cities[id].region}</small><small>{cities[id].neighborhood} · {cities[id].housing}</small></span><ArrowRight size={17} />
        </button>)}</div>
        {career && <><p className="action-note">Starting a new career replaces the current autosave.</p><button className="text-button" onClick={() => setChoosing(false)}>Return to career</button></>}
      </section> : career && city && <>
        <div className="page-heading"><div><h1>Career map</h1><p>Click the map to plan a trip.</p></div>
          <div className="location-status"><div className="location-icon"><MapPin size={17} /></div><div>
            <small>{journey ? 'IN TRANSIT' : 'YOUR LOCATION'}</small>
            <strong>{journey ? travelPlaceName(career, journey.destination) ?? railName(journey.destination) ?? targetVenue?.name ?? placeName(career.city, journey.destination) : career.location === 'home' ? city.neighborhood : travelPlaceName(career, career.location) ?? railName(career.location) ?? localVenue?.name ?? grocery ?? localJob?.name ?? placeName(career.city, career.location)}</strong>
          </div></div>
        </div>
        <div className="workspace">
          <WorldMap key={career.city} cityId={career.city} location={career.location}
            discovered={career.discovered} venues={venues} travelMarkers={travelMarkers} travelRegion={travelPlaceName(career, career.location) ?? railName(career.location)} railYear={railYear} onDiscover={discoverVenues} journey={journey ?? null} plan={showLine ? plan : null} line={line}
            waypoint={Array.isArray(target) ? target : null} onSelect={selectPlace} onWaypoint={selectWaypoint} />
          {target && <section className="assignment trip-planner assignment-body" ref={planner} aria-label="Trip planner">
                <strong>{travelPlaceName(career, target) ?? railName(target) ?? targetVenue?.name ?? placeName(career.city, target)}</strong>
                <small>{placeAddress(career.city, target) ?? 'Game location'}</small>
                {activeLeg && journey && plan ? <>
                  <p role="status">{legName(activeLeg)} · {duration(activeLeg.seconds - journey.elapsed)} left</p>
                  <progress aria-label="Travel leg progress" value={journey.elapsed} max={activeLeg.seconds} />
                </> : plan ? <>
                  <label className="field">Transportation <select value={selectedTransport} onChange={event => setTransport(event.target.value as Transport)}>
                    {Object.entries(transportNames).map(([id, name]) => <option key={id} value={id} disabled={!routePlans.get(id as Transport)}>{name}</option>)}
                  </select></label>
                  {(!requiresRoute || currentEstimate?.plan) && <small>{duration(plan.seconds)} · {money(plan.fare)}</small>}
                  <small>{currentEstimate?.status === 'ready'
                    ? <><a href={routingProvider} target="_blank" rel="noreferrer">FOSSGIS / OpenStreetMap</a> street estimate{transit && ' for walking legs'}</>
                    : transit
                      ? requiresRoute ? 'Street routing required for station access on foot' : 'Station-to-station rail itinerary · Simulated timings'
                      : requiresRoute ? 'Online street routing is required for waypoints.' : 'Offline street estimate'}</small>
                  {transitDirections && <small><a href={transitDirections} target="_blank" rel="noreferrer">Compare current transit directions</a></small>}
                  {currentEstimate?.status !== 'ready' && (!isRailMode(activeTransport) || requiresRoute) &&
                    <button className="text-button" disabled={busy || currentEstimate?.status === 'loading'} onClick={() => void getEstimate()}>
                      {currentEstimate?.status === 'loading' ? 'Checking street route…' : 'Get online street estimate'}</button>}
                  {currentEstimate?.status === 'failed' && <small role="status">Street estimate unavailable.{!requiresRoute && ' You can use the offline route.'}</small>}
                  <button className="primary full" disabled={busy || currentEstimate?.status === 'loading' || requiresRoute && !currentEstimate?.plan || career.cash < plan.fare}
                    onClick={() => { update(c => startJourney(c, target, selectedTransport, rawPlan ?? undefined)); setPaused(false); }}>Start trip</button>
                </> : <small>You are here.</small>}
                {plan && showLine && <ol className="trip-legs">{plan.legs.map((leg, index) =>
                  <li key={index} aria-current={journey?.leg === index ? 'step' : undefined}>{legName(leg)}{leg.stop && ` · ${leg.stop}`} · {duration(leg.seconds)}</li>)}</ol>}
                {!journey && <button className="text-button" onClick={() => setDestination(null)}>Close trip planner</button>}
              </section>}
          {!journey && <section className="assignment location-panel" aria-label="Current location">
            <div className="assignment-top"><MapPin size={16} /><span>CURRENT LOCATION</span></div>
            <div className="assignment-body">
              <h2>{travelPlaceName(career, career.location) ?? railName(career.location) ?? localVenue?.name ?? grocery ?? localJob?.name ?? placeName(career.city, career.location)}</h2>
              {placeAddress(career.city, career.location) && <p className="action-note">{placeAddress(career.city, career.location)}</p>}
              {opening && <p className="action-note">{opening.description}</p>}
              {activity && <p className="action-note" role="status">{activities[activity.id].label} · {duration(activity.remaining)} left</p>}
              {airport && <div ref={airportDesk}><AirportDesk career={career} from={airport} to={flightTarget}
                select={setFlightTarget} depart={departByAir} /></div>}
              <RailDesk city={career.city} location={career.location} year={railYear} busy={busy} onPlan={planRailStop} />
              {ferryPier && <button className="secondary" disabled={busy || career.cash < 2900} onClick={takeFerry}>Board the lagoon ferry · $29</button>}
              <div className="location-options">
                {typeof career.location !== 'string' && <button className="secondary" disabled={busy} onClick={() => planReturnHome(career)}>Plan trip home</button>}
                {career.location === 'home' && <>

                  <button className="secondary" disabled={busy} onClick={() => doWork('rest')}>Sleep until rested</button>
                  <button className="secondary" disabled={busy || career.foodStock < mealStockCost} onClick={() => doWork('eat')}>
                    Eat a meal · {money(mealStockCost)} from food stock</button>
                  {career.computer && !career.internet && <button className="secondary" disabled={busy || career.cash < 1800} onClick={() => doWork('internet')}>Set up dial-up access · $18</button>}
                  {career.rentArrears > 0 && <button className="secondary" disabled={busy || career.cash < career.rentArrears}
                    onClick={() => update(payOverdueRent)}>Pay overdue rent · {money(career.rentArrears)}</button>}
                </>}

                {(Object.keys(venueServices) as VenueService[]).filter(id =>
                  venueServices[id].kind === kind || id === 'cafeDrink' && kind === 'copy').map(id => {
                  const service = venueServices[id];
                  return <button className="secondary" key={id} disabled={busy || !canUseService(career, id)}
                    onClick={() => doWork(id)}>{service.action}{service.price > 0 && ` · ${money(service.price)}`}</button>;
                })}
                {kind === 'gym' && !career.gymMembership && <button className="secondary" disabled={closed || busy || career.cash < gymPrice}
                  onClick={() => update(joinGym)}>Join this gym · {money(gymPrice)}/month</button>}
                {canBuyMeal(career) && <button className="secondary" disabled={closed || busy || career.cash < activities.buyMeal.price}
                  onClick={() => doWork('buyMeal')}>Buy and eat a meal · {money(activities.buyMeal.price)}</button>}
                {grocery && <form className="grocery-form" onSubmit={event => {
                  event.preventDefault();
                  update(c => buyGroceries(c, Math.round(Number(groceryAmount) * 100)));
                }}>
                  <label className="field">Grocery budget in dollars
                    <input type="number" min="0.01" step="0.01" max={career.cash / 100} value={groceryAmount}
                      onChange={event => setGroceryAmount(event.target.value)} />
                  </label>
                  <button className="primary" disabled={closed || busy || Number(groceryAmount) <= 0 || Math.round(Number(groceryAmount) * 100) > career.cash}>Buy groceries</button>
                </form>}
                {career.location === 'photographer' && <button className="secondary" disabled={closed || busy || career.portfolio.headshot || career.cash < 5000} onClick={() => doWork('headshot')}>
                  {career.portfolio.headshot ? 'Headshots ready' : 'Take headshots · $50'}</button>}
                {career.location === 'school' && <><button className="secondary" disabled={closed || busy || career.character.acting >= 100 || career.cash < 3000} onClick={() => doWork('training')}>
                  {career.portfolio.training ? 'Attend an advanced acting class · $30' : 'Attend an acting class · $30'}</button>
                  <button className="secondary" disabled={closed || busy || career.portfolio.reel || !career.portfolio.training} onClick={() => doWork('showreel')}>Record a scene for your showreel</button>
                  <button className="secondary" disabled={closed || busy || career.cash < 3500 || career.character.fitness >= 100}
                    onClick={() => doWork('fitnessTraining')}>Hire a personal trainer · $35</button>
                </>}
                {career.location === 'shop' && <>
                  <button className="secondary" disabled={closed || busy || career.computer || career.cash < devices.computer.cost} onClick={() => doWork('computer')}>
                    {career.computer ? 'Home computer owned' : `Buy a used computer · ${money(devices.computer.cost)}`}</button>
                  {career.year >= 2000 && <button className="secondary" disabled={closed || busy || career.mobile || career.cash < devices.mobile.cost} onClick={() => doWork('mobile')}>
                    {career.mobile ? 'WAP handset owned' : `Buy a WAP handset · ${money(devices.mobile.cost)}`}</button>}
                </>}
                {career.location === 'casting' && (appointment?.arrived ? <>
                  <button className="primary" disabled={busy || !!conditionBlock} onClick={() => update(c => startActivity(c, 'audition', { bold: false }))}>Give a grounded read</button>
                  <button className="secondary" disabled={busy || !!conditionBlock} onClick={() => update(c => startActivity(c, 'audition', { bold: true }))}>Try a bolder take</button>
                </> : <button className="secondary" disabled={busy || !!departureBlock(career)} onClick={() => update(checkIn)}>Check in</button>)}
              </div>
              {kind === 'gym' && career.gymMembership && <section className="location-service" aria-label="Gym membership">
                <p className="action-note">{career.gymMembership.name} · Next payment {money(gymPrice)} on {dated(career.year, career.gymMembership.due)}</p>
                <button className="secondary" disabled={busy} onClick={() => update(c => ({ ...c, gymMembership: null }))}>Cancel gym membership</button>
              </section>}
              {(localJob || career.dayJob) && <section className="location-service" aria-label="Day job">
                <h3>{career.dayJob ? `${dayJobRole(career.dayJob)} · ${career.dayJob.name}` : dayJobRole(localJob!)}</h3>
                <p className="action-note">Monday–Friday · 09:00–17:00 · {money(shiftPay(career))} per completed shift this month</p>
                <div className="location-options">
                  {career.dayJob ? <>
                    {sameDestination(career.location, career.dayJob.location)
                      ? <button className="primary" disabled={busy || !!shiftBlock(career)}
                          onClick={() => { doWork('dayShift'); setPaused(false); }}>Clock in for today’s shift</button>
                      : <button className="secondary" disabled={busy} onClick={() => {
                          const workplace = career.dayJob!.location;
                          if (typeof workplace === 'string') selectPlace(workplace);
                          else { selectWaypoint(workplace); requestAnimationFrame(() => planner.current?.scrollIntoView({ block: 'nearest' })); }
                        }}>Plan trip to work</button>}
                    <button className="secondary" disabled={busy} onClick={() => update(leaveDayJob)}>Leave job</button>
                  </> : <button className="primary" disabled={busy} onClick={() => update(takeDayJob)}>Take day job</button>}
                </div>
                {career.dayJob && appointment && appointment.when >= career.minute
                  && Math.floor(appointment.when / day) === Math.floor(career.minute / day)
                  && !shiftBlock(career) && !activity && <p className="action-note">Working this shift will make you miss today’s audition.</p>}
                {career.dayJob && !activity && <p className="action-note">{shiftBlock(career) || 'Clock in now to work until 17:00.'}</p>}
              </section>}
              {career.location === 'representation' && <button className="secondary" disabled={busy || !!conditionBlock || career.legalBrief || career.cash < 6000}
                onClick={() => doWork('legalReview')}>{career.legalBrief ? 'Contract terms reviewed' : 'Consult an entertainment lawyer · $60'}</button>}
              {career.location === 'representation' && career.representation.filter(record =>
                record.decision === 'invited' && record.meeting === 'pending' && career.minute >= record.reply
                && !!agencyById(record.agency) && canSignAgency(career, agencyById(record.agency)!)).map(record =>
                <button className="secondary" key={record.agency} disabled={busy || !!conditionBlock} onClick={() => doWork('agencyMeeting', 'representation', record.agency)}>
                  Meet {agencyById(record.agency)?.name}</button>)}
              {career.location === 'home' && <p className="action-note">Food stock {money(career.foodStock)} · Rent {money(monthlyRent(career.city))} per month</p>}
              {grocery && <p className="action-note">Food stock {money(career.foodStock)} · Each meal at home uses {money(mealStockCost)} of stock.</p>}
              {conditionBlock && (career.location === 'casting' || career.location === 'representation') &&
                <p className="fatigue-alert">{conditionBlock}</p>}
              {career.location === 'representation' && career.manager && <button className="secondary" onClick={() => setManagerOpen(true)}>Talk to your manager</button>}
              {isAtLibrary(career) && <section className="location-service" aria-label="Acting books">
                <h3>Acting books</h3>
                <p className="action-note">Each two-hour study session adds {bookStudyGain} Acting, up to {actingBookCap}.</p>
                <div className="location-options">
                  <button className="secondary" disabled={closed || busy || career.character.acting >= actingBookCap}
                    onClick={() => doWork('readActing')}>Read at the library · Free</button>
                  {!career.libraryPass ? <button className="secondary" disabled={closed || busy || career.cash < libraryPassPrice}
                    onClick={() => update(buyLibraryPass)}>Buy a library pass · {money(libraryPassPrice)}</button>
                    : <button className="secondary" disabled={closed || busy || canReadBorrowedBook(career)}
                      onClick={() => update(checkOutActingBook)}>Check out an acting book · 14 days</button>}
                </div>
              </section>}
              {canReadBorrowedBook(career) && !isAtLibrary(career) && <section className="location-service">
                <h3>Borrowed acting book</h3>
                <p className="action-note">Due {dated(career.year, career.bookDue!)}</p>
                <button className="secondary" disabled={busy || career.character.acting >= actingBookCap}
                  onClick={() => doWork('readActing')}>Read borrowed acting book</button>
              </section>}
              {career.location === 'copy' && <section className="location-service" aria-label="Résumé desk">
                <h3>Résumé desk</h3>
                <p className="action-note">Playtest · {career.portfolio.resume ? `Current ${resumeValue(career)} / 100 · ` : ''}If written now ${makeResumeValue(career)} / 100</p>
                {career.portfolio.resume && <ResumeRating value={resumeValue(career)} />}
                <button className="secondary" disabled={closed || busy}
                  onClick={() => doWork('resume')}>{career.portfolio.resume ? 'Update résumé' : 'Write a résumé'}</button>
              </section>}
              {career.location === 'post' && (() => {
                const roles = availableRoles(career).filter(role => applicationPlace(career, role) === 'post');
                return roles.length ? roles.map(role => listing(career, role)) : <p className="action-note">No applications to submit here yet.</p>;
              })()}
              {browserAvailable && typeof career.location === 'string' && <>
                <nav aria-label="Location tabs" className="career-nav location-tabs">
                  <button aria-pressed={!showingBrowser} onClick={() => setBrowserAt(null)}>Location</button>
                  <button aria-pressed={showingBrowser} onClick={() => setBrowserAt(typeof career.location === 'string' ? career.location : null)}>Browser</button>
                </nav>
                {showingBrowser && <section aria-label="Location browser">
                  <h3>Industry browser</h3>
                  <div className="location-options">
                    <button className="secondary" disabled={busy} onClick={() => doWork('research')}>Research casting listings</button>
                    <button className="secondary" disabled={busy || career.agenciesResearched} onClick={() => doWork('agencyResearch')}>
                      {career.agenciesResearched ? 'Agencies researched' : 'Research talent agencies and managers'}</button>
                  </div>
                  <FilmSearch career={career} listing={role => listing(career, role)} />
                  <h3>Local directory</h3>
                  <div className="directory-actions">
                    {(['photographer', 'school', 'shop', 'post', 'copy', 'grocery', 'representation'] as const).map(place =>
                      <button key={place} className="secondary" disabled={busy} onClick={() => planVisit(place)}>
                        {placeName(career.city, place)}</button>)}
                  </div>
                  <RepresentationPanel career={career} busy={busy} onUpdate={update} onVisitOffice={() => planVisit('representation')} />

                  {career.researched && <>
                    <label className="field">Search casting listings <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Production, role or company" /></label>
                    <label className="field">Company directory <select value={company} onChange={event => setCompany(event.target.value)}>
                      <option value="">All companies</option>{companies.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
                    </select></label>
                    {companies.filter(item => item.id === company).map(item => <article className="listing" key={item.id}>
                      <strong>{item.name}</strong><small>{item.office} · {item.department}</small>
                      <small>Contact · {item.contact}</small><small>{item.projects}</small><small>Simulated slate · {item.upcoming}</small>
                    </article>)}
                    {matchingRoles.length ? matchingRoles.map(role => listing(career, role)) : <p className="action-note">No matching listings are open today.</p>}
                  </>}
                </section>}
              </>}
            </div>
          </section>}
          <section className="assignment career-panel" ref={panel} tabIndex={-1} aria-label={menu === 'phone' ? 'Phone' : 'Character'}>
            {menu === 'character' && <nav className="career-nav" aria-label="Character sub-tabs">
              {(['overview', 'portfolio', 'calendar', 'movies', 'awards'] as const).map(tool =>
                <button key={tool} aria-pressed={tab === tool} onClick={() => setTab(tool)}>{tool[0].toUpperCase()}{tool.slice(1)}</button>)}
            </nav>}
            <div className="assignment-body">
              {activity && journey && <p className="action-note" role="status">{activities[activity.id].label} · {duration(activity.remaining)} left</p>}
              {menu === 'character' && tab === 'overview' && <CharacterOverview career={career} />}
              {menu === 'phone' && career.phoneOwned && <>
                <h2>{career.mobile ? devices.mobile.title : devices.basic.title}</h2>
                {career.manager && <button className="secondary" onClick={() => setManagerOpen(true)}>Call your manager</button>}
                <p className="action-note">Calls and SMS.{career.mobile && ' WAP access to the casting bulletin.'}</p>
                {ethan && <article className="listing"><strong>Ethan Miller</strong>
                  {ethanDue ? <button className="secondary" onClick={() => setReplayEthan(true)}>Replay Ethan’s callback</button>
                    : <small>Portfolio under review · Callback {dated(career.year, ethan.reply)} at {clock(ethan.reply % 1440)}</small>}
                </article>}
                <div className="phone-actions">
                  <button className="secondary" disabled={busy || career.cash < 10 || career.smsAt !== null} onClick={() => doWork('sms')}>Text casting information · $0.10</button>
                </div>
                {career.smsAt !== null && <article className="listing"><strong>Casting information · SMS</strong>
                  <small>{career.minute >= career.smsAt + 5 ? 'Open casting notices are available at your local library. Call the directory for office numbers.' : 'Message sent · Awaiting reply'}</small></article>}
                <button className="secondary full" disabled={busy} onClick={() => doWork('phone')}>Call the casting directory</button>
                {career.mobile && <button className="secondary full" disabled={busy} onClick={() => doWork('wap')}>Open casting bulletin</button>}
                {career.phoneBook && <div className="listing-list">{availableRoles(career).filter(role => role.source === 'Industry directory').map(role => listing(career, role))}</div>}
                {career.mobile && career.researched && <div className="listing-list">{availableRoles(career)
                  .filter(role => role.source === 'Casting bulletin' && role.channel !== 'email' && role.channel !== 'online')
                  .map(role => listing(career, role))}</div>}
                <h3>Messages and application replies</h3>
                {career.applications.length ? career.applications.map(app => <article className="listing" key={app.role}>
                  <strong>{roleById(app.role)?.production}</strong><small>{(() => {
                    const cast = career.movieCast.find(item => item.role === app.role);
                    const role = roleById(app.role);
                    return cast && role ? movieReviewStatus(career, role, cast) : responses[responseFor(career, app)];
                  })()}</small>
                  {getInvitation(career, app) && <button className="text-button" onClick={() => openCalendar()}>View invitation <ArrowRight size={14} /></button>}
                </article>) : <p className="action-note">No messages yet.</p>}
              </>}
              {menu === 'character' && tab === 'awards' && <AwardsView career={career} update={update} openCalendar={openCalendar} planGround={planGround} planFlight={showFlight} takeFerry={takeFerry} planHome={() => planReturnHome(career)} />}
              {menu === 'character' && tab === 'movies' && <MoviesView career={career} update={update} openCalendar={openCalendar} planVisit={planVisit} />}
              {menu === 'character' && tab === 'portfolio' && <>
                <h2>Portfolio</h2>
                <dl className="portfolio-record">
                  {([
                    ['Résumé', career.portfolio.resume], ['Professional headshots', career.portfolio.headshot],
                    ['Acting training', career.portfolio.training], ['Showreel', career.portfolio.reel],
                  ] as const).map(([label, earned]) => <div key={label}><dt>{label}</dt><dd>{earned ? 'Completed' : 'Pending'}</dd></div>)}
                  {career.portfolio.resume && <div><dt>Résumé rating</dt><dd><ResumeRating value={resumeValue(career)} /></dd></div>}
                  {career.portfolio.resume && <div><dt>Résumé value · Playtest</dt><dd>{resumeValue(career)} / 100</dd></div>}
                  <div><dt>Screen and stage credits</dt><dd>{career.portfolio.credits}</dd></div>
                </dl>
                {career.creditsEarned.length > 0 && <ul className="credit-list">{career.creditsEarned.map((credit, index) =>
                  <li key={index}>{roleById(credit.role)?.production} · {dated(career.year, credit.minute)}</li>)}</ul>}
              </>}
              {menu === 'character' && tab === 'calendar' && <>
                <CalendarView key={calendarFocus ?? "today"} career={career} focus={calendarFocus} skipping={skipTarget !== null} onSkipToDate={skipToDate} />
                <h3>Appointments and invitations</h3>
                {!appointment && <p className="action-note">No scheduled appointments.</p>}
                {career.agent && <section aria-label="Agent leads">
                  <div className="agent-identity">{signedAgent && <AgentPortrait agency={signedAgent} />}
                    <div><h3>Agent leads</h3><span>{signedAgent?.name ?? 'Your agent'}</span></div></div>
                  <p className="action-note">Your agent matches the IMDb-linked film catalog against your profile and casting windows. Auditions use simulated casting briefs.{' '}
                    <a href="https://www.imdb.com/search/title/" target="_blank" rel="noreferrer">Browse IMDb titles</a></p>
                  <button className="secondary" disabled={busy} onClick={() => doWork('agentScout')}>Ask agent to scout roles</button>
                  {career.activity?.id === 'agentScout' && <p className="action-note" role="status">Scouting · {duration(career.activity.remaining)} left</p>}
                  {career.agentScoutedAt !== null && <p className="action-note">
                    Last searched {dated(career.year, career.agentScoutedAt)}{agentLeads.length === 0 && ' · No matching open roles'}
                  </p>}
                  {agentLeads.map(role => listing(career, role))}
                </section>}
                {career.outcome && <p className="arrived" role="status">{outcomes[career.outcome]}</p>}
                {appointment && <article className="listing">
                  <strong>{roleById(appointment.role)?.production}</strong>
                  <small>{dated(career.year, appointment.when)} · {clock(appointment.when % day)} · {city.casting}</small>
                  <small>{city.venue} · Via {city.corridor} · {distanceKm(city.route).toFixed(1)} km</small>
                  {career.location === 'casting' ? <p className="action-note">See the casting office options below the map.</p>
                    : <button className="primary full" disabled={busy} onClick={() => selectPlace('casting')}>Plan trip to appointment</button>}
                </article>}
                {career.applications.map(app => {
                  const invitation = getInvitation(career, app);
                  const role = roleById(app.role);
                  if (!invitation || !role || appointment?.role === app.role) return null;
                  return <article className="listing" key={app.role}>
                    <strong>{role.production}</strong><small>{role.role} · {city.casting}</small>
                    <small>{dated(career.year, invitation.when)} · {clock(invitation.when % day)} · {city.venue}</small>
                    <small>Prepare a short read. Bring photo ID{role.requirements ? ` and ${role.requirements.toLowerCase()}` : ''}. Allow 15 minutes.</small>
                    <small>Contact: local casting desk · Confirm by {clock(invitation.deadline % day)} that day</small>
                    <button className="primary full" disabled={busy || !!appointment} onClick={() => update(c => confirm(c, invitation))}>{role.openCall ? 'Add open call to calendar' : 'Confirm invitation'}</button>
                    {!role.openCall && <button className="secondary full" disabled={busy || !!appointment} onClick={() => update(c => confirm(c, { ...invitation, moved: true }))}>Accept next-day slot</button>}
                    <button className="text-button" onClick={() => update(c => ({ ...decline(c, app.role), outcome: 'declined' }))}>Decline</button>
                  </article>;
                })}
              </>}
            </div>

          </section>
        </div>
      </>}
      <footer><div className="legend">{career && !choosing && <><span><i className="dot" /> You</span><span><i className="map-legend-key transit" /> Transit</span>
        <span><i className="map-legend-key everyday" /> Everyday places</span>{line && <span><i className="line" /> Planned route</span>}</>}</div>
        <div className="save-tools"><span className="notice" role="status">{message}</span>
          <input type="file" accept=".json,application/json" hidden ref={upload} onChange={event => {
            void importSave(event.target.files?.[0]); event.target.value = '';
          }} />
          {career && !choosing && <button className="text-button" disabled={busy} onClick={() => setChoosing(true)}>New career</button>}
          {career && <button className="text-button" onClick={exportSave}><ArrowDownToLine size={15} /> Export save</button>}
          <button className="text-button" disabled={busy} onClick={() => upload.current?.click()}><ArrowUpFromLine size={15} /> Import save</button>
        </div>
      </footer>
    </main>
    {!choosing && travelLabel && <aside className="travel-panel" aria-label="Travel mode">
      <div className="travel-panel-artwork" aria-hidden="true" />
      <p role="status">{travelLabel}</p>
    </aside>}
    {ethanOpen && ethan && <EthanDialogue key={ethan.reply} application={ethan} onClose={closeEthan}
      onVisit={() => { closeEthan(); planVisit('representation'); }} />}
    {career?.manager && managerOpen && <ManagerDialogue career={career} onUpdate={update} onClose={() => setManagerOpen(false)} />}
  </div>;
}

createRoot(document.getElementById('root')!).render(<Game />);
