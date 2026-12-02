import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, CalendarDays, Clapperboard, Clock3, Film, MapPin, Wallet } from 'lucide-react';
import { WorldMap } from './WorldMap.tsx';
import { cities, type CityId } from './cities.ts';
import { channels, companies, devices, type Role } from './career-data.ts';
import {
  activities, applicationBlock, applicationCost, applicationPlace, availableRoles, castingDates, checkIn,
  confirm, createCareer, dated, day, decline, departureBlock, discover, getInvitation, parseCareer,
  responseFor, roleById, startActivity, startJourney, tick, years,
  type Career, type Speed, type Year,
} from './career.ts';
import { clock, money, distanceKm } from './simulation.ts';
import { journeyLine, journeyPlan, legName, modeNames, placeAddress, placeName, placePosition, tripPlan, type PlaceId, type Transport, type TripPlan } from './mobility.ts';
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
  const [tab, setTab] = useState<'phone' | 'browser' | 'portfolio' | 'calendar'>('phone');
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('');
  const [transport, setTransport] = useState<Transport>('bus');
  const [estimate, setEstimate] = useState<{ key: string; plan?: TripPlan; status: 'loading' | 'ready' | 'failed' }>();
  const estimateRequest = useRef(0);
  const [destination, setDestination] = useState<PlaceId | null>(null);
  const [paused, setPaused] = useState(false);
  const journey = career?.journey;
  const activity = career?.activity;
  const speed = career?.speed ?? 1;
  const playing = !!career && !choosing && !paused;
  const [message, setMessage] = useState('');
  const upload = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const openCalendar = useCallback(() => { setTab('calendar'); panel.current?.focus(); }, []);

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
    panel.current?.focus();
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
    setCareer(createCareer(city, year)); setChoosing(false); setDestination(null); setPaused(false); setTab('phone'); setCompany(''); setQuery(''); setMessage('');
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
      setCareer(parseCareer(JSON.parse(await file.text()))); setChoosing(false); setDestination(null); setTab('phone'); setMessage('Save loaded.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load save.'); }
  }

  const city = career && cities[career.city];
  const appointment = career?.appointment;
  const target = journey?.destination ?? destination;
  const busAvailable = !!career && !!target && !!tripPlan(career.city, career.location, target, 'bus');
  const trainAvailable = !!career && !!target && !!tripPlan(career.city, career.location, target, 'train');
  const selectedTransport = transport === 'bus' && !busAvailable || transport === 'train' && !trainAvailable ? 'walk' : transport;
  const activeTransport = journey?.method ?? selectedTransport;
  const routeCity = career?.city;
  const routeFrom = career?.location;
  const offlinePlan = useMemo(() => routeCity && routeFrom && target
    ? tripPlan(routeCity, routeFrom, target, activeTransport) : null, [routeCity, routeFrom, target, activeTransport]);
  const estimateKey = `${routeCity}/${routeFrom}/${target}/${activeTransport}`;
  const currentEstimate = estimate?.key === estimateKey ? estimate : undefined;
  const plan = journey && career ? journeyPlan(career.city, journey) : currentEstimate?.plan ?? offlinePlan;
  const transitDirections = career && target && (activeTransport === 'bus' || activeTransport === 'train')
    ? `https://www.google.com/maps/dir/?${new URLSearchParams({
      api: '1', travelmode: 'transit',
      origin: [...placePosition(career.city, career.location)].reverse().join(','),
      destination: [...placePosition(career.city, target)].reverse().join(','),
    })}` : null;
  const activeLeg = journey && plan?.legs[journey.leg];
  const line = useMemo(() => plan ? journeyLine(plan) : null, [plan]);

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
      {career && !choosing && <div className="top-status">
        <span><CalendarDays size={16} /> {dated(career.year, career.minute)}</span>
        <span><Clock3 size={16} /> <b data-testid="game-clock">{clock(career.minute % day, career.second)}</b></span>
        <span><Wallet size={16} /> <b>{money(career.cash)}</b></span>
      </div>}
      {career && !choosing && <div className="clock-controls" aria-label="Time controls">
        <button aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        {([1, 2, 3] as Speed[]).map(rate => <button key={rate} aria-pressed={speed === rate} onClick={() =>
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
        <div className="page-heading"><div><div className="eyebrow"><span /> CAREER MAP</div><h1>Your first break.</h1>
          <p>{career.portfolio.credits ? `${career.portfolio.credits} screen or stage credits` : 'Unemployed · No professional credits'}</p></div>
          <div className="location-status"><div className="location-icon"><MapPin size={17} /></div><div>
            <small>{journey ? 'IN TRANSIT' : 'YOUR LOCATION'}</small>
            <strong>{journey ? placeName(career.city, journey.destination) : career.location === 'home' ? city.neighborhood : placeName(career.city, career.location)}</strong>
          </div></div>
        </div>
        <div className="workspace">
          <WorldMap key={career.city} cityId={career.city} location={career.location}
            discovered={career.discovered} journey={journey ?? null} plan={plan} line={line} onSelect={selectPlace} />
          <aside className="assignment career-panel" ref={panel} tabIndex={-1} aria-label="Career tools">
            <div className="assignment-top"><Film size={16} /><span>CAREER TOOLS</span></div>
            <nav className="career-nav" aria-label="Career tools">
              {(['phone', 'browser', 'portfolio', 'calendar'] as const).map(tool => <button key={tool} aria-pressed={tab === tool} onClick={() => setTab(tool)}>{tool[0].toUpperCase()}{tool.slice(1)}</button>)}
            </nav>
            <div className="assignment-body">
              {target && <section className="listing trip-planner" aria-label="Trip planner">
                <strong>{placeName(career.city, target)}</strong>
                <small>{placeAddress(career.city, target) ?? 'Game location'}</small>
                {activeLeg && journey && plan ? <>
                  <p role="status">{legName(activeLeg)} · {duration(activeLeg.seconds - journey.elapsed)} left</p>
                  <progress aria-label="Travel leg progress" value={journey.elapsed} max={activeLeg.seconds} />
                </> : plan ? <>
                  <label className="field">Transportation <select value={selectedTransport} onChange={event => setTransport(event.target.value as Transport)}>
                    {Object.entries(transportNames).map(([id, name]) => <option key={id} value={id} disabled={id === 'bus' && !busAvailable || id === 'train' && !trainAvailable}>{name}</option>)}
                  </select></label>
                  <small>{duration(plan.seconds)} · {money(plan.fare)}</small>
                  <small>{currentEstimate?.status === 'ready'
                    ? <><a href={routingProvider} target="_blank" rel="noreferrer">FOSSGIS / OpenStreetMap</a> street estimate{activeTransport === 'taxi' && ' for the ride'}</>
                    : activeTransport === 'bus' || activeTransport === 'train'
                      ? 'Agency route and stops · Estimated timings'
                      : 'Offline street estimate'}</small>
                  {transitDirections && <small><a href={transitDirections} target="_blank" rel="noreferrer">Compare current transit directions</a></small>}
                  {(activeTransport === 'walk' || activeTransport === 'taxi') && currentEstimate?.status !== 'ready' &&
                    <button className="text-button" disabled={busy || currentEstimate?.status === 'loading'} onClick={() => void getEstimate()}>
                      {currentEstimate?.status === 'loading' ? 'Checking street route…' : 'Get online street estimate'}</button>}
                  {currentEstimate?.status === 'failed' && <small role="status">Street estimate unavailable. You can use the offline route.</small>}
                  <button className="primary full" disabled={busy || career.cash < plan.fare}
                    onClick={() => { update(c => startJourney(c, target, selectedTransport, plan)); setPaused(false); }}>Start trip</button>
                </> : <small>You are here.</small>}
                {plan && <ol className="trip-legs">{plan.legs.map((leg, index) =>
                  <li key={index} aria-current={journey?.leg === index ? 'step' : undefined}>{legName(leg)}{leg.stop && ` · ${leg.stop}`} · {duration(leg.seconds)}</li>)}</ol>}
                {!journey && <button className="text-button" onClick={() => setDestination(null)}>Close trip planner</button>}
              </section>}
              {activity && <p className="action-note" role="status">{activities[activity.id].label} · {duration(activity.remaining)} left</p>}
              {tab === 'phone' && <>
                <h2>{career.mobile ? devices.mobile.title : devices.basic.title}</h2>
                <p className="action-note">{career.year >= 2000 ? 'Calls, SMS and contacts.' : 'Calls and contacts.'} {career.mobile && 'WAP access to the casting bulletin.'}</p>
                <button className="secondary full" disabled={busy} onClick={() => doWork('phone')}>Look up casting offices</button>
                {career.mobile && <button className="secondary full" disabled={busy} onClick={() => { doWork('wap'); setTab('browser'); }}>Open casting bulletin</button>}
                {career.phoneBook && <div className="listing-list">{matchingRoles.filter(role => role.source === 'Industry directory').map(role => listing(career, role))}</div>}
                <h3>Messages and application replies</h3>
                {career.applications.length ? career.applications.map(app => <article className="listing" key={app.role}>
                  <strong>{roleById(app.role)?.production}</strong><small>{responses[responseFor(career, app)]}</small>
                  {getInvitation(career, app) && <button className="text-button" onClick={openCalendar}>View invitation <ArrowRight size={14} /></button>}
                </article>) : <p className="action-note">No messages yet.</p>}
              </>}
              {tab === 'browser' && <>
                <h2>Industry browser</h2>
                {!career.researched && <p className="action-note">Use a public computer or research from home if you own a computer.</p>}
                <button className="secondary full" disabled={busy}
                  onClick={() => doWork('research', career.computer ? 'home' : 'library')}>
                  {career.computer
                    ? career.location === 'home' ? 'Go online from home · 15 min' : 'Plan trip home'
                    : career.location === 'library' ? 'Research at the library · 45 min' : 'Find the public library'}
                </button>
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
              </>}
              {tab === 'portfolio' && <>
                <h2>Build your portfolio</h2>
                <p className="action-note">Credits {career.portfolio.credits} · Reel {career.portfolio.reel ? 'ready' : 'unavailable'}</p>
                <button className="secondary full" disabled={busy || career.portfolio.resume} onClick={() => doWork('resume')}>
                  {career.portfolio.resume ? 'Résumé ready' : 'Write a résumé · 30 min'}</button>
                <button className="secondary full" disabled={busy || career.portfolio.headshot || career.cash < 5000} onClick={() => doWork('headshot', 'photographer')}>
                  {career.portfolio.headshot ? 'Headshots ready' : career.location === 'photographer' ? 'Take headshots · $50' : 'Find a photographer'}</button>
                <button className="secondary full" disabled={busy || career.portfolio.training || career.cash < 3000} onClick={() => doWork('training', 'school')}>
                  {career.portfolio.training ? 'Acting class completed' : career.location === 'school' ? 'Attend an acting class · $30' : 'Find an acting school'}</button>
                <h3>Equipment and representation</h3>
                <button className="secondary full" disabled={busy || career.computer || career.cash < devices.computer.cost} onClick={() => doWork('computer', 'shop')}>
                  {career.computer ? 'Home computer owned' : career.location === 'shop' ? `Buy a used computer · ${money(devices.computer.cost)}` : 'Find a computer shop'}</button>
                {career.year >= 2000 && <button className="secondary full" disabled={busy || career.mobile || career.cash < devices.mobile.cost} onClick={() => doWork('mobile', 'shop')}>
                  {career.mobile ? 'WAP handset owned' : career.location === 'shop' ? `Buy a WAP handset · ${money(devices.mobile.cost)}` : 'Find a phone shop'}</button>}
                <button className="secondary full" disabled={busy || career.agent || career.portfolio.credits < 1} onClick={() => update(c => ({ ...c, agent: true, researched: true }))}>
                  {career.agent ? 'Talent agent signed' : 'Call a talent agency · Requires 1 credit'}</button>
                <button className="secondary full" disabled={busy || career.manager || career.portfolio.credits < 2} onClick={() => update(c => ({ ...c, manager: true }))}>
                  {career.manager ? 'Manager signed' : 'Call a manager · Requires 2 credits'}</button>
                {career.manager && <p className="action-note">Manager advice · Build a reel with independent projects before targeting represented roles.</p>}
              </>}
              {tab === 'calendar' && <>
                <h2>Appointments</h2>
                {!appointment && <p className="action-note">No scheduled appointments.</p>}
                {career.outcome && <p className="arrived" role="status">{outcomes[career.outcome]}</p>}
                {appointment && <article className="listing">
                  <strong>{roleById(appointment.role)?.production}</strong>
                  <small>{dated(career.year, appointment.when)} · {clock(appointment.when % day)} · {city.casting}</small>
                  <small>{city.venue} · Via {city.corridor} · {distanceKm(city.route).toFixed(1)} km</small>
                  {appointment.arrived ? <>
                    <p className="action-note">You arrived at {clock(career.minute % day)}. Bring your prepared read to the casting desk.</p>
                    <button className="primary" disabled={busy} onClick={() => update(c => startActivity(c, 'audition', { bold: false }))}>Give a grounded read</button>
                    <button className="secondary full" disabled={busy} onClick={() => update(c => startActivity(c, 'audition', { bold: true }))}>Try a bolder take</button>
                  </> : <>
                    <small>{departureBlock(career)}</small>
                    <button className="primary full" disabled={busy || !!departureBlock(career)}
                      onClick={() => career.location === 'casting' ? update(checkIn) : selectPlace('casting')}>
                      {career.location === 'casting' ? 'Check in' : 'Plan trip to appointment'}
                    </button>
                  </>}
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

          </aside>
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
