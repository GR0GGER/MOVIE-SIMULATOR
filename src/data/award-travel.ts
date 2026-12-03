import type { Coordinates } from '../mobility.ts';

type Airport = {
  code: string; name: string; city: string; zone: string; country: string;
  coordinates: Coordinates; terminal: Coordinates; since?: string; until?: string;
};

// Airfield positions from OurAirports. Terminal positions are mapped passenger access points.
export const airports = {
  LAX: { code: 'LAX', name: 'Los Angeles International Airport', city: 'Los Angeles', zone: 'America/Los_Angeles', country: 'US', coordinates: [-118.408, 33.94250], terminal: [-118.41019, 33.94514] },
  JFK: { code: 'JFK', name: 'John F. Kennedy International Airport', city: 'New York City', zone: 'America/New_York', country: 'US', coordinates: [-73.779317, 40.639447], terminal: [-73.78266, 40.64360] },
  SLC: { code: 'SLC', name: 'Salt Lake City International Airport', city: 'Salt Lake City', zone: 'America/Denver', country: 'US', coordinates: [-111.979866, 40.78886], terminal: [-111.98050, 40.78510] },
  YYZ: { code: 'YYZ', name: 'Toronto Pearson International Airport', city: 'Toronto', zone: 'America/Toronto', country: 'CA', coordinates: [-79.629421, 43.675935], terminal: [-79.62187, 43.68096] },
  LHR: { code: 'LHR', name: 'London Heathrow Airport', city: 'London', zone: 'Europe/London', country: 'GB', coordinates: [-0.459909, 51.470748], terminal: [-0.45569, 51.47133] },
  CDG: { code: 'CDG', name: 'Paris Charles de Gaulle Airport', city: 'Paris', zone: 'Europe/Paris', country: 'FR', coordinates: [2.554117, 49.00896], terminal: [2.54967, 49.01453] },
  HAM: { code: 'HAM', name: 'Hamburg Airport', city: 'Hamburg', zone: 'Europe/Berlin', country: 'DE', coordinates: [9.98823, 53.63039], terminal: [10.00651, 53.63009] },
  TXL: { code: 'TXL', name: 'Berlin Tegel Airport', city: 'Berlin', zone: 'Europe/Berlin', country: 'DE', coordinates: [13.28771, 52.55969], terminal: [13.29125, 52.55432], until: '2020-11-08' },
  BER: { code: 'BER', name: 'Berlin Brandenburg Airport', city: 'Berlin', zone: 'Europe/Berlin', country: 'DE', coordinates: [13.502341, 52.361738], terminal: [13.50998, 52.36421], since: '2020-10-31' },
  ZRH: { code: 'ZRH', name: 'Zürich Airport', city: 'Zürich', zone: 'Europe/Zurich', country: 'CH', coordinates: [8.548056, 47.458056], terminal: [8.56103, 47.45136] },
  NCE: { code: 'NCE', name: 'Nice Côte d’Azur Airport', city: 'Nice', zone: 'Europe/Paris', country: 'FR', coordinates: [7.21587, 43.658401], terminal: [7.20605, 43.66108] },
  BCN: { code: 'BCN', name: 'Barcelona–El Prat Airport', city: 'Barcelona', zone: 'Europe/Madrid', country: 'ES', coordinates: [2.07846, 41.2971], terminal: [2.07463, 41.30437] },
  MAD: { code: 'MAD', name: 'Madrid–Barajas Airport', city: 'Madrid', zone: 'Europe/Madrid', country: 'ES', coordinates: [-3.572249, 40.493407], terminal: [-3.56828, 40.46581] },
  EAS: { code: 'EAS', name: 'San Sebastián Airport', city: 'Hondarribia', zone: 'Europe/Madrid', country: 'ES', coordinates: [-1.79061, 43.356499], terminal: [-1.79320, 43.35661] },
  FCO: { code: 'FCO', name: 'Rome Fiumicino Airport', city: 'Rome', zone: 'Europe/Rome', country: 'IT', coordinates: [12.251998, 41.804532], terminal: [12.25125, 41.79307] },
  VCE: { code: 'VCE', name: 'Venice Marco Polo Airport', city: 'Venice', zone: 'Europe/Rome', country: 'IT', coordinates: [12.3519, 45.505299], terminal: [12.33882, 45.50438] },
  PRG: { code: 'PRG', name: 'Prague Ruzyně Airport', city: 'Prague', zone: 'Europe/Prague', country: 'CZ', coordinates: [14.259911, 50.100874], terminal: [14.26975, 50.10758] },
  NRT: { code: 'NRT', name: 'Narita International Airport', city: 'Tokyo', zone: 'Asia/Tokyo', country: 'JP', coordinates: [140.388714, 35.76858], terminal: [140.38653, 35.76522] },
  'kai-tak': { code: 'HKG', name: 'Hong Kong Kai Tak Airport', city: 'Hong Kong', zone: 'Asia/Hong_Kong', country: 'HK', coordinates: [114.198074, 22.320304], terminal: [114.19527, 22.32935], until: '1998-07-05' },
  HKG: { code: 'HKG', name: 'Hong Kong International Airport', city: 'Hong Kong', zone: 'Asia/Hong_Kong', country: 'HK', coordinates: [113.914862, 22.31184], terminal: [113.93565, 22.31556], since: '1998-07-06' },
  TPE: { code: 'TPE', name: 'Taiwan Taoyuan International Airport', city: 'Taipei', zone: 'Asia/Taipei', country: 'TW', coordinates: [121.233002, 25.0777], terminal: [121.23310, 25.08043] },
  PUS: { code: 'PUS', name: 'Gimhae International Airport', city: 'Busan', zone: 'Asia/Seoul', country: 'KR', coordinates: [128.938004, 35.179501], terminal: [128.94932, 35.17277] },
} as const satisfies Record<string, Airport>;

