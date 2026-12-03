import { awardEdition, awardInvitations, awardName, respondToAward } from './awards.ts';
import { dated, roleById, type Career } from './career.ts';
import { day } from './game-calendar.ts';

type Props = {
  career: Career;
  update: (action: (career: Career) => Career) => void;
  openCalendar: (minute: number) => void;
};

export function AwardsView({ career, update, openCalendar }: Props) {
  const invitations = awardInvitations(career);
  const confirmed = career.awardEntries.flatMap(entry => {
    const edition = entry.accepted && awardEdition(career.year, entry.event, entry.year);
    return edition ? [{ ...edition, role: entry.role }] : [];
  }).sort((a, b) => a.start - b.start);
  const busy = !!(career.activity || career.journey);

  return <section aria-label="Awards and festivals">
    <h2>Awards and festivals</h2>
    <p className="action-note">Eligible work can earn a simulated nomination, honor, or festival selection. Confirm participation to add an event to your Calendar.</p>
    {!invitations.length && !confirmed.length && <p className="action-note">No awards or festival invitations yet.</p>}
    <div className="listing-list">{[...invitations, ...confirmed].map(({ event, year, start, end, role }) => {
      const accepted = confirmed.some(entry => entry.event.id === event.id && entry.year === year);
      const credit = role ? roleById(role)?.production : null;
      const participation = event.kind === 'festival' ? 'Official selection' : event.kind === 'honorary' ? 'Honoree' : 'Nominee';
      return <article className="listing" key={`${event.id}:${year}`}>
        <h3>{awardName(event, year)}</h3>
        <small>{dated(career.year, start)}{end !== start && ` – ${dated(career.year, end)}`} · {event.location}</small>
        <small>{participation}{credit && ` · ${credit}`}{event.approximate && ' · Approximate date'}
          {accepted && (career.minute >= end + day ? ' · Event ended' : ' · Participation confirmed')}</small>
        <div className="location-options">
          {accepted ? <button className="secondary" onClick={() => openCalendar(start)}>Show in Calendar</button>
            : <button className="primary" disabled={busy}
                onClick={() => update(c => respondToAward(c, event.id, year, true))}>Confirm participation</button>}
          {career.minute < start && <button className="text-button" disabled={busy}
            onClick={() => update(c => respondToAward(c, event.id, year, false))}>{accepted ? 'Withdraw participation' : 'Decline invitation'}</button>}
        </div>
      </article>;
    })}</div>
  </section>;
}
