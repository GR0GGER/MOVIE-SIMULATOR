import { hungerAppointmentMessage, isTooHungry } from './career-access.ts';
import { awardEdition, awardInvitations, awardName, respondToAward } from './awards.ts';
import { airportAt, displayAirportTime, nearestAirport } from './air-travel.ts';
import { awardAttendance, awardKey, awardTravelDetails, awardTravelStep, recommendedGroundStop } from './award-journey.ts';
import { airports, type AirportId } from './data/award-travel.ts';
import { sameDestination, type Coordinates } from './mobility.ts';
import { dated, roleById, startActivity, type Career } from './career.ts';

type Props = {
  career: Career;
  update: (action: (career: Career) => Career) => void;
  openCalendar: (minute: number) => void;
  planGround: (point: Coordinates) => void;
  planFlight: (airport: AirportId) => void;
  takeFerry: () => void;
  planHome: () => void;
};

export function AwardsView({ career, update, openCalendar, planGround, planFlight, takeFerry, planHome }: Props) {
  const invitations = awardInvitations(career);
  const confirmed = career.awardEntries.flatMap(entry => {
    const edition = entry.accepted && awardEdition(career.year, entry.event, entry.year);
    return edition ? [{ ...edition, role: entry.role }] : [];
  }).sort((a, b) => a.start - b.start);
  const busy = !!(career.activity || career.journey);

  const nearest = nearestAirport(career);
  const atAirport = airportAt(career.location);
  const home = career.city === 'los-angeles' ? 'LAX' : 'JFK';
  const airportTarget = recommendedGroundStop(career, nearest);
  return <section aria-label="Awards and festivals">
    <h2>Awards and festivals</h2>
    <p className="action-note">Eligible work can earn a simulated nomination, honor, or festival selection. Confirm participation to add an event to your Calendar.</p>
    <div className="location-options">
      {!atAirport && <button className="secondary" disabled={busy} onClick={() => sameDestination(career.location, airportTarget)
        ? takeFerry() : planGround(airportTarget)}>Plan trip to {airports[nearest].code}</button>}
      {atAirport && atAirport !== home && <button className="secondary" disabled={busy} onClick={() => planFlight(home)}>Find flights home</button>}
      {atAirport === home && <button className="secondary" disabled={busy} onClick={planHome}>Plan trip home</button>}
    </div>
    {!invitations.length && !confirmed.length && <p className="action-note">No awards or festival invitations yet.</p>}
    <div className="listing-list">{[...invitations, ...confirmed].map(({ event, year, start, end, role }) => {
      const accepted = confirmed.some(entry => entry.event.id === event.id && entry.year === year);
      const credit = role ? roleById(role)?.production : null;
      const participation = event.kind === 'festival' ? 'Official selection' : event.kind === 'honorary' ? 'Honoree' : 'Nominee';
      const trip = accepted && awardTravelDetails(career, { event: event.id, year });
      const step = trip && awardTravelStep(career, trip);
      const entry = career.awardEntries.find(item => item.event === event.id && item.year === year);
      const session = entry && awardAttendance(career, awardKey(entry));
      const travelling = trip && career.minute <= trip.lastEntry && entry?.attendedAt === undefined;
      return <article className="listing" key={`${event.id}:${year}`}>
        <h3>{awardName(event, year)}</h3>
        <small>{dated(career.year, start)}{end !== start && ` – ${dated(career.year, end)}`} · {event.location}</small>
        <small>{participation}{credit && ` · ${credit}`}{event.approximate && ' · Approximate date'}
          {accepted && (entry?.attendedAt !== undefined ? ' · Attended' : trip && career.minute > trip.lastEntry ? ' · Missed' : ' · Participation confirmed')}</small>
        {trip && <small>{trip.venue.name} · Serving airport {airports[trip.airport].code} · {event.kind === 'festival'
          ? 'Festival admission 10:00–22:00 local' : `Doors ${displayAirportTime(career, trip.airport, trip.firstDoors)} local`}</small>}
        {step && travelling && <div className="location-options">
          {step.kind === 'ground' && <button className="primary" disabled={busy} onClick={() => planGround(step.target)}>Plan trip to {step.label}</button>}
          {step.kind === 'flight' && <button className="primary" disabled={busy}
            onClick={() => planFlight(step.target)}>Find flights to {airports[step.target].code}</button>}
          {step.kind === 'ferry' && <button className="primary" disabled={busy || career.cash < 2900} onClick={takeFerry}>Board the lagoon ferry · $29</button>}
          {step.kind === 'venue' && <button className="primary" disabled={busy || !session}
            onClick={() => update(c => startActivity(c, 'awardCeremony', { role: awardKey(entry!) }))}>Check in and attend</button>}
        </div>}
        {step && travelling && step.kind === 'venue' && !session && <p className="action-note">{isTooHungry(career) ? hungerAppointmentMessage : 'You are at the venue. Check in during local admission hours if your schedule is clear.'}</p>}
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
