import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, CalendarDays, Clapperboard, Clock3, MapPin, Wallet } from 'lucide-react';
import { RepresentationPanel } from './RepresentationPanel.tsx';
import { agencyById, hasStaff } from './representation.ts';
import { CharacterOverview } from './CharacterOverview.tsx';
import { WorldMap } from './WorldMap.tsx';
import { cities, type CityId } from './cities.ts';
import { channels, companies, devices, type Role } from './career-data.ts';
import {
  activities, applicationBlock, applicationCost, applicationPlace, availableRoles, canBrowse, castingDates, checkIn,
  confirm, createCareer, dated, day, decline, departureBlock, discover, getInvitation, parseCareer,
  responseFor, roleById, startActivity, startJourney, tick, travelPlanFor, years,
  type Career, type Speed, type Year,
} from './career.ts';
import { clock, money, distanceKm } from './simulation.ts';
import { journeyLine, journeyPlan, legName, modeNames, needsStreetRoute, placeAddress, placeName, placePosition, tripPlan, type Coordinates, type Destination, type PlaceId, type Transport, type TripPlan } from './mobility.ts';
import { routingProvider, streetEstimate } from './street-routing.ts';
import { version } from '../package.json';
import './style.css';

const saveKey = 'hollywood-playtest-v1';
const transportNames = { bus: modeNames.bus, taxi: modeNames.taxi, train: modeNames.train, walk: modeNames.walk };
const duration = (seconds: number) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
const outcomes = {
  credit: 'You earned a credit. It’s now on your résumé.',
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
  const [year, setYear] = useState<Year>(1996);
  const [menu, setMenu] = useState<'character' | 'phone'>('character');
  const [tab, setTab] = useState<'overview' | 'portfolio' | 'calendar'>('overview');
  const [browserAt, setBrowserAt] = useState<PlaceId | null>(null);
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('');
  const [transport, setTransport] = useState<Transport>('bus');
  const [estimate, setEstimate] = useState<{ key: string; plan?: TripPlan; status: 'loading' | 'ready' | 'failed' }>();
  const estimateRequest = useRef(0);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [paused, setPaused] = useState(false);
  const journey = career?.journey;
  const activity = career?.activity;
  const speed = career?.speed ?? 1;
  const playing = !!career && !choosing && !paused;
  const [message, setMessage] = useState('');
  const upload = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const planner = useRef<HTMLElement>(null);
  const chooseMenu = useCallback((next: 'character' | 'phone') => {
    setMenu(next);
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start' }));
  }, []);
  const openCalendar = () => { setTab('calendar'); chooseMenu('character'); };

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

  function update(action: (current: Career) => Career) {
    setCareer(current => current && !current.journey && !current.activity ? action(current) : current);
  }
  const selectPlace = useCallback((place: PlaceId) => {
    setDestination(place);
    requestAnimationFrame(() => planner.current?.scrollIntoView({ block: 'nearest' }));
  }, []);
  const selectWaypoint = useCallback((point: Coordinates) => {
    setDestination(point);
  }, []);
  function planVisit(place: PlaceId) {
    update(current => discover(current, place));
    selectPlace(place);
  }
  function doWork(id: Parameters<typeof startActivity>[1], site?: PlaceId | null, role?: string) {
    if (site && career?.location !== site) planVisit(site);
    else update(current => startActivity(current, id, { role }));
  }
  function begin(city: CityId) {
    setCareer(createCareer(city, year)); setChoosing(false); setDestination(null); setBrowserAt(null); setPaused(false); setMenu('character'); setTab('overview'); setCompany(''); setQuery(''); setMessage('');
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
      if (file.size > 65536) throw new Error('Save file is too large.');
      setCareer(parseCareer(JSON.parse(await file.text()))); setChoosing(false); setDestination(null); setBrowserAt(null); setMenu('character'); setTab('overview'); setMessage('Save loaded.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load save.'); }
  }

  const city = career && cities[career.city];
  const appointment = career?.appointment;
  const target = journey?.destination ?? destination;
  const busAvailable = !!career && !!target && !!tripPlan(career.city, career.location, target, 'bus');
  const trainAvailable = !!career && !!target && !!tripPlan(career.city, career.location, target, 'train');
  const selectedTransport = transport === 'bus' && !busAvailable || transport === 'train' && !trainAvailable ? 'walk' : transport;
  const activeTransport = journey?.method ?? selectedTransport;
  const requiresRoute = !!career && !!target && needsStreetRoute(career.location, target);
  const routeCity = career?.city;
  const routeFrom = career?.location;
  const offlinePlan = useMemo(() => routeCity && routeFrom && target
    ? tripPlan(routeCity, routeFrom, target, activeTransport) : null, [routeCity, routeFrom, target, activeTransport]);
  const estimateKey = JSON.stringify([routeCity, routeFrom, target, activeTransport]);
  const currentEstimate = estimate?.key === estimateKey ? estimate : undefined;
  const rawPlan = currentEstimate?.plan ?? offlinePlan;
  const hasDriver = !!career && hasStaff(career, 'chauffeur');
  const preparedPlan = useMemo(() => career && rawPlan && hasDriver ? travelPlanFor(career, rawPlan, activeTransport) : rawPlan,
    [rawPlan, hasDriver, activeTransport]);
  const plan = journey && career ? journeyPlan(career.city, journey) : preparedPlan;
  const transitDirections = career && target && (activeTransport === 'bus' || activeTransport === 'train')
    ? `https://www.google.com/maps/dir/?${new URLSearchParams({
      api: '1', travelmode: 'transit',
      origin: [...placePosition(career.city, career.location)].reverse().join(','),
      destination: [...placePosition(career.city, target)].reverse().join(','),
    })}` : null;
  const activeLeg = journey && plan?.legs[journey.leg];
  const showLine = !requiresRoute || !!journey || !!currentEstimate?.plan;
  const line = useMemo(() => plan && showLine ? journeyLine(plan) : null, [plan, showLine]);

  async function getEstimate() {
    if (!offlinePlan) return;
    const request = ++estimateRequest.current;
    setEstimate({ key: estimateKey, status: 'loading' });
    try {
      const updated = await streetEstimate(offlinePlan, activeTransport);
      if (request === estimateRequest.current) setEstimate({ key: estimateKey, status: 'ready', plan: updated });
    } catch {
      if (request === estimateRequest.current) setEstimate({ key: estimateKey, status: 'failed' });
    }
  }
  const busy = !!journey || !!activity;
  const browserAvailable = !!career && canBrowse(career);
  const showingBrowser = browserAvailable && career?.location === browserAt;
  useEffect(() => {
    if (!browserAvailable) setBrowserAt(null);
  }, [browserAvailable]);
  const matchingRoles = career ? availableRoles(career).filter(role => {
    const organization = companies.find(item => item.id === role.company);
    return (!company || company === role.company)
      && `${role.production} ${role.role} ${organization?.name}`.toLowerCase().includes(query.trim().toLowerCase());
  }) : [];

  function listing(c: Career, role: Role) {
    const blocked = applicationBlock(c, role);
    const cost = applicationCost(c, role);
    const site = applicationPlace(c, role);
    const needsTrip = !!site && c.location !== site;
    return <article className="listing" key={role.id}>
      <strong>{role.production}</strong><small>{role.role} · {role.openCall ? 'Open casting' : role.access === 'agent' ? 'Agent exclusive' : role.access === 'invite' ? 'Direct offer' : 'Application'}</small>
      {role.historical && <small><a target="_blank" rel="noreferrer" href={`https://www.imdb.com/title/${role.historical.imdb}/releaseinfo/`}>IMDb release</a> {role.historical.release}<br />Estimated casting · {castingDates(role, c.year)}</small>}
      {blocked && <small>{blocked}</small>}
      <button className="secondary full" disabled={busy || !!blocked && !needsTrip} onClick={() => doWork('apply', site, role.id)}>
        {needsTrip ? `Find ${placeName(c.city, site!)}` : role.openCall ? 'Get open call details' : channels[role.channel]}{cost ? ` · ${money(cost)}` : ''}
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
        <span><Clock3 size={16} /> <b data-testid="game-clock">{clock(career.minute % day, career.second)}</b></span>
        <span><Wallet size={16} /> <b>{money(career.cash)}</b></span>
      </div>}
      {career && !choosing && <div className="clock-controls" aria-label="Time controls">
        <button aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        {([1, 2, 3, 10] as Speed[]).map(rate => <button key={rate} aria-pressed={speed === rate} onClick={() =>
          setCareer(current => current && ({ ...current, speed: rate }))}>{rate}×</button>)}
      </div>}
      <div className="version">PLAYTEST <b>v{version}</b></div>
    </header>
    <main>
      {choosing ? <section className="city-picker" aria-labelledby="city-title">
        <h1 id="city-title">Choose your starting city.</h1>
        <p>You’ll start in a shared apartment with limited savings and an entry-level mobile phone.</p>
        <label className="field">Starting year <select value={year} onChange={event => setYear(Number(event.target.value) as Year)}>
          {years.map(option => <option key={option}>{option}</option>)}
        </select></label>
        <div className="city-options">{(Object.keys(cities) as CityId[]).map(id => <button className="city-option" key={id} onClick={() => begin(id)}>
          <span className="location-icon"><MapPin size={19} /></span>
          <span><strong>{cities[id].name}</strong><small>{cities[id].neighborhood} · {cities[id].housing}</small></span><ArrowRight size={17} />
        </button>)}</div>
        {career && <><p className="action-note">Starting a new career replaces the current autosave.</p><button className="text-button" onClick={() => setChoosing(false)}>Return to career</button></>}
      </section> : career && city && <>
        <div className="page-heading"><div><h1>Career map</h1><p>Click the map to plan a trip.</p></div>
          <div className="location-status"><div className="location-icon"><MapPin size={17} /></div><div>
            <small>{journey ? 'IN TRANSIT' : 'YOUR LOCATION'}</small>
            <strong>{journey ? placeName(career.city, journey.destination) : career.location === 'home' ? city.neighborhood : placeName(career.city, career.location)}</strong>
          </div></div>
        </div>
        <div className="workspace">
          <WorldMap key={career.city} cityId={career.city} location={career.location}
            discovered={career.discovered} journey={journey ?? null} plan={showLine ? plan : null} line={line}
            waypoint={Array.isArray(target) ? target : null} onSelect={selectPlace} onWaypoint={selectWaypoint} />
          {target && <section className="assignment trip-planner assignment-body" ref={planner} aria-label="Trip planner">
                <strong>{placeName(career.city, target)}</strong>
                <small>{placeAddress(career.city, target) ?? 'Game location'}</small>
                {activeLeg && journey && plan ? <>
                  <p role="status">{legName(activeLeg)} · {duration(activeLeg.seconds - journey.elapsed)} left</p>
                  <progress aria-label="Travel leg progress" value={journey.elapsed} max={activeLeg.seconds} />
                </> : plan ? <>
                  <label className="field">Transportation <select value={selectedTransport} onChange={event => setTransport(event.target.value as Transport)}>
                    {Object.entries(transportNames).map(([id, name]) => <option key={id} value={id} disabled={id === 'bus' && !busAvailable || id === 'train' && !trainAvailable}>{name}</option>)}
                  </select></label>
                  {(!requiresRoute || currentEstimate?.plan) && <small>{duration(plan.seconds)} · {money(plan.fare)}</small>}
                  <small>{currentEstimate?.status === 'ready'
                    ? <><a href={routingProvider} target="_blank" rel="noreferrer">FOSSGIS / OpenStreetMap</a> street estimate{activeTransport === 'taxi' && ' for the ride'}</>
                    : activeTransport === 'bus' || activeTransport === 'train'
                      ? 'Agency route and stops · Estimated timings'
                      : requiresRoute ? 'Online street routing is required for waypoints.' : 'Offline street estimate'}</small>
                  {transitDirections && <small><a href={transitDirections} target="_blank" rel="noreferrer">Compare current transit directions</a></small>}
                  {(activeTransport === 'walk' || activeTransport === 'taxi') && currentEstimate?.status !== 'ready' &&
                    <button className="text-button" disabled={busy || currentEstimate?.status === 'loading'} onClick={() => void getEstimate()}>
                      {currentEstimate?.status === 'loading' ? 'Checking street route…' : 'Get online street estimate'}</button>}
                  {currentEstimate?.status === 'failed' && <small role="status">Street estimate unavailable.{!requiresRoute && ' You can use the offline route.'}</small>}
                  <button className="primary full" disabled={busy || requiresRoute && !currentEstimate?.plan || career.cash < plan.fare}
                    onClick={() => { update(c => startJourney(c, target, selectedTransport, rawPlan ?? undefined)); setPaused(false); }}>Start trip</button>
                </> : <small>You are here.</small>}
                {plan && showLine && <ol className="trip-legs">{plan.legs.map((leg, index) =>
                  <li key={index} aria-current={journey?.leg === index ? 'step' : undefined}>{legName(leg)}{leg.stop && ` · ${leg.stop}`} · {duration(leg.seconds)}</li>)}</ol>}
                {!journey && <button className="text-button" onClick={() => setDestination(null)}>Close trip planner</button>}
              </section>}
          {!journey && <section className="assignment location-panel" aria-label="Current location">
            <div className="assignment-top"><MapPin size={16} /><span>CURRENT LOCATION</span></div>
            <div className="assignment-body">
              <h2>{placeName(career.city, career.location)}</h2>
              {placeAddress(career.city, career.location) && <p className="action-note">{placeAddress(career.city, career.location)}</p>}
              {activity && <p className="action-note" role="status">{activities[activity.id].label} · {duration(activity.remaining)} left</p>}
              <div className="location-options">
                {typeof career.location !== 'string' && <button className="secondary" disabled={busy} onClick={() => selectPlace('home')}>Plan trip home</button>}
                {career.location === 'home' && <>
                  <button className="secondary" disabled={busy} onClick={() => doWork('rest')}>Rest · 1 hour</button>
                  <button className="secondary" disabled={busy || career.cash < 350} onClick={() => doWork('eat')}>Eat a meal · $3.50</button>
                  {career.computer && !career.internet && <button className="secondary" disabled={busy || career.cash < 1800} onClick={() => doWork('internet')}>Set up dial-up access · $18</button>}
                  {!browserAvailable && <button className="secondary" disabled={busy} onClick={() => planVisit('library')}>Find the public library</button>}
                </>}

                {career.location === 'photographer' && <button className="secondary" disabled={busy || career.portfolio.headshot || career.cash < 5000} onClick={() => doWork('headshot')}>
                  {career.portfolio.headshot ? 'Headshots ready' : 'Take headshots · $50'}</button>}
                {career.location === 'school' && <><button className="secondary" disabled={busy || career.portfolio.training || career.cash < 3000} onClick={() => doWork('training')}>
                  {career.portfolio.training ? 'Acting class completed' : 'Attend an acting class · $30'}</button>
                  <button className="secondary" disabled={busy || career.portfolio.reel || !career.portfolio.training} onClick={() => doWork('showreel')}>Record a scene for your showreel</button>
                  <button className="secondary" disabled={busy || career.cash < 3500 || career.character.fitness >= 100}
                    onClick={() => doWork('fitnessTraining')}>Hire a personal trainer · $35</button>
                </>}
                {career.location === 'shop' && <>
                  <button className="secondary" disabled={busy || career.computer || career.cash < devices.computer.cost} onClick={() => doWork('computer')}>
                    {career.computer ? 'Home computer owned' : `Buy a used computer · ${money(devices.computer.cost)}`}</button>
                  {career.year >= 2000 && <button className="secondary" disabled={busy || career.mobile || career.cash < devices.mobile.cost} onClick={() => doWork('mobile')}>
                    {career.mobile ? 'WAP handset owned' : `Buy a WAP handset · ${money(devices.mobile.cost)}`}</button>}
                </>}
                {career.location === 'casting' && (appointment?.arrived ? <>
                  <button className="primary" disabled={busy} onClick={() => update(c => startActivity(c, 'audition', { bold: false }))}>Give a grounded read</button>
                  <button className="secondary" disabled={busy} onClick={() => update(c => startActivity(c, 'audition', { bold: true }))}>Try a bolder take</button>
                </> : <button className="secondary" disabled={busy || !!departureBlock(career)} onClick={() => update(checkIn)}>Check in</button>)}
              </div>
              {career.location === 'representation' && <button className="secondary" disabled={busy || career.legalBrief || career.cash < 6000}
                onClick={() => doWork('legalReview')}>{career.legalBrief ? 'Contract terms reviewed' : 'Consult an entertainment lawyer · $60'}</button>}
              {career.location === 'representation' && career.representation.filter(record =>
                record.decision === 'invited' && record.meeting === 'pending' && career.minute >= record.reply
                && (agencyById(record.agency)?.kind === 'agent' ? !career.agent : !career.manager)).map(record =>
                <button className="secondary" key={record.agency} disabled={busy} onClick={() => doWork('agencyMeeting', 'representation', record.agency)}>
                  Meet {agencyById(record.agency)?.name}</button>)}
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
              {(['overview', 'portfolio', 'calendar'] as const).map(tool =>
                <button key={tool} aria-pressed={tab === tool} onClick={() => setTab(tool)}>{tool[0].toUpperCase()}{tool.slice(1)}</button>)}
            </nav>}
            <div className="assignment-body">
              {activity && journey && <p className="action-note" role="status">{activities[activity.id].label} · {duration(activity.remaining)} left</p>}
              {menu === 'character' && tab === 'overview' && <CharacterOverview character={career.character} />}
              {menu === 'phone' && career.phoneOwned && <>
                <h2>{career.mobile ? devices.mobile.title : devices.basic.title}</h2>
                <p className="action-note">Calls and SMS.{career.mobile && ' WAP access to the casting bulletin.'}</p>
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
                  <strong>{roleById(app.role)?.production}</strong><small>{responses[responseFor(career, app)]}</small>
                  {getInvitation(career, app) && <button className="text-button" onClick={openCalendar}>View invitation <ArrowRight size={14} /></button>}
                </article>) : <p className="action-note">No messages yet.</p>}
              </>}
              {menu === 'character' && tab === 'portfolio' && <>
                <h2>Build your portfolio</h2>
                <p className="action-note">Credits {career.portfolio.credits} · Reel {career.portfolio.reel ? 'ready' : 'unavailable'}</p>
                <button className="secondary full" disabled={busy || career.portfolio.resume} onClick={() => doWork('resume')}>
                  {career.portfolio.resume ? 'Résumé ready' : 'Write a résumé · 30 min'}</button>
                {career.location !== 'photographer' && <button className="secondary full" disabled={busy || career.portfolio.headshot || career.cash < 5000} onClick={() => doWork('headshot', 'photographer')}>
                  {career.portfolio.headshot ? 'Headshots ready' : 'Find a photographer'}</button>}
                {career.location !== 'school' && <button className="secondary full" disabled={busy || career.portfolio.training || career.cash < 3000} onClick={() => doWork('training', 'school')}>
                  {career.portfolio.training ? 'Acting class completed' : 'Find an acting school'}</button>}
                {career.location !== 'school' && !career.portfolio.reel && <button className="secondary full" disabled={busy || !career.portfolio.training}
                  onClick={() => planVisit('school')}>Find a place to record a showreel</button>}
                <h3>Professional services and equipment</h3>
                {career.location !== 'shop' && <button className="secondary full" disabled={busy || career.computer || career.cash < devices.computer.cost} onClick={() => doWork('computer', 'shop')}>
                  {career.computer ? 'Home computer owned' : 'Find a computer shop'}</button>}
                {career.year >= 2000 && career.location !== 'shop' && <button className="secondary full" disabled={busy || career.mobile || career.cash < devices.mobile.cost} onClick={() => doWork('mobile', 'shop')}>
                  {career.mobile ? 'WAP handset owned' : 'Find a phone shop'}</button>}
                {career.location !== 'representation' && !career.legalBrief && <button className="secondary full" disabled={busy}
                  onClick={() => planVisit('representation')}>Find an entertainment lawyer</button>}
                {career.location !== 'school' && <button className="secondary full" disabled={busy}
                  onClick={() => planVisit('school')}>Find a personal trainer</button>}
                <RepresentationPanel career={career} busy={busy} onUpdate={update}
                  onFindComputer={() => planVisit('library')} onVisitOffice={() => planVisit('representation')} />
                {career.agent && <section aria-label="Agent leads">
                  <h3>Agent leads</h3>
                  {availableRoles(career).filter(role => role.access === 'agent').map(role => listing(career, role))}
                </section>}
              </>}
              {menu === 'character' && tab === 'calendar' && <>
                <h2>Appointments</h2>
                {!appointment && <p className="action-note">No scheduled appointments.</p>}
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
      <footer><div className="legend">{career && !choosing && <><span><i className="dot" /> You</span>{line && <span><i className="line" /> Planned route</span>}</>}</div>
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
  </div>;
}

createRoot(document.getElementById('root')!).render(<Game />);
