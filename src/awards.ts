import type { Career, Year } from './career.ts';
import { roles } from './career-data.ts';
import { day, gameDate, minuteOn, type FinancialEvent } from './game-calendar.ts';
import { isMovie, productionSchedule } from './movie-production.ts';
import { roleScale } from './production-work.ts';

type Kind = 'film' | 'festival' | 'independent' | 'international' | 'television' | 'stage' | 'breakthrough' | 'honorary' | 'audience';
type DatePair = readonly [month: number, date: number];
type Event = {
  id: string; name: string; location: string; since: number; kind: Kind; start: DatePair;
  end?: DatePair; until?: number; approximate?: boolean; skipped?: number[];
};

export const awardEvents = [
  { id: 'critics-choice', name: 'Critics Choice Awards', location: 'Santa Monica, USA', since: 1996, kind: 'film', start: [1, 4] },
  { id: 'demille', name: 'Cecil B. DeMille Award', location: 'Beverly Hills, USA', since: 1952, kind: 'honorary', start: [1, 6], skipped: [1976, 2008, 2022, 2024] },
  { id: 'golden-globes', name: 'Golden Globe Awards', location: 'Beverly Hills, USA', since: 1944, kind: 'film', start: [1, 11] },
  { id: 'nbr', name: 'National Board of Review Awards', location: 'New York City, USA', since: 1929, kind: 'film', start: [1, 13] },
  { id: 'european-film', name: 'European Film Awards', location: 'Berlin, Germany', since: 1988, kind: 'international', start: [1, 17] },
  { id: 'sundance', name: 'Sundance Film Festival', location: 'Park City, USA', since: 1978, kind: 'festival', start: [1, 22], end: [2, 1] },
  { id: 'berlinale', name: 'Berlinale', location: 'Berlin, Germany', since: 1951, kind: 'festival', start: [2, 12], end: [2, 22] },
  { id: 'spirit', name: 'Independent Spirit Awards', location: 'Hollywood, USA', since: 1986, kind: 'independent', start: [2, 15] },
  { id: 'shooting-stars', name: 'European Shooting Stars', location: 'Berlin, Germany', since: 1998, kind: 'breakthrough', start: [2, 16] },
  { id: 'bafta', name: 'BAFTA Film Awards', location: 'London, UK', since: 1949, kind: 'film', start: [2, 22] },
  { id: 'bafta-rising-star', name: 'BAFTA Rising Star Award', location: 'London, UK', since: 2006, kind: 'breakthrough', start: [2, 22] },
  { id: 'cesar', name: 'César Awards', location: 'Paris, France', since: 1976, kind: 'international', start: [2, 26] },
  { id: 'goya', name: 'Goya Awards', location: 'Barcelona, Spain', since: 1987, kind: 'international', start: [2, 28] },
  { id: 'naacp', name: 'NAACP Image Awards', location: 'Pasadena, USA', since: 1967, kind: 'film', start: [2, 28] },
  { id: 'sag', name: 'Screen Actors Guild Awards', location: 'Los Angeles, USA', since: 1995, kind: 'film', start: [3, 1] },
  { id: 'saturn', name: 'Saturn Awards', location: 'Universal City, USA', since: 1973, kind: 'film', start: [3, 8] },
  { id: 'japan-academy', name: 'Japan Academy Film Prize', location: 'Tokyo, Japan', since: 1978, kind: 'international', start: [3, 13] },
  { id: 'asian-film', name: 'Asian Film Awards', location: 'Hong Kong, China', since: 2007, kind: 'international', start: [3, 15] },
  { id: 'oscars', name: 'Academy Awards (Oscars)', location: 'Hollywood, USA', since: 1929, kind: 'film', start: [3, 15] },
  { id: 'afi-life', name: 'AFI Life Achievement Award', location: 'Hollywood, USA', since: 1973, kind: 'honorary', start: [4, 18], skipped: [2020, 2021] },
  { id: 'hong-kong-film', name: 'Hong Kong Film Awards', location: 'Hong Kong, China', since: 1982, kind: 'international', start: [4, 19] },
  { id: 'david', name: 'David di Donatello Awards', location: 'Rome, Italy', since: 1956, kind: 'international', start: [5, 6] },
  { id: 'cannes', name: 'Cannes Film Festival', location: 'Cannes, France', since: 1946, kind: 'festival', start: [5, 12], end: [5, 23], skipped: [1948, 1950, 2020] },
  { id: 'lola', name: 'German Film Awards (Lola)', location: 'Berlin, Germany', since: 1951, kind: 'international', start: [5, 29] },
  { id: 'gotham-tv', name: 'Gotham Television Awards', location: 'New York City, USA', since: 2024, kind: 'television', start: [6, 1] },
  { id: 'tribeca', name: 'Tribeca Film Festival', location: 'New York City, USA', since: 2002, kind: 'festival', start: [6, 3], end: [6, 14] },
  { id: 'tonys', name: 'Tony Awards', location: 'New York City, USA', since: 1947, kind: 'stage', start: [6, 7] },
  { id: 'karlovy-vary', name: 'Karlovy Vary International Film Festival', location: 'Karlovy Vary, Czech Republic', since: 1946, kind: 'festival', start: [7, 3], end: [7, 11], skipped: [2020] },
  { id: 'locarno', name: 'Locarno Film Festival', location: 'Locarno, Switzerland', since: 1946, kind: 'festival', start: [8, 5], end: [8, 15], skipped: [2020] },
  { id: 'young-artist', name: 'Young Artist Academy Awards', location: 'Los Angeles, USA', since: 1979, kind: 'breakthrough', start: [8, 16], approximate: true },
  { id: 'venice', name: 'Venice International Film Festival', location: 'Venice, Italy', since: 1932, kind: 'festival', start: [9, 2], end: [9, 12] },
  { id: 'tiff', name: 'Toronto International Film Festival', location: 'Toronto, Canada', since: 1976, kind: 'festival', start: [9, 10], end: [9, 20] },
  { id: 'primetime-emmys', name: 'Primetime Emmy Awards', location: 'Los Angeles, USA', since: 1949, kind: 'television', start: [9, 14] },
  { id: 'san-sebastian', name: 'San Sebastián International Film Festival', location: 'San Sebastián, Spain', since: 1953, kind: 'festival', start: [9, 18], end: [9, 26] },
  { id: 'busan', name: 'Busan International Film Festival', location: 'Busan, South Korea', since: 1996, kind: 'festival', start: [10, 6], end: [10, 15] },
  { id: 'bfi-london', name: 'BFI London Film Festival', location: 'London, UK', since: 1957, kind: 'festival', start: [10, 7], end: [10, 18] },
  { id: 'kids-choice', name: "Nickelodeon Kids' Choice Awards", location: 'Los Angeles, USA', since: 1988, kind: 'audience', start: [11, 14] },
  { id: 'governors', name: 'Governors Awards (Honorary Oscars)', location: 'Hollywood, USA', since: 2009, kind: 'honorary', start: [11, 15], skipped: [2020] },
  { id: 'golden-horse', name: 'Golden Horse Awards', location: 'Taipei, Taiwan', since: 1962, kind: 'international', start: [11, 22] },
  { id: 'international-emmys', name: 'International Emmy Awards', location: 'New York City, USA', since: 1973, kind: 'television', start: [11, 23] },
  { id: 'gotham-film', name: 'Gotham Film Awards', location: 'New York City, USA', since: 1991, kind: 'independent', start: [11, 30] },
  { id: 'gotham-breakthrough', name: 'Gotham Breakthrough Performer Award', location: 'New York City, USA', since: 1998, kind: 'breakthrough', start: [11, 30] },
  { id: 'mtv', name: 'MTV Movie & TV Awards', location: 'Los Angeles, USA', since: 1992, until: 2023, kind: 'audience', start: [5, 24], approximate: true, skipped: [2020] },
  { id: 'teen-choice', name: 'Teen Choice Awards', location: 'Los Angeles, USA', since: 1999, until: 2019, kind: 'audience', start: [8, 1], approximate: true },
  { id: 'peoples-choice', name: "People's Choice Awards", location: 'Los Angeles, USA', since: 1975, until: 2024, kind: 'audience', start: [2, 15], approximate: true },
] satisfies Event[];

