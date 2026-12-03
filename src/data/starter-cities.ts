import type { AirportId } from './award-travel.ts';

type Point = [number, number];
type Start = {
  name: string; region: string; neighborhood: string; home: Point;
  library: [name: string, address: string, point: Point]; airport: AirportId; alternateAirport?: AirportId;
};

// Homes are fictional shared rooms. Library pins refer to public buildings.
export const expandedStarts = {
  'santa-monica': { name: 'Santa Monica', region: 'California, USA', neighborhood: 'Pico Neighborhood', home: [-118.47565, 34.02071],
    library: ['Santa Monica Main Library', '601 Santa Monica Boulevard', [-118.49336, 34.01935]], airport: 'LAX' },
  'beverly-hills': { name: 'Beverly Hills', region: 'California, USA', neighborhood: 'South Beverly Hills', home: [-118.38955, 34.05973],
    library: ['Beverly Hills Public Library', '444 North Rexford Drive', [-118.39998, 34.07355]], airport: 'LAX' },
  hollywood: { name: 'Hollywood', region: 'California, USA', neighborhood: 'East Hollywood', home: [-118.29986, 34.09126],
    library: ['Cahuenga Branch Library', '4591 Santa Monica Boulevard', [-118.28895, 34.09104]], airport: 'LAX' },
  pasadena: { name: 'Pasadena', region: 'California, USA', neighborhood: 'Northwest Pasadena', home: [-118.15514, 34.16258],
    library: ['Pasadena Central Library', '285 East Walnut Street', [-118.14439, 34.15022]], airport: 'LAX' },
  'universal-city': { name: 'Universal City', region: 'California, USA', neighborhood: 'Cahuenga Pass', home: [-118.35610, 34.12962],
    library: ['Studio City Branch Library', '12511 Moorpark Street', [-118.40667, 34.15023]], airport: 'LAX' },
  'park-city': { name: 'Park City', region: 'Utah, USA', neighborhood: 'Prospector', home: [-111.49182, 40.66517],
    library: ['Park City Library', '1255 Park Avenue', [-111.50471, 40.65130]], airport: 'SLC' },
  toronto: { name: 'Toronto', region: 'Ontario, Canada', neighborhood: 'Parkdale', home: [-79.43943, 43.64048],
    library: ['Parkdale Branch', '1303 Queen Street West', [-79.43219, 43.64182]], airport: 'YYZ' },
  berlin: { name: 'Berlin', region: 'Germany', neighborhood: 'Wedding', home: [13.36209, 52.55207],
    library: ['Schiller-Bibliothek', 'Müllerstraße 147', [13.35788, 52.54532]], airport: 'BER', alternateAirport: 'TXL' },
  hamburg: { name: 'Hamburg', region: 'Germany', neighborhood: 'Veddel', home: [10.01780, 53.52387],
    library: ['Zentralbibliothek Hamburg', 'Hühnerposten 1', [10.01083, 53.54900]], airport: 'HAM' },
  london: { name: 'London', region: 'United Kingdom', neighborhood: 'New Cross', home: [-0.03958, 51.47589],
    library: ['New Cross Learning', '283–285 New Cross Road', [-0.03937, 51.47582]], airport: 'LHR' },
  paris: { name: 'Paris', region: 'France', neighborhood: 'La Goutte d’Or', home: [2.35164, 48.88783],
    library: ['Bibliothèque de la Goutte d’Or', '2–4 rue Fleury', [2.35108, 48.88490]], airport: 'CDG' },
  barcelona: { name: 'Barcelona', region: 'Spain', neighborhood: 'El Raval', home: [2.16934, 41.37709],
    library: ['Biblioteca de Catalunya', 'Carrer de l’Hospital 56', [2.16980, 41.38125]], airport: 'BCN' },
  'san-sebastian': { name: 'San Sebastián', region: 'Spain', neighborhood: 'Egia', home: [-1.97217, 43.31518],
    library: ['Biblioteca Central', 'Alderdi Eder 1', [-1.98411, 43.32055]], airport: 'EAS' },
  cannes: { name: 'Cannes', region: 'France', neighborhood: 'La Bocca', home: [6.98266, 43.54872],
    library: ['Médiathèque Noailles', '1 avenue Jean de Noailles', [7.00035, 43.55210]], airport: 'NCE' },
  rome: { name: 'Rome', region: 'Italy', neighborhood: 'Tor Pignattara', home: [12.53997, 41.87799],
    library: ['Biblioteca Nazionale Centrale di Roma', 'Viale Castro Pretorio 105', [12.51090, 41.90655]], airport: 'FCO' },
  venice: { name: 'Venice', region: 'Italy', neighborhood: 'Mestre', home: [12.23501, 45.48735],
    library: ['Biblioteca Civica VEZ', 'Piazzale Donatori di Sangue 10', [12.23880, 45.49109]], airport: 'VCE' },
  locarno: { name: 'Locarno', region: 'Switzerland', neighborhood: 'Solduno', home: [8.77770, 46.16587],
    library: ['Biblioteca cantonale di Locarno', 'Via Cappuccini 12', [8.79415, 46.17013]], airport: 'ZRH' },
  'karlovy-vary': { name: 'Karlovy Vary', region: 'Czech Republic', neighborhood: 'Rybáře', home: [12.85702, 50.23621],
    library: ['Karlovy Vary Regional Library', 'Závodní 378/84', [12.83356, 50.21939]], airport: 'PRG' },
  tokyo: { name: 'Tokyo', region: 'Japan', neighborhood: 'Minami-Senju', home: [139.80169, 35.73170],
    library: ['Minami-Senju Library', '6-63-1 Minami-Senju, Arakawa', [139.79491, 35.73569]], airport: 'NRT' },
  'hong-kong': { name: 'Hong Kong', region: 'China', neighborhood: 'Sham Shui Po', home: [114.16498, 22.33198],
    library: ['Fa Yuen Street Public Library', '123A Fa Yuen Street, Mong Kok', [114.17095, 22.32206]], airport: 'HKG', alternateAirport: 'kai-tak' },
  taipei: { name: 'Taipei', region: 'Taiwan', neighborhood: 'Wanhua', home: [121.50108, 25.03399],
    library: ['Taipei Public Library Main Branch', '125 Jianguo South Road, Section 2', [121.53824, 25.02969]], airport: 'TPE' },
  busan: { name: 'Busan', region: 'South Korea', neighborhood: 'Choryang-dong', home: [129.03543, 35.11887],
    library: ['Busan Metropolitan Joongang Library', '6 Mangyang-ro 193beon-gil', [129.02418, 35.11107]], airport: 'PUS' },
} satisfies Record<string, Start>;

export type ExpandedCityId = keyof typeof expandedStarts;
