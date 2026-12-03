import { expandedStarts, type ExpandedCityId } from './data/starter-cities.ts';
import { historicalSlate } from './data/historical-slate.ts';
import type { CityId } from './cities.ts';

export const companies = [
  { id: 'warner', name: 'Warner Bros.', office: 'Burbank, California', department: 'Studio casting', contact: 'Studio switchboard', projects: 'Feature development and studio casting', upcoming: 'Adventure feature (working title)' },
  { id: 'universal', name: 'Universal Pictures', office: 'Universal City, California', department: 'Feature casting', contact: 'Studio switchboard', projects: 'Features in development', upcoming: 'No public slate' },
  { id: 'paramount', name: 'Paramount Pictures', office: 'Hollywood, California', department: 'Feature casting', contact: 'Studio switchboard', projects: 'Feature and television development', upcoming: 'No public slate' },
  { id: 'columbia', name: 'Columbia Pictures', office: 'Culver City, California', department: 'Feature casting', contact: 'Studio switchboard', projects: 'Feature development', upcoming: 'No public slate' },
  { id: 'fox', name: '20th Century Fox', office: 'Century City, California', department: 'Studio casting', contact: 'Studio switchboard', projects: 'Features in development', upcoming: 'Studio comedy (working title)' },
  { id: 'disney', name: 'Walt Disney Pictures', office: 'Burbank, California', department: 'Animation casting', contact: 'Studio switchboard', projects: 'Family features and animation', upcoming: 'No public slate' },
  { id: 'dreamworks', name: 'DreamWorks', office: 'Los Angeles, California', department: 'Development office', contact: 'Studio switchboard', projects: 'Early feature development', upcoming: 'No public slate' },
  { id: 'miramax', name: 'Miramax', office: 'New York City, New York', department: 'Independent feature casting', contact: 'Production office', projects: 'Independent features', upcoming: 'Independent drama (working title)' },
  { id: 'mgm', name: 'Metro-Goldwyn-Mayer', office: 'Los Angeles, California', department: 'Feature casting', contact: 'Studio switchboard', projects: 'Feature development', upcoming: 'No public slate' },
  { id: 'indie', name: 'Second Reel Productions', office: 'Los Angeles and New York City', department: 'Local casting office', contact: 'Listed casting desk', projects: 'Microbudget features, student films and theatre', upcoming: 'Local filmmakers’ showcase' },
  { id: 'new-line', name: 'New Line Cinema', office: 'U.S. distribution', department: 'Simulated local casting', contact: 'Casting directory', projects: 'Catalog film listings', upcoming: 'See the film catalog' },
  { id: 'lionsgate', name: 'Lionsgate', office: 'U.S. distribution', department: 'Simulated local casting', contact: 'Casting directory', projects: 'Catalog film listings', upcoming: 'See the film catalog' },
  { id: 'focus', name: 'Focus Features', office: 'U.S. distribution', department: 'Simulated local casting', contact: 'Casting directory', projects: 'Catalog film listings', upcoming: 'See the film catalog' },
  { id: 'usa-films', name: 'USA Films', office: 'U.S. distribution', department: 'Simulated local casting', contact: 'Casting directory', projects: 'Catalog film listings', upcoming: 'See the film catalog' },
  { id: 'newmarket', name: 'Newmarket Films', office: 'U.S. distribution', department: 'Simulated local casting', contact: 'Casting directory', projects: 'Catalog film listings', upcoming: 'See the film catalog' },
  { id: 'gramercy', name: 'Gramercy Pictures', office: 'U.S. distribution', department: 'Simulated local casting', contact: 'Casting directory', projects: 'Catalog film listings', upcoming: 'See the film catalog' },
] as const;

export const channels = {
  call: 'Call casting', mail: 'Mail portfolio', email: 'Send email', online: 'Apply online',
  registration: 'Register with casting', agent: 'Submit through agent',
} as const;
export type Channel = keyof typeof channels;
type Access = 'public' | 'agent' | 'invite';
export type Role = {
  id: string; company: typeof companies[number]['id']; production: string; role: string;
  channel: Channel; access: Access; opens: number; closes: number; reply: number;
  tier?: number; pay?: number; resumeMin?: number; cancelDaysBeforeFilming?: number;
  historical?: { imdb: string; release: string; castingLead: [number, number] };
  city?: CityId; openCall?: boolean; requirements?: string; source?: string;
};