export type AwardEntry = { event: string; year: number; role: string | null; accepted: boolean; attendedAt?: number };
const catalog: ReadonlyMap<string, Event> = new Map(awardEvents.map(event => [event.id, event]));
export const awardName = (event: Event, year: number) => event.id === 'sag' && year >= 2026 ? 'Actor Awards' : event.name;

export function awardEdition(startYear: Year, eventId: string, year: number) {
  const event = catalog.get(eventId);
  if (!event || !Number.isInteger(year) || year < event.since || year > (event.until ?? 9999) || event.skipped?.includes(year)) return null;
  const toMinute = ([month, date]: DatePair) => minuteOn(startYear, new Date(Date.UTC(year, month - 1, date)));
  return { event, year, start: toMinute(event.start), end: toMinute(event.end ?? event.start) };
}

function eligibleRole(c: Career, kind: Kind, when: number): string | null | undefined {
  if (kind === 'honorary') return c.portfolio.credits >= 12 && c.standing.fame >= 70 && c.standing.acclaim >= 55 ? null : undefined;
  if (kind === 'stage' || kind === 'television') {
    const role = kind === 'stage' ? 'theatre' : 'studio-tv';
    const recent = c.creditsEarned.some(credit => credit.role === role && credit.minute < when && credit.minute >= when - 450 * day);
    return recent && c.standing.reputation >= 25 ? role : undefined;
  }
  const eligible = c.movieCast.flatMap(cast => {
    const role = roles.find(role => role.id === cast.role);
    if (!role || !isMovie(role) || cast.terminated || !cast.result || !cast.wrappedAt || roleScale(role) === 0) return [];
    const release = productionSchedule(role, c.year, c.minute).at(-1)!.minute;
    if (release > c.minute || release >= when || release < when - 450 * day) return [];
    const { performance, audience, critics } = cast.result;
    const qualifies = kind === 'festival' ? critics >= 65 && performance >= 50
      : kind === 'independent' ? role.company === 'indie' && critics >= 72 && performance >= 60
      : kind === 'international' ? roleScale(role) >= 2 && critics >= 78 && performance >= 68
      : kind === 'breakthrough' ? c.portfolio.credits <= 10 && performance >= 65 && critics >= 65
      : kind === 'audience' ? audience >= 72 && (performance >= 60 || c.standing.fame >= 30)
      : critics >= 76 && performance >= 68;
    return qualifies ? [{ id: role.id, merit: performance + critics }] : [];
  });
  return eligible.sort((a, b) => b.merit - a.merit)[0]?.id;
}

