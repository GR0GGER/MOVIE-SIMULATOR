import { useMemo } from 'react';
import { airportName, displayAirportTime, flightPlan, openAirports, type FlightPlan } from './air-travel.ts';
import { airports, type AirportId } from './data/award-travel.ts';
import type { Career } from './career.ts';
import { money } from './simulation.ts';

export function AirportDesk({ career, from, to, select, depart }: {
  career: Career; from: AirportId; to: AirportId | ''; select: (id: AirportId | '') => void; depart: (id: AirportId) => void;
}) {
  const startedMinute = career.second > 0;
  const quote = useMemo((): FlightPlan | null => to ? flightPlan(career, to) : null,
    [career.year, career.city, career.location, career.minute, startedMinute, to]);
  const options = openAirports(career).filter(id => id !== from);
  const toSelect = to && options.includes(to) ? to : '';
  return <section className="location-service" aria-label="Airport departures">
    <h3>{airportName(career, from)} · {airports[from].code}</h3>
    <p className="action-note">Departures · {displayAirportTime(career, from, career.minute)} local</p>
    <label className="field">Flight destination
      <select value={toSelect} onChange={event => select(event.target.value as AirportId | '')}>
        <option value="">Choose an airport</option>
        {options.map(id => <option value={id} key={id}>{airports[id].city} · {airports[id].code} · {airportName(career, id)}</option>)}
      </select>
    </label>
    {quote && toSelect && <>
      <p>{quote.itinerary.map(id => airports[id].code).join(' → ')} · {quote.itinerary.length === 2 ? 'Nonstop' : `${quote.itinerary.length - 2} connection(s)`} · {money(quote.fare)}</p>
      <p className="action-note">Flight departs {displayAirportTime(career, from, quote.departure)} local. Terminal exit at destination {displayAirportTime(career, toSelect, quote.arrival)} local.</p>
      <p className="action-note">The simulated itinerary includes check-in, security, boarding, connections and arrival processing.</p>
      <button className="primary" disabled={!!career.activity || career.cash < quote.fare}
        onClick={() => depart(toSelect)}>Buy ticket and check in · {money(quote.fare)}</button>
      {career.cash < quote.fare && <p className="action-note">Insufficient funds for this ticket.</p>}
    </>}
    {toSelect && !quote && <p className="action-note">No operating itinerary from this airport for the selected destination.</p>}
  </section>;
}