const localOpenCalls: Role[] = (Object.keys(expandedStarts) as ExpandedCityId[]).map(city => ({
  id: `first-takes-${city}`, company: 'indie', production: `First Takes in ${expandedStarts[city].name}`,
  role: 'Day player · Local independent short', channel: 'call', access: 'public',
  opens: 0, closes: 14, reply: 0, city, openCall: true, source: 'Industry directory',
}));

export const roles: readonly Role[] = [
  { id: 'last-take', company: 'indie', production: 'After the Last Take', role: 'Day player · One speaking scene', channel: 'call', access: 'public', opens: 0, closes: 8, reply: 1, city: 'los-angeles', source: 'Industry directory' },
  { id: 'third-floor', company: 'indie', production: 'The Third Floor', role: 'Day player · One speaking scene', channel: 'call', access: 'public', opens: 0, closes: 8, reply: 1, city: 'new-york', source: 'Industry directory' },
  { id: 'night-shift', company: 'indie', production: 'Night Shift', role: 'Background performer', channel: 'registration', access: 'public', opens: 0, closes: 4, reply: 0, openCall: true, source: 'Casting bulletin' },
  { id: 'winter-light', company: 'indie', production: 'Winter Light', role: 'Day player · Neighbour', channel: 'email',
    access: 'public', opens: 3, closes: 18, reply: 2, cancelDaysBeforeFilming: 2, source: 'Casting bulletin' },
  { id: 'student', company: 'indie', production: 'A Scene Between Stops', role: 'Student short · Supporting', channel: 'email', access: 'public', opens: 1, closes: 10, reply: 2, source: 'Casting bulletin' },
  { id: 'theatre', company: 'indie', production: 'Seats in the Dark', role: 'Community theatre · Open call', channel: 'call', access: 'public', opens: 0, closes: 6, reply: 0, openCall: true, source: 'Casting bulletin' },
  { id: 'jerry-maguire', company: 'columbia', production: 'Jerry Maguire', role: 'Background performer · Office scene', channel: 'mail', access: 'public', opens: 0, closes: 0, reply: 3, requirements: 'Headshot and résumé', city: 'los-angeles', historical: { imdb: 'tt0116695', release: '1996-12-13', castingLead: [320, 250] } },
  { id: 'scream', company: 'miramax', production: 'Scream', role: 'Supporting role · Open call', channel: 'call', access: 'public', opens: 0, closes: 0, reply: 0, openCall: true, city: 'los-angeles', historical: { imdb: 'tt0117571', release: '1996-12-20', castingLead: [305, 255] } },
  { id: 'ransom', company: 'disney', production: 'Ransom', role: 'Background performer', channel: 'registration', access: 'public', opens: 0, closes: 0, reply: 2, city: 'new-york', historical: { imdb: 'tt0117438', release: '1996-11-08', castingLead: [280, 210] } },
  { id: 'men-in-black', tier: 3, pay: 72000, company: 'columbia', production: 'Men in Black', role: 'Uncredited speaking role', channel: 'agent', access: 'agent', opens: 0, closes: 0, reply: 4, city: 'new-york', requirements: 'Two professional credits', historical: { imdb: 'tt0119654', release: '1997-07-02', castingLead: [530, 380] } },
  { id: 'what-women-want', company: 'paramount', production: 'What Women Want', role: 'Background performer · Office scene', channel: 'registration', access: 'public', opens: 0, closes: 0, reply: 2, city: 'los-angeles', historical: { imdb: 'tt0207201', release: '2000-12-15', castingLead: [300, 240] } },
  { id: 'miss-congeniality', company: 'warner', production: 'Miss Congeniality', role: 'Day player · Screen test', channel: 'mail', access: 'public', opens: 0, closes: 0, reply: 3, city: 'new-york', requirements: 'Headshot and résumé', historical: { imdb: 'tt0212346', release: '2000-12-22', castingLead: [310, 245] } },
  { id: 'legally-blonde', company: 'mgm', production: 'Legally Blonde', role: 'Day player', channel: 'online', access: 'public', opens: 0, closes: 0, reply: 2, city: 'los-angeles', requirements: 'Résumé', historical: { imdb: 'tt0250494', release: '2001-07-13', castingLead: [295, 245] } },
  { id: 'serendipity', company: 'miramax', production: 'Serendipity', role: 'Background performer', channel: 'email', access: 'public', opens: 0, closes: 0, reply: 2, city: 'new-york', historical: { imdb: 'tt0240890', release: '2001-10-05', castingLead: [450, 385] } },
  { id: 'indie-stunt', tier: 2, pay: 38000, company: 'indie', production: 'Broken Signal', role: 'Stunt performer', channel: 'agent', access: 'agent', opens: 5, closes: 90, reply: 5, requirements: 'Acting training and headshot' },
  { id: 'indie-voice', tier: 2, pay: 28000, company: 'indie', production: 'Moon in the Attic', role: 'Voice acting', channel: 'agent', access: 'agent', opens: 10, closes: 90, reply: 3, requirements: 'A demo reel' },
  { id: 'local-commercial', tier: 1, pay: 24000, company: 'indie', production: 'The Corner Store', role: 'Commercial · Day player', channel: 'agent', access: 'agent', opens: 0, closes: 100, reply: 1 },
  { id: 'studio-tv', tier: 3, pay: 65000, company: 'paramount', production: 'City Line', role: 'Television · Guest role', channel: 'agent', access: 'agent', opens: 7, closes: 180, reply: 3, requirements: 'Two professional credits' },
  { id: 'studio-prestige', tier: 4, pay: 120000, company: 'warner', production: 'The Last Crossing', role: 'Studio feature · Supporting role', channel: 'agent', access: 'agent', opens: 14, closes: 180, reply: 3, requirements: 'Two professional credits' },
  { id: 'elite-exclusive', tier: 5, pay: 220000, company: 'universal', production: 'Westbound', role: 'Exclusive feature · Supporting role', channel: 'agent', access: 'agent', opens: 21, closes: 180, reply: 4, requirements: 'Two professional credits' },
  { id: 'bring-it-on-agent', company: 'universal', production: 'Bring It On', role: 'Background performer · Competition audience', channel: 'agent', access: 'agent', tier: 1, resumeMin: 10, opens: 0, closes: 0, reply: 2, city: 'los-angeles', historical: { imdb: 'tt0204946', release: '2000-08-25', castingLead: [245, 165] } },
  { id: 'coyote-ugly-agent', company: 'disney', production: 'Coyote Ugly', role: 'Background performer · Street scene', channel: 'agent', access: 'agent', tier: 1, resumeMin: 10, opens: 0, closes: 0, reply: 2, city: 'new-york', historical: { imdb: 'tt0200550', release: '2000-08-04', castingLead: [245, 180] } },
  { id: 'autumn-new-york-agent', company: 'mgm', production: 'Autumn in New York', role: 'Small speaking role', channel: 'agent', access: 'agent', tier: 2, resumeMin: 30, opens: 0, closes: 0, reply: 3, city: 'new-york', historical: { imdb: 'tt0174480', release: '2000-08-11', castingLead: [255, 190] } },
  { id: 'what-women-want-agent', company: 'paramount', production: 'What Women Want', role: 'Day player · Office scene', channel: 'agent', access: 'agent', tier: 2, resumeMin: 32, opens: 0, closes: 0, reply: 2, city: 'los-angeles', historical: { imdb: 'tt0207201', release: '2000-12-15', castingLead: [320, 240] } },
  { id: 'legally-blonde-agent', company: 'mgm', production: 'Legally Blonde', role: 'Supporting role · Campus scene', channel: 'agent', access: 'agent', tier: 3, resumeMin: 54, opens: 0, closes: 0, reply: 3, city: 'los-angeles', historical: { imdb: 'tt0250494', release: '2001-07-13', castingLead: [320, 235] } },
  { id: 'zoolander-agent', company: 'paramount', production: 'Zoolander', role: 'Featured role · Fashion event', channel: 'agent', access: 'agent', tier: 4, resumeMin: 73, opens: 0, closes: 0, reply: 3, city: 'new-york', historical: { imdb: 'tt0196229', release: '2001-09-28', castingLead: [430, 325] } },
  { id: 'oceans-eleven-agent', company: 'warner', production: "Ocean’s Eleven", role: 'Exclusive supporting-role audition', channel: 'agent', access: 'agent', tier: 5, resumeMin: 88, opens: 0, closes: 0, reply: 4, city: 'los-angeles', historical: { imdb: 'tt0240772', release: '2001-12-07', castingLead: [475, 330] } },
  { id: 'indie-direct', company: 'indie', production: 'Over the Water', role: 'Direct casting offer', channel: 'call', access: 'invite', opens: 8, closes: 180, reply: 0, requirements: 'Established reputation' },
  ...localOpenCalls,
  ...historicalSlate,
];

export const devices = {
  basic: { title: 'Entry-level mobile', features: 'Calls, contact list and calendar', cost: 0 },
  computer: { title: 'Used home computer', features: 'Dial-up research, email and web applications from home', cost: 18000 },
  mobile: { title: 'WAP handset', features: 'Calls, SMS and limited browsing', cost: 9500 },
} as const;