export function awardInvitations(c: Career) {
  const year = gameDate(c.year, c.minute).getUTCFullYear();
  return [year, year + 1].flatMap(editionYear => awardEvents.flatMap(event => {
    const edition = awardEdition(c.year, event.id, editionYear);
    if (!edition || edition.start <= c.minute || edition.start - c.minute > 60 * day
      || c.awardEntries.some(entry => entry.event === event.id && entry.year === editionYear)) return [];
    const role = eligibleRole(c, event.kind, edition.start);
    return role === undefined ? [] : [{ ...edition, role }];
  })).sort((a, b) => a.start - b.start);
}

export function respondToAward(c: Career, event: string, year: number, accepted: boolean): Career {
  if (c.activity || c.journey) return c;
  const prior = c.awardEntries.find(entry => entry.event === event && entry.year === year);
  const edition = awardEdition(c.year, event, year);
  if (!edition || edition.start <= c.minute) return c;
  if (prior) return !accepted && prior.accepted
    ? { ...c, awardEntries: c.awardEntries.map(entry => entry === prior ? { ...entry, accepted: false } : entry) } : c;
  const invitation = awardInvitations(c).find(item => item.event.id === event && item.year === year);
  return invitation ? { ...c, awardEntries: [...c.awardEntries, { event, year, role: invitation.role, accepted }] } : c;
}

export function awardCalendar(c: Career, first: number, last: number): FinancialEvent[] {
  return c.awardEntries.flatMap(entry => {
    const edition = entry.accepted && awardEdition(c.year, entry.event, entry.year);
    if (!edition) return [];
    const { event, start, end, year } = edition;
    const events: FinancialEvent[] = [];
    for (let minute = Math.max(start, first); minute <= end && minute < last; minute += day) {
      events.push({ minute, amount: 0, label: awardName(event, year),
        detail: `${event.location} · ${event.kind === 'festival' ? 'Official selection' : event.kind === 'honorary' ? 'Honoree' : 'Nominee'}${event.approximate ? ' · Approximate date' : ''}${entry.attendedAt === undefined ? '' : ' · Attended'}` });
    }
    return events;
  });
}

export function validAwardEntries(c: Career) {
  return Array.isArray(c.awardEntries) && c.awardEntries.every(entry => entry
    && typeof entry.event === 'string' && awardEdition(c.year, entry.event, entry.year)
    && typeof entry.accepted === 'boolean'
    && (entry.attendedAt === undefined || entry.accepted && Number.isSafeInteger(entry.attendedAt) && entry.attendedAt >= 0 && entry.attendedAt <= c.minute) && (entry.role === null || roles.some(role => role.id === entry.role)))
    && new Set(c.awardEntries.map(entry => `${entry.event}:${entry.year}`)).size === c.awardEntries.length;
}