export type AirportId = keyof typeof airports;
export const airportIds = Object.keys(airports) as AirportId[];

type Venue = { name: string; coordinates: Coordinates; airport: AirportId; alternateAirport?: AirportId };

export const awardHosts: Record<string, Venue> = {
  'Santa Monica, USA': { name: 'Santa Monica Civic Auditorium', coordinates: [-118.48994, 34.01003], airport: 'LAX' },
  'Beverly Hills, USA': { name: 'The Beverly Hilton', coordinates: [-118.41378, 34.06583], airport: 'LAX' },
  'New York City, USA': { name: 'Cipriani 42nd Street', coordinates: [-73.97825, 40.75227], airport: 'JFK' },
  'Berlin, Germany': { name: 'Haus der Berliner Festspiele', coordinates: [13.32740, 52.49816], airport: 'BER', alternateAirport: 'TXL' },
  'Park City, USA': { name: 'Eccles Theatre at Park City High School', coordinates: [-111.50128, 40.66469], airport: 'SLC' },
  'Hollywood, USA': { name: 'TCL Chinese Theatre', coordinates: [-118.34098, 34.10158], airport: 'LAX' },
  'London, UK': { name: 'Royal Albert Hall', coordinates: [-0.17743, 51.50102], airport: 'LHR' },
  'Paris, France': { name: 'Olympia', coordinates: [2.32820, 48.87046], airport: 'CDG' },
  'Barcelona, Spain': { name: 'Barcelona International Convention Centre', coordinates: [2.21852, 41.40917], airport: 'BCN' },
  'Pasadena, USA': { name: 'Pasadena Civic Auditorium', coordinates: [-118.14408, 34.14291], airport: 'LAX' },
  'Los Angeles, USA': { name: 'Shrine Auditorium', coordinates: [-118.28147, 34.02391], airport: 'LAX' },
  'Universal City, USA': { name: 'Universal Hilton', coordinates: [-118.35866, 34.13662], airport: 'LAX' },
  'Tokyo, Japan': { name: 'Grand Prince Hotel New Takanawa', coordinates: [139.73177, 35.63009], airport: 'NRT' },
  'Hong Kong, China': { name: 'Hong Kong Cultural Centre', coordinates: [114.16982, 22.29386], airport: 'HKG', alternateAirport: 'kai-tak' },
  'Rome, Italy': { name: 'Cinecittà Studios', coordinates: [12.57452, 41.85200], airport: 'FCO' },
  'Cannes, France': { name: 'Palais des Festivals', coordinates: [7.01870, 43.55056], airport: 'NCE' },
  'Karlovy Vary, Czech Republic': { name: 'Hotel Thermal', coordinates: [12.87532, 50.23005], airport: 'PRG' },
  'Locarno, Switzerland': { name: 'Piazza Grande', coordinates: [8.79672, 46.16939], airport: 'ZRH' },
  'Venice, Italy': { name: 'Palazzo del Cinema, Lido', coordinates: [12.36003, 45.40551], airport: 'VCE' },
  'Toronto, Canada': { name: 'Roy Thomson Hall', coordinates: [-79.38652, 43.64659], airport: 'YYZ' },
  'San Sebastián, Spain': { name: 'Kursaal Congress Centre', coordinates: [-1.97870, 43.32475], airport: 'EAS' },
  'Busan, South Korea': { name: 'Busan Cinema Center', coordinates: [129.12767, 35.17120], airport: 'PUS' },
  'Taipei, Taiwan': { name: 'Taipei Sun Yat-sen Memorial Hall', coordinates: [121.56038, 25.03972], airport: 'TPE' },
};

export function awardVenue(host: string, event: string, year: number): Venue | undefined {
  const venue = awardHosts[host];
  if (!venue) return;
  if (event === 'oscars') return year < 2002 ? awardHosts['Los Angeles, USA']
    : { ...venue, name: year < 2012 ? 'Kodak Theatre' : 'Dolby Theatre', coordinates: [-118.34032, 34.10272] };
  if (event === 'bfi-london') return { ...venue, name: 'BFI Southbank', coordinates: [-0.11588, 51.50693] };
  if (event === 'busan' && year < 2011) return { ...venue, name: 'BIFF Square, Nampo-dong', coordinates: [129.02778, 35.09885] };
  if (host === 'Barcelona, Spain' && year < 2004) return { ...venue, name: 'Palau de la Música Catalana', coordinates: [2.17527, 41.38757] };
  if (host === 'New York City, USA' && year < 1999) return { ...venue, name: 'Radio City Music Hall', coordinates: [-73.98017, 40.76012] };
  if (host === 'Hollywood, USA' && year < 2013) return { ...venue, name: "Grauman’s Chinese Theatre" };
  return venue;
}
