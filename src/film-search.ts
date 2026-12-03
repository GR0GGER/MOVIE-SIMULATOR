import type { Career } from './career.ts';
import { roles, type Role } from './career-data.ts';
import { day } from './game-calendar.ts';
import { castingPeriod } from './movie-production.ts';

type HistoricalRole = Role & { historical: NonNullable<Role['historical']> };
export type FilmListing = { imdb: string; title: string; release: string; roles: HistoricalRole[] };
const catalog = new Map<string, FilmListing>();
for (const role of roles) {
  if (!role.historical) continue;
  const { imdb, release } = role.historical;
  const film = catalog.get(imdb) ?? { imdb, title: role.production, release, roles: [] };
  film.roles.push(role as HistoricalRole);
  catalog.set(imdb, film);
}
export const filmCount = catalog.size;

function searchable(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function castingStatus(c: Career, role: Role) {
  const offset = Math.floor(c.minute / day);
  const [opens, closes] = castingPeriod(role, c.year);
  if (offset > closes) return 'Closed';
  if (offset < opens) return 'Upcoming';
  return role.city && role.city !== c.city ? 'Open in another city' : 'Open in your city';
}

export function searchFilms(c: Career, query: string, localOnly = false) {
  const words = searchable(query).split(' ').filter(Boolean);
  return [...catalog.values()].flatMap(film => {
    const haystack = searchable(`${film.title} ${film.imdb} ${film.release.slice(0, 4)}`);
    if (words.some(word => !haystack.includes(word))) return [];
    const statuses = film.roles.map(role => castingStatus(c, role));
    const rank = statuses.includes('Open in your city') ? 0
      : statuses.includes('Open in another city') ? 1
      : statuses.includes('Upcoming') ? 2 : 3;
    if (localOnly && rank !== 0) return [];
    return [{ film, rank }];
  }).sort((a, b) => a.rank - b.rank || a.film.title.localeCompare(b.film.title)).map(result => result.film);
}
