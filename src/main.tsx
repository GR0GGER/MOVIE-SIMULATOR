import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, CalendarDays, Clapperboard, Clock3, Film, MapPin, Wallet } from 'lucide-react';
import { WorldMap } from './WorldMap.tsx';
import { cities, type CityId } from './cities.ts';
import { channels, companies, devices, type Role } from './career-data.ts';
import {
  advance, applicationBlock, applicationCost, apply, availableRoles, castingDates, confirm, createCareer, dated,
  day, decline, departureBlock, getInvitation, parseCareer, readForRole, responseFor, returnHome, roleById, travel, travelDetails, years,
  type Career, type Transport, type Year,
} from './career.ts';
import { clock, money, distanceKm } from './simulation.ts';
import { version } from '../package.json';
import './style.css';

const saveKey = 'hollywood-playtest-v1';
const transportNames = { bus: 'City bus', taxi: 'Taxi', walk: 'Walk' };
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
  const [journey, setJourney] = useState<{ method: Transport; progress: number } | null>(null);
  const journeyMethod = journey?.method;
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
    if (!journeyMethod) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 1800);
      if (progress === 1) {
        setCareer(current => current && travel(current, journeyMethod));
        setJourney(null);
      } else {
        setJourney({ method: journeyMethod, progress });
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [journeyMethod]);

  function update(action: (current: Career) => Career) { if (journey) return; setCareer(current => current && action(current)); }
  function begin(city: CityId) {
    setCareer(createCareer(city, year)); setChoosing(false); setTab('phone'); setCompany(''); setQuery(''); setMessage('');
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
      setCareer(parseCareer(JSON.parse(await file.text()))); setChoosing(false); setTab('phone'); setMessage('Save loaded.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load save.'); }
  }

  function buy(cost: number, minutes: number, change: (c: Career) => Career) {
    update(c => c.cash < cost ? c : change(advance({ ...c, cash: c.cash - cost }, minutes)));
  }

  const city = career && cities[career.city];
  const appointment = career?.appointment;
  const matchingRoles = career ? availableRoles(career).filter(role => {
    const organization = companies.find(item => item.id === role.company);
    return (!company || company === role.company)
      && `${role.production} ${role.role} ${organization?.name}`.toLowerCase().includes(query.trim().toLowerCase());
  }) : [];

  function listing(c: Career, role: Role) {
    const blocked = applicationBlock(c, role);
    const cost = applicationCost(c, role);
    return <article className="listing" key={role.id}>
      <strong>{role.production}</strong><small>{role.role} · {role.openCall ? 'Open casting' : role.access === 'agent' ? 'Agent exclusive' : role.access === 'invite' ? 'Direct offer' : 'Application'}</small>
      {role.historical && <small><a target="_blank" rel="noreferrer" href={`https://www.imdb.com/title/${role.historical.imdb}/releaseinfo/`}>IMDb release</a> {role.historical.release}<br />Estimated casting · {castingDates(role, c.year)}</small>}
      {blocked && <small>{blocked}</small>}
      <button className="secondary full" disabled={!!blocked} onClick={() => update(current => apply(current, role))}>
        {role.openCall ? 'Get open call details' : channels[role.channel]}{cost ? ` · ${money(cost)}` : ''}
      </button>
    </article>;
  }

  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Clapperboard size={23} strokeWidth={1.7} /></div><div><strong>HOLLYWOOD</strong><small>FROM EXTRA TO ICON</small></div></div>
      {career && !choosing && <div className="top-status">
        <span><CalendarDays size={16} /> {dated(career.year, career.minute)}</span>
        <span><Clock3 size={16} /> <b>{clock(career.minute % day)}</b></span>
        <span><Wallet size={16} /> <b>{money(career.cash)}</b></span>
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
            <small>{career.location === 'casting' ? 'YOUR LOCATION' : 'STARTER HOME'}</small>
            <strong>{career.location === 'casting' ? city.casting : city.neighborhood}</strong>
          </div></div>
        </div>
        <div className="workspace">
          <WorldMap key={career.city} cityId={career.city} showRoute={!!appointment} atVenue={career.location === 'casting'} journeyProgress={journey?.progress ?? null} onSelect={openCalendar} />
          <aside className="assignment career-panel" ref={panel} tabIndex={-1} aria-label="Career tools">
            <div className="assignment-top"><Film size={16} /><span>CAREER TOOLS</span></div>
            <nav className="career-nav" aria-label="Career tools">
              {(['phone', 'browser', 'portfolio', 'calendar'] as const).map(tool => <button key={tool} aria-pressed={tab === tool} onClick={() => setTab(tool)}>{tool[0].toUpperCase()}{tool.slice(1)}</button>)}
            </nav>
            <div className="assignment-body">
              {tab === 'phone' && <>
                <h2>{career.mobile ? devices.mobile.title : devices.basic.title}</h2>
                <p className="action-note">{career.year >= 2000 ? 'Calls, SMS and contacts.' : 'Calls and contacts.'} {career.mobile && 'WAP access to the casting bulletin.'}</p>
                <button className="secondary full" onClick={() => update(c => advance({ ...c, phoneBook: true }, 15))}>Look up casting offices</button>
                {career.mobile && <button className="secondary full" onClick={() => { update(c => advance({ ...c, researched: true }, 20)); setTab('browser'); }}>Open casting bulletin</button>}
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
                <button className="secondary full" onClick={() => update(c => advance({ ...c, researched: true }, c.computer ? 15 : 45))}>
                  {career.computer ? 'Go online from home · 15 min' : 'Visit the public library · 45 min'}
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
                <button className="secondary full" disabled={career.portfolio.resume} onClick={() => buy(0, 30, c => ({ ...c, portfolio: { ...c.portfolio, resume: true } }))}>
                  {career.portfolio.resume ? 'Résumé ready' : 'Write a résumé · 30 min'}</button>
                <button className="secondary full" disabled={career.portfolio.headshot || career.cash < 5000} onClick={() => buy(5000, 90, c => ({ ...c, portfolio: { ...c.portfolio, headshot: true } }))}>
                  {career.portfolio.headshot ? 'Headshots ready' : 'Visit a photographer · $50'}</button>
                <button className="secondary full" disabled={career.portfolio.training || career.cash < 3000} onClick={() => buy(3000, 120, c => ({ ...c, portfolio: { ...c.portfolio, training: true } }))}>
                  {career.portfolio.training ? 'Acting class completed' : 'Attend an acting class · $30'}</button>
                <h3>Equipment and representation</h3>
                <button className="secondary full" disabled={career.computer || career.cash < devices.computer.cost} onClick={() => buy(devices.computer.cost, 45, c => ({ ...c, computer: true }))}>
                  {career.computer ? 'Home computer owned' : `Buy a used computer · ${money(devices.computer.cost)}`}</button>
                {career.year >= 2000 && <button className="secondary full" disabled={career.mobile || career.cash < devices.mobile.cost} onClick={() => buy(devices.mobile.cost, 30, c => ({ ...c, mobile: true }))}>
                  {career.mobile ? 'WAP handset owned' : `Buy a WAP handset · ${money(devices.mobile.cost)}`}</button>}
                <button className="secondary full" disabled={career.agent || career.portfolio.credits < 1} onClick={() => update(c => ({ ...c, agent: true, researched: true }))}>
                  {career.agent ? 'Talent agent signed' : 'Seek an agent · Requires 1 credit'}</button>
                <button className="secondary full" disabled={career.manager || career.portfolio.credits < 2} onClick={() => update(c => ({ ...c, manager: true }))}>
                  {career.manager ? 'Manager signed' : 'Seek a manager · Requires 2 credits'}</button>
                {career.manager && <p className="action-note">Manager advice · Build a reel with independent projects before targeting represented roles.</p>}
              </>}
              {tab === 'calendar' && <>
                <h2>Appointments</h2>
                {!appointment && <p className="action-note">No scheduled appointments.</p>}
                {career.location === 'casting' && !appointment?.arrived && <button className="secondary full" onClick={() => update(returnHome)}>Walk home</button>}
                {career.outcome && <p className="arrived" role="status">{outcomes[career.outcome]}</p>}
                {appointment && <article className="listing">
                  <strong>{roleById(appointment.role)?.production}</strong>
                  <small>{dated(career.year, appointment.when)} · {clock(appointment.when % day)} · {city.casting}</small>
                  <small>{city.venue} · Via {city.corridor} · {distanceKm(city.route).toFixed(1)} km</small>
                  {appointment.arrived ? <>
                    <p className="action-note">You arrived at {clock(career.minute % day)}. Bring your prepared read to the casting desk.</p>
                    <button className="primary" onClick={() => update(c => readForRole(c, false))}>Give a grounded read</button>
                    <button className="secondary full" onClick={() => update(c => readForRole(c, true))}>Try a bolder take</button>
                  </> : <>
                    <label className="field">Transportation <select value={transport} onChange={event => setTransport(event.target.value as Transport)}>
                      {Object.entries(transportNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select></label>
                    <small>{departureBlock(career) || (career.location === 'casting' ? 'You are already at the venue'
                      : `Trip · ${travelDetails(career, transport).minutes} min · ${money(travelDetails(career, transport).fare)}`)}</small>
                    <button className="primary full" disabled={!!journey || !!departureBlock(career) || career.location === 'home' && career.cash < travelDetails(career, transport).fare}
                      onClick={() => career.location === 'casting' ? update(c => travel(c, transport)) : setJourney({ method: transport, progress: 0 })}>{career.location === 'casting' ? 'Check in' : 'Leave for appointment'}</button>
                    {journey && <progress aria-label="Trip progress" value={journey.progress} max={1} />}
                    <button className="secondary full" onClick={() => update(c => advance(c, Math.max(0, appointment.when - 60 - c.minute)))}
                      disabled={!!journey || career.minute >= appointment.when - 60}>Wait until one hour before</button>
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
                    <button className="primary full" disabled={!!appointment} onClick={() => update(c => confirm(c, invitation))}>{role.openCall ? 'Add open call to calendar' : 'Confirm invitation'}</button>
                    {!role.openCall && <button className="secondary full" disabled={!!appointment} onClick={() => update(c => confirm(c, { ...invitation, moved: true }))}>Accept next-day slot</button>}
                    <button className="text-button" onClick={() => update(c => ({ ...decline(c, app.role), outcome: 'declined' }))}>Decline</button>
                  </article>;
                })}
              </>}
            </div>
            <div className="time-actions">
              <button className="text-button" disabled={!!journey} onClick={() => update(c => advance(c, 60))}>+1 hour</button>
              <button className="text-button" disabled={!!journey} onClick={() => update(c => advance(c, day - c.minute % day + 480))}>Next morning</button>
              <button className="text-button" disabled={!!journey} onClick={() => update(c => advance(c, day * 7))}>+1 week</button>
            </div>
          </aside>
        </div>
      </>}
      <footer><div className="legend">{career && !choosing && <><span><i className="dot" /> You</span>{appointment && <span><i className="line" /> Appointment route</span>}</>}</div>
        <div className="save-tools"><span className="notice" role="status">{message}</span>
          <input type="file" accept=".json,application/json" hidden ref={upload} onChange={event => {
            void importSave(event.target.files?.[0]); event.target.value = '';
          }} />
          {career && !choosing && <button className="text-button" disabled={!!journey} onClick={() => setChoosing(true)}>New career</button>}
          {career && <button className="text-button" onClick={exportSave}><ArrowDownToLine size={15} /> Export save</button>}
          <button className="text-button" disabled={!!journey} onClick={() => upload.current?.click()}><ArrowUpFromLine size={15} /> Import save</button>
        </div>
      </footer>
    </main>
  </div>;
}

createRoot(document.getElementById('root')!).render(<Game />);
