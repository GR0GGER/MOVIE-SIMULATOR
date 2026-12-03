import { useMemo, useState, type ReactNode } from 'react';
import { agencyTier } from './representation.ts';
import { castingDates, type Career } from './career.ts';
import type { Role } from './career-data.ts';
import { cities } from './cities.ts';
import { day } from './game-calendar.ts';
import { castingStatus, filmCount, searchFilms } from './film-search.ts';

const pageSize = 10;

export function FilmSearch({ career, listing }: { career: Career; listing: (role: Role) => ReactNode }) {
  const [query, setQuery] = useState('');
  const [localOnly, setLocalOnly] = useState(false);
  const [page, setPage] = useState(0);
  const gameDay = Math.floor(career.minute / day);
  const results = useMemo(() => searchFilms(career, query, localOnly), [career.year, career.city, gameDay, query, localOnly]);
  const currentPage = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1));
  return <section className="location-service" aria-label="Film casting search">
    <h3>Film casting search</h3>
    <p className="action-note">{filmCount} IMDb-linked films. Casting windows, roles and locations are simulated.</p>
    <label className="field">Search films
      <input type="search" value={query} placeholder="Title, release year or IMDb ID" onChange={event => {
        setQuery(event.target.value); setPage(0);
      }} />
    </label>
    <label><input type="checkbox" checked={localOnly} onChange={event => {
      setLocalOnly(event.target.checked); setPage(0);
    }} /> Casting in my city only</label>
    {!career.researched && <p className="action-note">Use Research casting listings to unlock public applications.</p>}
    <p className="action-note" role="status">{results.length === 0 ? 'No matching films.' : `${results.length} matching ${results.length === 1 ? 'film' : 'films'}`}</p>
    <div className="listing-list">{results.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map(film => (
      <article className="listing" key={film.imdb}>
        <strong>{film.title}</strong>
        <small>Catalog release {film.release} · <a href={`https://www.imdb.com/title/${film.imdb}/`} target="_blank" rel="noreferrer">View title on IMDb</a></small>
        {film.roles.map(role => {
          const status = castingStatus(career, role);
          const restricted = role.access === 'agent' && agencyTier(career) < (role.tier ?? 1);
          return <div key={role.id} className="film-search-role">
            <small><b>{status}</b> · {role.role}{role.city && ` · ${cities[role.city].name}`}</small>
            <small>{castingDates(role, career.year)} · {role.access === 'agent' ? `Agent tier ${role.tier ?? 1} required` : 'Public listing'}</small>
            {status === 'Open in your city' && !restricted && (career.researched || role.access === 'agent') &&
              <details><summary>Application details</summary>{listing(role)}</details>}
          </div>;
        })}
      </article>
    ))}</div>
    {results.length > pageSize && <div className="location-options">
      <button className="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous results</button>
      <button className="secondary" disabled={(currentPage + 1) * pageSize >= results.length} onClick={() => setPage(currentPage + 1)}>Next results</button>
    </div>}
  </section>;
}
