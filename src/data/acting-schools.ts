import type { CityId } from '../cities.ts';
import type { Coordinates } from '../mobility.ts';

type School = { name: string; address: string; coordinates: Coordinates };
const hollywood = { name: 'American Academy of Dramatic Arts · Los Angeles', address: '1336 North La Brea Avenue, Hollywood', coordinates: [-118.34336, 34.09584] } satisfies School;

// Real institutions and campus reference pins. Classes, fees and opening hours are simulated.
export const actingSchools: Record<CityId, School> = {
  'los-angeles': hollywood, hollywood, 'universal-city': hollywood,
  'new-york': { name: 'American Academy of Dramatic Arts · New York', address: '120 Madison Avenue, Manhattan', coordinates: [-73.98470, 40.74522] },
  'santa-monica': { name: 'Santa Monica College · Theatre Arts', address: '1900 Pico Boulevard, Santa Monica', coordinates: [-118.47012, 34.01996] },
  'beverly-hills': { name: 'UCLA School of Theater, Film and Television', address: 'Macgowan Hall, UCLA', coordinates: [-118.43940, 34.07590] },
  pasadena: { name: 'Pasadena City College · Theater Arts', address: '1570 East Colorado Boulevard, Pasadena', coordinates: [-118.12238, 34.14397] },
  'park-city': { name: 'University of Utah · Department of Theatre', address: '240 South 1500 East, Salt Lake City', coordinates: [-111.84602, 40.76378] },
  toronto: { name: 'Toronto Metropolitan University · School of Performance', address: '20 Dundas Street West, Toronto', coordinates: [-79.38158, 43.65609] },
  berlin: { name: 'Hochschule für Schauspielkunst Ernst Busch', address: 'Zinnowitzer Straße 11, Berlin', coordinates: [13.38500, 52.53140] },
  hamburg: { name: 'Hochschule für Musik und Theater Hamburg', address: 'Harvestehuder Weg 12, Hamburg', coordinates: [9.99688, 53.57118] },
  london: { name: 'Royal Academy of Dramatic Art', address: '62–64 Gower Street, London', coordinates: [-0.13114, 51.52088] },
  paris: { name: 'Conservatoire national supérieur d’art dramatique', address: '2 bis rue du Conservatoire, Paris', coordinates: [2.34701, 48.87206] },
  barcelona: { name: 'Institut del Teatre', address: 'Plaça de Margarida Xirgu, Barcelona', coordinates: [2.15592, 41.37126] },
  'san-sebastian': { name: 'Dantzerti · Dramatic Art', address: 'Ibarrekolanda plaza, Bilbao', coordinates: [-2.95771, 43.27396] },
  cannes: { name: 'École régionale d’acteurs de Cannes et Marseille', address: '68 avenue du Petit Juas, Cannes', coordinates: [7.01473, 43.56013] },
  rome: { name: 'Accademia Nazionale d’Arte Drammatica Silvio d’Amico', address: 'Via Vincenzo Bellini 16, Rome', coordinates: [12.49204, 41.91963] },
  venice: { name: 'Teatro a l’Avogaria · Scuola di Teatro', address: 'Dorsoduro 1607, Venice', coordinates: [12.32498, 45.43137] },
  locarno: { name: 'Accademia Teatro Dimitri', address: 'Stradòn 28, Verscio', coordinates: [8.73274, 46.18368] },
  'karlovy-vary': { name: 'DAMU · Theatre Faculty', address: 'Karlova 26, Prague', coordinates: [14.41570, 50.08603] },
  tokyo: { name: 'Toho Gakuen College of Drama and Music', address: '1-41-1 Wakabacho, Chōfu', coordinates: [139.58682, 35.66097] },
  'hong-kong': { name: 'Hong Kong Academy for Performing Arts', address: '1 Gloucester Road, Wan Chai', coordinates: [114.17018, 22.28074] },
  taipei: { name: 'Taipei National University of the Arts · School of Theatre', address: '1 Xueyuan Road, Beitou', coordinates: [121.46996, 25.13283] },
  busan: { name: 'Kyungsung University · Theatre and Film', address: '309 Suyeong-ro, Busan', coordinates: [129.09977, 35.13818] },
};
