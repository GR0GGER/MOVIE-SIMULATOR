import { gymPrice } from './venue-services.ts';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { awardCalendar } from './awards.ts';
import { dated, roleById, type Career } from './career.ts';
import { dateForMonth, day, gameDate, minuteOn, monthKey, monthlyRent, type FinancialEvent } from './game-calendar.ts';
import { isWeekday, shiftEnd, shiftPay, shiftStart } from './day-jobs.ts';
import { isShoot, workPlace, workTypes } from './production-work.ts';
import { actorSchedule } from './movie-production.ts';
import { agencyById, jobById } from './representation.ts';
import { clock, money } from './simulation.ts';

const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function CalendarView({ career, focus, skipping, onSkipToDate }: {
  career: Career; focus?: number; skipping: boolean; onSkipToDate: (minute: number) => void;
}) {
  const now = gameDate(career.year, career.minute);
  const currentMonth = monthKey(now);
  const focused = focus === undefined ? null : gameDate(career.year, focus);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(focused ? monthKey(focused) : null);
  const [selectedDay, setSelectedDay] = useState<number | null>(focused?.getUTCDate() ?? null);
  const month = selectedMonth ?? currentMonth;
  const first = dateForMonth(month);
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const firstMinute = minuteOn(career.year, first);
  const lastMinute = firstMinute + days * day;
  const events: FinancialEvent[] = [
    ...career.ledger.filter(event => event.minute >= firstMinute && event.minute < lastMinute),
    ...awardCalendar(career, firstMinute, lastMinute),
  ];
  if (month > career.rentThrough) events.push({ minute: firstMinute, label: 'Rent due', amount: -monthlyRent(career.city) });
  if (career.gymMembership && career.gymMembership.due >= firstMinute && career.gymMembership.due < lastMinute) {
    events.push({ minute: career.gymMembership.due, label: 'Gym membership renewal', amount: -gymPrice, detail: career.gymMembership.name });
  }
  for (const contract of career.staff) {
    if (contract.renewal === null) continue;
    const job = jobById(contract.job);
    if (!job) continue;
    const firstPay = contract.renewal + Math.max(0, Math.ceil((firstMinute - contract.renewal) / (7 * day))) * 7 * day;
    for (let pay = firstPay; pay < lastMinute; pay += 7 * day) events.push({ minute: pay, label: `${job.name} payday`, amount: -job.wage });
  }
  if (career.dayJob && lastMinute > career.minute) {
    const wage = shiftPay(career, firstMinute);
    const now = career.minute + career.second / 60;
    for (let date = firstMinute; date < lastMinute; date += day) {
      if (date + shiftEnd <= now || !isWeekday(gameDate(career.year, date))) continue;
      if (date + shiftStart < now && career.activity?.id !== 'dayShift') continue;
      events.push({ minute: date + shiftStart, label: 'Day job shift', amount: wage,
        detail: `09:00–17:00 · ${career.dayJob.name} · Paid on completion` });
    }
  }
  for (const cast of career.movieCast) {
    const role = roleById(cast.role);
    if (!role || !cast.contract) continue;
    if (cast.work) {
      const shooting = cast.work.filter(isShoot);
      const finalShoot = shooting.reduce((last, work) => work.when > last.when ? work : last, shooting[0]);
      const pay = cast.contract.pay;
      const net = pay.gross - pay.agent - pay.manager;
      const due = net - Math.round(net * (cast.terms?.advance ?? 0) / 100);
      if (finalShoot && !cast.wrappedAt && !cast.terminated && finalShoot.when + finalShoot.duration >= career.minute
        && finalShoot.when + finalShoot.duration >= firstMinute && finalShoot.when + finalShoot.duration < lastMinute) {
        events.push({ minute: finalShoot.when + finalShoot.duration, label: 'Estimated wrap payment', amount: due, detail: role.production });
      }
      for (const work of cast.work) {
        if (work.when < firstMinute || work.when >= lastMinute) continue;
        events.push({ minute: work.when, label: workTypes[work.kind][0], amount: 0,
          detail: `${role.production} · ${clock(work.when % day)} · ${workPlace(work)} · ${work.status}` });
      }
      continue;
    }
    const { signedAt, pay } = cast.contract;
    for (const stage of actorSchedule(role, career.year, signedAt)) {
      if (stage.minute <= career.minute || stage.minute < firstMinute || stage.minute >= lastMinute) continue;
      events.push({ minute: stage.minute, label: stage.status, detail: role.production,
        amount: stage.status === 'Wrapped' ? pay.gross - pay.agent - pay.manager : 0 });
    }
  }
  if (career.appointment) events.push({ minute: career.appointment.when, label: roleById(career.appointment.role)?.production ?? 'Audition',
    amount: 0, detail: clock(career.appointment.when % day) });
  for (const app of career.representation) {
    if (app.reply > career.minute) events.push({ minute: app.reply, label: `${agencyById(app.agency)?.name ?? 'Representation'} reply`, amount: 0 });
  }
  const picked = Math.min(days, selectedDay ?? (month === currentMonth ? now.getUTCDate() : 1));
  const pickedMinute = firstMinute + (picked - 1) * day;
  const eventsOn = (date: number) => events.filter(event => Math.floor((event.minute - firstMinute) / day) === date - 1);
  const switchMonth = (change: number) => { setSelectedMonth(month + change); setSelectedDay(1); };

  return <section className="calendar-view" aria-label="Monthly calendar">
    <div className="calendar-title">
      <button className="secondary" aria-label="Previous month" onClick={() => switchMonth(-1)}><ChevronLeft size={17} /></button>
      <h2>{monthFormatter.format(first)}</h2>
      <button className="secondary" aria-label="Next month" onClick={() => switchMonth(1)}><ChevronRight size={17} /></button>
    </div>
    <div className="calendar-grid">
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(weekday => <span className="calendar-weekday" key={weekday}>{weekday}</span>)}
      {Array.from({ length: first.getUTCDay() }, (_, i) => <span key={`blank-${i}`} />)}
      {Array.from({ length: days }, (_, i) => {
        const date = i + 1;
        const markers = eventsOn(date);
        return <button aria-pressed={picked === date} aria-current={month === currentMonth && date === now.getUTCDate() ? 'date' : undefined}
          aria-label={`${dated(career.year, firstMinute + i * day)}${markers.length ? `, ${markers.length} events` : ''}`}
          className="calendar-day" key={date} onClick={() => setSelectedDay(date)}>
          {date}{markers.length !== 0 && <span className={markers.some(event => event.amount !== 0 || event.label.includes('Rent')) ? 'calendar-money' : ''}>
            {markers[0].label}{markers.length > 1 && ` +${markers.length - 1}`}</span>}
        </button>;
      })}
    </div>
    <div className="calendar-agenda">
      <h3>{dated(career.year, pickedMinute)}</h3>
      {pickedMinute > career.minute && <div>
        <button className="secondary" disabled={skipping} onClick={() => onSkipToDate(pickedMinute)}>
          Fast-forward to this date · 00:00
        </button>
        <p className="action-note">Time passes normally during the skip. Bills can come due and unattended appointments can be missed.</p>
      </div>}
      {eventsOn(picked).length ? <ul>{eventsOn(picked).map((event, index) =>
        <li key={index}><span>{event.label}{event.detail && ` · ${event.detail}`}</span>{event.amount !== 0 && <strong>{money(event.amount)}</strong>}</li>)}</ul>
        : <p className="action-note">No events on this date.</p>}
    </div>
  </section>;
}
