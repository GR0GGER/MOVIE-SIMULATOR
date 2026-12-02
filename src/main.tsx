import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDownToLine, ArrowRight, ArrowUpFromLine, Bus, CalendarDays, Check, ChevronRight,
  Clapperboard, Clock3, Film, MapPin, Navigation, Sparkles, Wallet,
} from 'lucide-react';
import { WorldMap } from './WorldMap.tsx';
import {
  audition, clock, distanceKm, finishTrip, initialSave, money, parseSave, places, route,
  startTrip, status, trip, type Save,
} from './simulation.ts';
import { version } from '../package.json';
import './style.css';

const saveKey = 'hollywood-playtest-v1';
const distance = distanceKm(route).toFixed(1);

function loadSave(): Save {
  try {
    const stored = localStorage.getItem(saveKey);
    return stored ? parseSave(JSON.parse(stored)) : initialSave;
  } catch {
    return initialSave;
  }
}

function Game() {
  const [save, setSave] = useState(loadSave);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const focusAudition = useCallback(() => panel.current?.focus(), []);
  const current = status(save, progress);
  const complete = save.stage === 'auditioned';
  const traveling = save.stage === 'travel';
  const arrived = save.stage === 'arrived';

  useEffect(() => {
    try {
      localStorage.setItem(saveKey, JSON.stringify(save));
    } catch {
      setMessage('Automatic saves are unavailable in this browser. You can still export your save.');
    }
  }, [save]);

  useEffect(() => {
    if (!traveling) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const fraction = Math.min(1, (now - start) / 4000);
      setProgress(fraction);
      if (fraction < 1) frame = requestAnimationFrame(tick);
      else setSave(finishTrip);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [traveling]);

  function exportSave() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hollywood-save.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Save exported.');
  }

  async function importSave(file?: File) {
    if (!file) return;
    try {
      if (file.size > 65536) throw new Error('Save file is too large.');
      const imported = parseSave(JSON.parse(await file.text()));
      if (!traveling) setProgress(0);
      setSave(imported);
      setMessage('Save loaded.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load the save file.');
    }
  }

  return <div className="app">
    <header className="topbar">
      <div className="brand">
        <div className="brand-icon"><Clapperboard size={23} strokeWidth={1.7} /></div>
        <div><strong>HOLLYWOOD</strong><small>FROM EXTRA TO ICON</small></div>
      </div>
      <div className="top-status">
        <span><CalendarDays size={16} /> Mon, Mar 18, 1996</span>
        <span><Clock3 size={16} /> <b>{clock(current.minute)}</b></span>
        <span><Wallet size={16} /> <b>{money(current.balance)}</b></span>
      </div>
      <div className="version">PLAYTEST <b>v{version}</b></div>
    </header>
    <main>
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span /> CAREER MAP</div>
          <h1>Your first break.</h1>
          <p>One audition. One trip across Hollywood.</p>
        </div>
        <div className="location-status"><div className="location-icon"><Navigation size={17} /></div><div>
          <small>YOUR LOCATION</small><strong>{current.location}</strong>
        </div></div>
      </div>
      <div className="workspace">
        <WorldMap stage={save.stage} progress={progress} onSelect={focusAudition} />
        <aside className="assignment" ref={panel} tabIndex={-1} aria-labelledby="assignment-title">
          <div className="assignment-top"><Film size={16} /> <span>AUDITION NOTICE</span></div>
          <div className="assignment-body">
            <div className="project"><span className="project-icon"><Clapperboard size={25} strokeWidth={1.5} /></span><span>INDEPENDENT FEATURE</span></div>
            <h2 id="assignment-title">After the Last Take</h2>
            <p className="role">Day player <span>·</span> One speaking scene</p>
            <div className="venue"><MapPin size={18} /><div><strong>{places.casting.name}</strong><small>Hollywood, Los Angeles</small></div></div>
            <div className="venue"><Clock3 size={18} /><div><strong>{clock(trip.appointment)} call time</strong><small>Today, Monday</small></div></div>
            <div className="action">
              {save.stage === 'home' && <>
                <div className="route-details"><Bus size={17} /><strong>City bus</strong><span>{trip.minutes} min · {distance} km · {money(trip.fare)}</span></div>
                <p className="action-note">Via {trip.corridor} · Arrives <strong>{clock(current.minute + trip.minutes)}</strong></p>
                <button className="primary" onClick={() => { setProgress(0); setSave(startTrip); }}>Start trip <ArrowRight size={18} /></button>
              </>}
              {traveling && <>
                <div className="route-details"><Bus size={17} /><strong>On the bus</strong><span>{clock(8 * 60 + trip.minutes)} arrival</span></div>
                <progress aria-label="Trip progress" value={progress} max={1} />
                <p className="action-note">Heading to Silverline Casting.</p>
              </>}
              {arrived && <>
                <div className="arrived"><Check size={17} /> Arrived at {clock(current.minute)}</div>
                <p className="action-note">At 9:00, casting calls you in. How will you read the scene?</p>
                <button className="primary" onClick={() => setSave(s => audition(s, 'grounded'))}>Give a grounded read <ChevronRight size={18} /></button>
                <button className="secondary full" onClick={() => setSave(s => audition(s, 'bold'))}>Try a bolder take <ChevronRight size={17} /></button>
              </>}
              {complete && <>
                <div className="arrived"><Sparkles size={17} /> Audition complete</div>
                <p className="action-note">{save.choice === 'grounded'
                  ? 'You kept it understated. The casting director asked you to hold for a callback.'
                  : 'You took a risk. The casting director kept your tape on file for another role.'}</p>
                <button className="secondary full" onClick={() => setSave(initialSave)}>Replay this scenario <ArrowRight size={17} /></button>
              </>}
            </div>
          </div>
        </aside>
      </div>
      <footer>
        <div className="legend"><span><i className="dot" /> You</span><span><i className="line" /> Estimated route</span></div>
        <div className="save-tools">
          <span className="notice" role="status">{message}</span>
          <input type="file" accept=".json,application/json" hidden ref={input} onChange={event => {
            void importSave(event.target.files?.[0]);
            event.target.value = '';
          }} />
          <button className="text-button" onClick={exportSave}><ArrowDownToLine size={15} /> Export save</button>
          <button className="text-button" onClick={() => input.current?.click()}><ArrowUpFromLine size={15} /> Import save</button>
        </div>
      </footer>
    </main>
  </div>;
}

createRoot(document.getElementById('root')!).render(<Game />);
