import { fourTrain, sixTrain } from './bronx-rail.ts';
import type { Coordinates } from '../mobility.ts';

export type RailMode = 'cityRail' | 'subway' | 'intercityRail';
export type TrackLevel = 'surface' | 'elevated' | 'underground';
type Stop = readonly [id: string, name: string, longitude: number, latitude: number];
export type RailStation = { id: string; name: string; point: Coordinates };
export type RailEdge = {
  from: string; to: string; mode: RailMode; line: string; level: TrackLevel;
  since: number; until?: number; path: Coordinates[]; minutes?: number;
};

export const railStations = new Map<string, RailStation>();
export const railEdges: RailEdge[] = [];

function stations(...stops: Stop[]) {
  for (const [id, name, lon, lat] of stops) railStations.set(id, { id, name, point: [lon, lat] });
}

function line(mode: RailMode, name: string, stops: string, level: TrackLevel | TrackLevel[] = 'surface', since = 1900) {
  const ids = stops.split(' ');
  for (let i = 1; i < ids.length; i++) {
    const from = ids[i - 1], to = ids[i];
    railEdges.push({ from, to, mode, line: name, level: typeof level === 'string' ? level : level[i - 1], since,
      path: [railStations.get(from)!.point, railStations.get(to)!.point] });
  }
}

function metro(name: string, stops: Stop[], level: TrackLevel | TrackLevel[] = 'underground', since = 1900) {
  stations(...stops);
  line('subway', name, stops.map(stop => stop[0]).join(' '), level, since);
}

function local(name: string, stops: Stop[], level: TrackLevel | TrackLevel[] = 'surface', since = 1900) {
  stations(...stops);
  line('cityRail', name, stops.map(stop => stop[0]).join(' '), level, since);
}

stations(
  ['la-union', 'Los Angeles Union Station', -118.23409, 34.05614],
  ['la-glendale', 'Glendale Transportation Center', -118.25735, 34.12375],
  ['la-burbank', 'Downtown Burbank', -118.31720, 34.17653],
  ['la-fullerton', 'Fullerton', -117.92255, 33.87076],
  ['la-anaheim', 'Anaheim', -117.87708, 33.80399],
  ['pasadena', 'Memorial Park, Pasadena', -118.14808, 34.14841],
  ['sm', 'Downtown Santa Monica', -118.49140, 34.01401],
);
line('cityRail', 'Metrolink Antelope Valley Line', 'la-union la-glendale la-burbank', 'surface', 1992);
line('cityRail', 'Metrolink Orange County Line', 'la-union la-fullerton la-anaheim', 'surface', 1994);
local('Metro Gold Line', [
  ['la-gold', 'Union Station (Gold Line)', -118.23348, 34.05660],
  ['la-chinatown', 'Chinatown', -118.23586, 34.06376], ['la-highland', 'Highland Park', -118.19251, 34.11117],
  ['pasadena', 'Memorial Park, Pasadena', -118.14808, 34.14841],
], ['elevated', 'surface', 'underground'], 2003);
local('Metro Expo Line', [
  ['la-expo', '7th Street / Metro Center', -118.25887, 34.04847],
  ['la-pico', 'Pico', -118.26618, 34.04073], ['la-expo-park', 'Expo Park / USC', -118.28538, 34.01823],
  ['la-culver', 'Culver City', -118.38899, 34.02763], ['sm', 'Downtown Santa Monica', -118.49140, 34.01401],
], ['underground', 'surface', 'elevated', 'surface'], 2016);
metro('Metro Red Line', [
  ['la-red-union', 'Union Station (Red Line)', -118.23383, 34.05478], ['la-civic', 'Civic Center', -118.24617, 34.05552],
  ['la-pershing', 'Pershing Square', -118.25149, 34.04861], ['la-red-7th', '7th Street / Metro Center (Red Line)', -118.25871, 34.04872],
  ['la-westlake', 'Westlake / MacArthur Park', -118.27611, 34.05647], ['la-vermont', 'Wilshire / Vermont', -118.29169, 34.06271],
], 'underground', 1996);
metro('Metro Red Line', [
  ['la-vermont', 'Wilshire / Vermont', -118.29169, 34.06271], ['la-sunset', 'Vermont / Sunset', -118.29178, 34.09826],
  ['la-western', 'Hollywood / Western', -118.30898, 34.10166], ['la-vine', 'Hollywood / Vine', -118.32693, 34.10163],
  ['la-highland-red', 'Hollywood / Highland', -118.33945, 34.10156], ['la-universal', 'Universal City', -118.36272, 34.13906],
], 'underground', 2000);

stations(
  ['ny-penn', 'New York Penn Station', -73.99443, 40.75057],
  ['ny-gct', 'Grand Central Terminal', -73.97726, 40.75273],
  ['ny-harlem', 'Harlem–125th Street', -73.93908, 40.80418],
  ['ny-fordham', 'Fordham', -73.89027, 40.86167],
  ['new-rochelle', 'New Rochelle', -73.78467, 40.91135],
);
line('cityRail', 'Metro-North New Haven Line', 'ny-gct ny-harlem ny-fordham new-rochelle', ['underground', 'elevated', 'surface'], 1983);
metro('NYC Subway 6', [
  ['ny-hunts', 'Hunts Point Av', -73.890442, 40.820819], ['ny-longwood', 'Longwood Av', -73.89644, 40.81616],
  ['ny-east149', 'East 149th St', -73.90424, 40.81229], ['ny-3av', '3 Av–138 St', -73.925386, 40.810282],
  ['ny-125-6', '125 St (Lexington Av)', -73.93721, 40.80435],
]);
metro('NYC Subway 4', [
  ['ny-125-6', '125 St (Lexington Av)', -73.93721, 40.80435], ['ny-138', '138 St–Grand Concourse', -73.929689, 40.813091],
  ['ny-yankee', '161 St–Yankee Stadium', -73.925745, 40.827854],
], ['underground', 'elevated']);

local('Hamburg S-Bahn S3', [
  ['ham-wilhelmsburg', 'Wilhelmsburg', 10.00625, 53.49887], ['ham-veddel', 'Veddel', 10.01470, 53.52265],
  ['ham-hammerbrook', 'Hammerbrook', 10.02459, 53.54505], ['ham-hbf', 'Hamburg Hauptbahnhof', 10.00671, 53.55290],
  ['ham-jung-s', 'Jungfernstieg (S-Bahn)', 9.99338, 53.55291], ['ham-stadt', 'Stadthausbrücke', 9.98530, 53.54869],
  ['ham-land-s', 'Landungsbrücken (S-Bahn)', 9.96942, 53.54645], ['ham-reeper', 'Reeperbahn', 9.95895, 53.54952],
  ['ham-altona', 'Hamburg-Altona', 9.93595, 53.55253],
], ['surface', 'surface', 'elevated', 'underground', 'underground', 'underground', 'underground', 'underground'], 1983);
metro('Hamburg U3', [
  ['ham-berliner', 'Berliner Tor', 10.02413, 53.55277], ['ham-hbf-u', 'Hauptbahnhof Süd (U-Bahn)', 10.00839, 53.55152],
  ['ham-moncke', 'Mönckebergstraße', 10.00308, 53.55085], ['ham-rathaus', 'Rathaus', 9.99370, 53.55042],
  ['ham-roding', 'Rödingsmarkt', 9.98832, 53.54793], ['ham-baumwall', 'Baumwall', 9.98110, 53.54469],
  ['ham-land-u', 'Landungsbrücken (U-Bahn)', 9.96917, 53.54579], ['ham-stpauli', 'St. Pauli', 9.97033, 53.55054],
], ['underground', 'underground', 'underground', 'elevated', 'elevated', 'elevated', 'underground']);

local('Berlin S-Bahn Stadtbahn', [
  ['ber-zoo', 'Berlin Zoologischer Garten', 13.33275, 52.50721], ['ber-bellevue', 'Bellevue', 13.34754, 52.52024],
  ['ber-hbf', 'Berlin Hauptbahnhof', 13.36940, 52.52510], ['ber-fried', 'Friedrichstraße', 13.38819, 52.52014],
  ['ber-alex', 'Alexanderplatz (S-Bahn)', 13.41001, 52.52169], ['ber-ost', 'Berlin Ostbahnhof', 13.43471, 52.51068],
], 'elevated', 1998);
metro('Berlin U6', [
  ['ber-see', 'Seestraße', 13.36513, 52.55001], ['ber-leo', 'Leopoldplatz', 13.35949, 52.54628],
  ['ber-wed', 'Wedding', 13.36790, 52.54267], ['ber-natur', 'Naturkundemuseum', 13.38208, 52.53122],
  ['ber-u-fried', 'Friedrichstraße (U-Bahn)', 13.38832, 52.51980], ['ber-stadt', 'Stadtmitte', 13.38975, 52.51223],
]);
local('London North Kent Line', [
  ['lon-bridge', 'London Bridge', -0.08674, 51.50520], ['lon-dept', 'Deptford', -0.02632, 51.47886],
  ['lon-greenwich', 'Greenwich', -0.01354, 51.47727], ['lon-charlton', 'Charlton', 0.03119, 51.48106],
]);
metro('London Underground Jubilee line', [
  ['lon-canada', 'Canada Water', -0.05073, 51.49820], ['lon-bermondsey', 'Bermondsey', -0.06370, 51.49798],
  ['lon-bridge-u', 'London Bridge (Underground)', -0.08848, 51.50456], ['lon-southwark', 'Southwark', -0.10473, 51.50379],
  ['lon-waterloo-u', 'Waterloo (Underground)', -0.11317, 51.50322], ['lon-westminster', 'Westminster', -0.12488, 51.50132],
], 'underground', 1999);
local('Paris RER B', [
  ['par-nord-r', 'Gare du Nord (RER)', 2.35639, 48.88092], ['par-halles', 'Châtelet–Les Halles', 2.34713, 48.86252],
  ['par-michel', 'Saint-Michel–Notre-Dame', 2.34665, 48.85346], ['par-lux', 'Luxembourg', 2.33988, 48.84647],
], 'underground', 1981);
metro('Paris Métro Line 4', [
  ['par-barbes', 'Barbès–Rochechouart', 2.34973, 48.88375], ['par-nord-u', 'Gare du Nord (Métro)', 2.35580, 48.87992],
  ['par-est', 'Gare de l’Est', 2.35851, 48.87667], ['par-chateau', 'Château d’Eau', 2.35622, 48.87229],
  ['par-reau', 'Réaumur–Sébastopol', 2.35259, 48.86607], ['par-etienne', 'Étienne Marcel', 2.35069, 48.86400],
  ['par-chatelet', 'Châtelet', 2.34701, 48.85889],
]);
local('Toronto GO Lakeshore West', [
  ['tor-mimico', 'Mimico GO', -79.49893, 43.61668], ['tor-ex', 'Exhibition GO', -79.41834, 43.63541],
  ['tor-union', 'Toronto Union Station', -79.38059, 43.64512],
], 'surface', 1967);
metro('TTC Line 2 Bloor–Danforth', [
  ['tor-dundas', 'Dundas West', -79.45269, 43.65693], ['tor-lansdowne', 'Lansdowne', -79.44253, 43.65939],
  ['tor-dufferin', 'Dufferin', -79.43575, 43.66098], ['tor-oss', 'Ossington', -79.42639, 43.66250],
  ['tor-bathurst', 'Bathurst', -79.41119, 43.66662], ['tor-spadina', 'Spadina', -79.40398, 43.66701],
], 'underground', 1966);

local('Barcelona Rodalies R2', [
  ['bcn-sants', 'Barcelona Sants', 2.14042, 41.37965], ['bcn-pg', 'Passeig de Gràcia (Rodalies)', 2.16681, 41.39267],
  ['bcn-franca', 'Estació de França', 2.18611, 41.38441],
], ['underground', 'surface']);
metro('Barcelona Metro L3', [
  ['bcn-paral', 'Paral·lel', 2.16773, 41.37484], ['bcn-drass', 'Drassanes', 2.17539, 41.37679],
  ['bcn-lic', 'Liceu', 2.17302, 41.38121], ['bcn-cat', 'Catalunya', 2.16942, 41.38560],
  ['bcn-pgu', 'Passeig de Gràcia (Metro)', 2.16615, 41.39241],
]);
local('Euskotren Topo', [
  ['don-amara', 'Amara–Donostia', -1.98125, 43.31273], ['don-anoeta', 'Anoeta', -1.97520, 43.30309],
  ['don-loiola', 'Loiola', -1.96425, 43.30682], ['don-herrera', 'Herrera', -1.93892, 43.31844],
  ['irun', 'Irun', -1.80182, 43.33964], ['hendaye-topo', 'Hendaye (Euskotren)', -1.78130, 43.35210],
], ['surface', 'surface', 'underground', 'surface', 'surface']);
local('TER Provence–Alpes–Côte d’Azur', [
  ['cannes-bocca', 'Cannes-la-Bocca', 6.98699, 43.54588], ['cannes', 'Cannes', 7.01991, 43.55414],
  ['antibes', 'Antibes', 7.11967, 43.58554], ['nice-staug', 'Nice Saint-Augustin', 7.21430, 43.67020],
  ['nice', 'Nice-Ville', 7.26183, 43.70458],
]);
local('Rome regional rail FL1', [
  ['rom-tib', 'Roma Tiburtina', 12.53010, 41.91053], ['rom-tus', 'Roma Tuscolana', 12.53035, 41.88081],
  ['rom-ost', 'Roma Ostiense', 12.48491, 41.87259], ['rom-tra', 'Roma Trastevere', 12.46644, 41.87295],
]);
metro('Rome Metro A', [
  ['rom-colli', 'Colli Albani', 12.53084, 41.87036], ['rom-furio', 'Furio Camillo', 12.52349, 41.87547],
  ['rom-ponte', 'Ponte Lungo', 12.51781, 41.87824], ['rom-san', 'San Giovanni', 12.50951, 41.88504],
  ['rom-term-u', 'Termini (Metro)', 12.50141, 41.90138],
], 'underground', 1980);
local('Veneto regional rail', [
  ['ven-mestre', 'Venezia Mestre', 12.23042, 45.48195], ['ven-porto', 'Venezia Porto Marghera', 12.25794, 45.47970],
  ['ven-sl', 'Venezia Santa Lucia', 12.32110, 45.44103],
]);
local('TILO regional rail', [
  ['loc', 'Locarno', 8.80209, 46.17247], ['loc-ten', 'Tenero', 8.85028, 46.17894],
  ['loc-gor', 'Gordola', 8.86504, 46.17882], ['cad', 'Cadenazzo', 8.94272, 46.15169],
  ['bell', 'Bellinzona', 9.02808, 46.19583],
]);
local('Karlovy Vary regional rail', [
  ['kv-dvory', 'Karlovy Vary-Dvory', 12.83467, 50.22927], ['kv', 'Karlovy Vary', 12.86939, 50.23722],
  ['kv-dal', 'Dalovice', 12.89096, 50.24785],
]);
local('JR Jōban Line', [
  ['tok-ueno', 'Ueno', 139.77724, 35.71345], ['tok-nip', 'Nippori', 139.77088, 35.72770],
  ['tok-mhs', 'Mikawashima', 139.77748, 35.73265], ['tok-ms', 'Minami-Senju (JR)', 139.79940, 35.73403],
  ['tok-kita', 'Kita-Senju', 139.80483, 35.74945],
], ['surface', 'elevated', 'elevated', 'elevated']);
metro('Tokyo Hibiya Line', [
  ['tok-ms-u', 'Minami-Senju (Hibiya Line)', 139.79962, 35.73325], ['tok-minowa', 'Minowa', 139.79158, 35.72903],
  ['tok-iriya', 'Iriya', 139.78470, 35.72093], ['tok-ueno-u', 'Ueno (Hibiya Line)', 139.77613, 35.71198],
  ['tok-naka', 'Naka-okachimachi', 139.77695, 35.70657],
], ['surface', 'underground', 'underground', 'underground']);
local('KCR East Rail', [
  ['hk-hung', 'Hung Hom (KCR)', 114.18226, 22.30314], ['hk-mong-e', 'Mong Kok East', 114.17334, 22.32235],
  ['hk-tong', 'Kowloon Tong (East Rail)', 114.17608, 22.33719], ['hk-sha', 'Sha Tin', 114.18702, 22.38267],
  ['hk-tai', 'Tai Po Market', 114.17015, 22.44429], ['hk-lowu', 'Lo Wu', 114.11293, 22.52843],
]);
metro('Hong Kong MTR Tsuen Wan Line', [
  ['hk-sham', 'Sham Shui Po', 114.16136, 22.33052], ['hk-prince', 'Prince Edward', 114.16823, 22.32540],
  ['hk-mong-u', 'Mong Kok (MTR)', 114.16939, 22.31983], ['hk-yau', 'Yau Ma Tei', 114.17080, 22.31298],
  ['hk-jordan', 'Jordan', 114.17177, 22.30495], ['hk-tst', 'Tsim Sha Tsui', 114.17220, 22.29753],
], 'underground', 1982);
local('Taiwan Railways Western Line', [
  ['tpe-ban', 'Banqiao', 121.46478, 25.01414], ['tpe-wanhua', 'Wanhua', 121.50040, 25.03347],
  ['tpe-main', 'Taipei Main Station', 121.51704, 25.04780], ['tpe-song', 'Songshan', 121.57716, 25.04993],
], 'underground', 1999);
metro('Taipei MRT Tamsui line', [
  ['tpe-main-u', 'Taipei Main Station (MRT)', 121.51740, 25.04669], ['tpe-zhong', 'Zhongshan', 121.52048, 25.05267],
  ['tpe-shuang', 'Shuanglian', 121.52031, 25.05775], ['tpe-minquan', 'Minquan West Road', 121.51960, 25.06291],
  ['tpe-yuan', 'Yuanshan', 121.52012, 25.07130],
], ['underground', 'underground', 'underground', 'elevated'], 1997);
local('Donghae Nambu Line', [
  ['bus-bujeon', 'Bujeon (Korail)', 129.06180, 35.16415], ['bus-old-dongnae', 'Dongnae (old rail station)', 129.09082, 35.19740],
  ['bus-old-hae', 'Haeundae (old rail station)', 129.15830, 35.16430], ['bus-old-song', 'Songjeong (old rail station)', 129.20288, 35.18017],
], 'surface');
for (const edge of railEdges) if (edge.line === 'Donghae Nambu Line') edge.until = 2013;
local('Donghae regional rail', [
  ['bus-bujeon', 'Bujeon (Korail)', 129.06180, 35.16415], ['bus-geoje', 'Geoje (Korail)', 129.07590, 35.18806],
  ['bus-centum', 'Centum (Korail)', 129.12595, 35.17969], ['bus-hae', 'New Haeundae', 129.17997, 35.18178],
], 'surface', 2016);
metro('Busan Metro Line 1', [
  ['bus-choryang', 'Choryang', 129.03972, 35.12111], ['bus-station-u', 'Busan Station (Metro)', 129.03951, 35.11490],
  ['bus-jungang', 'Jungang', 129.03633, 35.10385], ['bus-nampo', 'Nampo', 129.03489, 35.09786],
  ['bus-jagalchi', 'Jagalchi', 129.02636, 35.09757],
], 'underground', 1988);
local('Salt Lake City TRAX', [
  ['slc-central-u', 'Salt Lake Central (TRAX)', -111.90833, 40.76288], ['slc-old', 'Old Greektown', -111.90372, 40.76491],
  ['slc-arena', 'Arena', -111.89879, 40.76848], ['slc-temple', 'Temple Square', -111.89397, 40.76902],
], 'surface', 2008);

local('Salt Lake City TRAX', [
  ['slc-temple', 'Temple Square', -111.89397, 40.76902], ['slc-city', 'City Center', -111.89112, 40.76727],
  ['slc-gallivan', 'Gallivan Plaza', -111.89121, 40.76214], ['slc-court', 'Courthouse', -111.89124, 40.75920],
  ['slc-ballpark', 'Ballpark', -111.90025, 40.74493],
], 'surface', 1999);

stations(
  ['sd', 'San Diego Santa Fe Depot', -117.16956, 32.71695], ['sb', 'Santa Barbara', -119.69261, 34.41360],
  ['sac', 'Sacramento Valley Station', -121.50048, 38.58407], ['reno', 'Reno', -119.81395, 39.52752],
  ['slc', 'Salt Lake City · Amtrak', -111.91087, 40.76070], ['den', 'Denver Union Station', -105.00021, 39.75269],
  ['chi', 'Chicago Union Station', -87.64043, 41.87865], ['cle', 'Cleveland Lakefront', -81.69677, 41.50595],
  ['buf', 'Buffalo–Depew', -78.72659, 42.90718], ['alb', 'Albany–Rensselaer', -73.74116, 42.64109],
  ['niagara-us', 'Niagara Falls (New York)', -79.05756, 43.10910], ['niagara-ca', 'Niagara Falls (Ontario)', -79.06355, 43.10853],
  ['boston', 'Boston South Station', -71.05529, 42.35227], ['phila', 'Philadelphia 30th Street', -75.18150, 39.95567],
  ['lon-waterloo', 'London Waterloo International', -0.11305, 51.50319], ['lon-stp', 'London St Pancras International', -0.12696, 51.53222],
  ['ash', 'Ashford International', 0.87549, 51.14369], ['folk', 'Folkestone · Channel Tunnel portal', 1.12038, 51.09595],
  ['coq', 'Coquelles · Channel Tunnel portal', 1.83041, 50.92943], ['lille', 'Lille Europe', 3.07644, 50.63869],
  ['par-nord', 'Paris Gare du Nord', 2.35531, 48.88086], ['par-lyon', 'Paris Gare de Lyon', 2.37360, 48.84452],
  ['par-mont', 'Paris Montparnasse', 2.31979, 48.84043], ['lyon', 'Lyon Part-Dieu', 4.85932, 45.76063],
  ['avignon', 'Avignon', 4.80589, 43.94247], ['mrs', 'Marseille Saint-Charles', 5.38024, 43.30280],
  ['toulon', 'Toulon', 5.92922, 43.12851], ['st-raphael', 'Saint-Raphaël Valescure', 6.76835, 43.42381],
  ['bordeaux', 'Bordeaux Saint-Jean', -0.55616, 44.82581], ['bayonne', 'Bayonne', -1.47062, 43.49652],
  ['hendaye', 'Hendaye (SNCF)', -1.78205, 43.35269], ['don', 'Donostia–San Sebastián', -1.97704, 43.31784],
  ['bcn', 'Barcelona Sants (mainline)', 2.14008, 41.38009], ['girona', 'Girona', 2.81774, 41.97915],
  ['portbou', 'Portbou', 3.15704, 42.42571], ['cerbere', 'Cerbère', 3.16579, 42.44162],
  ['perpignan', 'Perpignan', 2.88101, 42.69662], ['narbonne', 'Narbonne', 3.00593, 43.19080],
  ['montpellier', 'Montpellier Saint-Roch', 3.88056, 43.60470], ['madrid', 'Madrid Chamartín', -3.68208, 40.47210],
  ['zaragoza', 'Zaragoza Delicias', -0.91197, 41.65937], ['valladolid', 'Valladolid Campo Grande', -4.72699, 41.64259],
  ['burgos', 'Burgos', -3.67647, 42.36305], ['vitoria', 'Vitoria-Gasteiz', -2.67276, 42.84175],
  ['par-est-main', 'Paris Gare de l’Est (mainline)', 2.35909, 48.87789], ['stras', 'Strasbourg', 7.73477, 48.58508],
  ['basel', 'Basel SBB', 7.58957, 47.54770], ['zurich', 'Zürich HB', 8.54031, 47.37812],
  ['zug', 'Zug', 8.51540, 47.17484], ['arth', 'Arth-Goldau', 8.54857, 47.04898],
  ['gosch', 'Göschenen', 8.58722, 46.66756], ['airolo', 'Airolo', 8.56079, 46.52776],
  ['lugano', 'Lugano', 8.94858, 46.00562], ['chiasso', 'Chiasso', 9.02694, 45.83214],
  ['milano', 'Milano Centrale', 9.20419, 45.48736], ['brescia', 'Brescia', 10.21265, 45.53263],
  ['verona', 'Verona Porta Nuova', 10.98218, 45.42930], ['padova', 'Padova', 11.88005, 45.41759],
  ['bologna', 'Bologna Centrale', 11.34267, 44.50581], ['firenze', 'Firenze Santa Maria Novella', 11.24772, 43.77658],
  ['roma', 'Roma Termini', 12.50236, 41.90091], ['frank', 'Frankfurt Hauptbahnhof', 8.66369, 50.10716],
  ['mannheim', 'Mannheim Hauptbahnhof', 8.46985, 49.47943], ['hann', 'Hannover Hauptbahnhof', 9.74156, 52.37646],
  ['uelzen', 'Uelzen', 10.55117, 52.96751], ['wittenberge', 'Wittenberge', 11.76244, 53.00039],
  ['spandau', 'Berlin-Spandau', 13.19752, 52.53476], ['ber-licht', 'Berlin-Lichtenberg', 13.49589, 52.51074],
  ['dresden', 'Dresden Hauptbahnhof', 13.73219, 51.04005], ['decin', 'Děčín hlavní nádraží', 14.20265, 50.77264],
  ['usti', 'Ústí nad Labem', 14.04483, 50.65930], ['prague', 'Praha hlavní nádraží', 14.43554, 50.08307],
  ['chomutov', 'Chomutov', 13.40296, 50.45297], ['most', 'Most', 13.66881, 50.50906],
  ['tokyo', 'Tokyo Station', 139.76713, 35.68124], ['shinyoko', 'Shin-Yokohama', 139.61743, 35.50734],
  ['shizuoka', 'Shizuoka', 138.38978, 34.97163], ['nagoya', 'Nagoya', 136.88164, 35.17084],
  ['kyoto', 'Kyoto', 135.75877, 34.98509], ['osaka', 'Shin-Osaka', 135.50019, 34.73380],
  ['shenzhen', 'Shenzhen Railway Station', 114.11532, 22.53209], ['guangzhou', 'Guangzhou East', 113.32409, 23.15142],
  ['taoyuan', 'Taoyuan (TRA)', 121.31399, 24.98924], ['hsinchu', 'Hsinchu (TRA)', 120.97166, 24.80184],
  ['taichung', 'Taichung (TRA)', 120.68554, 24.13785], ['tainan', 'Tainan (TRA)', 120.21385, 22.99644],
  ['kaohsiung', 'Kaohsiung (TRA)', 120.30299, 22.63930], ['busan', 'Busan Station (Korail)', 129.04025, 35.11538],
  ['mir', 'Miryang', 128.77125, 35.47471], ['daegu', 'Dongdaegu', 128.62845, 35.88049],
  ['daejeon', 'Daejeon', 127.43473, 36.33249], ['suwon', 'Suwon', 127.00038, 37.26575],
  ['seoul', 'Seoul Station', 126.97072, 37.55471],
);

stations(
  ['slo', 'San Luis Obispo', -120.65461, 35.27680], ['salinas', 'Salinas', -121.65830, 36.67763],
  ['sanjose', 'San Jose Diridon', -121.90200, 37.32996], ['oakland', 'Oakland Jack London Square', -122.27136, 37.79378],
  ['emeryville', 'Emeryville', -122.29876, 37.84044], ['martinez', 'Martinez', -122.13743, 38.01974],
  ['davis', 'Davis', -121.73711, 38.54307], ['colfax', 'Colfax', -120.95355, 39.10090],
  ['truckee', 'Truckee', -120.18326, 39.32712], ['winnemucca', 'Winnemucca', -117.73130, 40.97140],
  ['elko', 'Elko', -115.74827, 40.84143], ['provo', 'Provo', -111.66550, 40.22550],
  ['helper', 'Helper', -110.85284, 39.68615], ['greenriver', 'Green River', -110.17120, 38.99429],
  ['gj', 'Grand Junction', -108.57120, 39.06501], ['glenwood', 'Glenwood Springs', -107.32510, 39.54808],
  ['granby', 'Granby', -105.94516, 40.08314], ['fort-morgan', 'Fort Morgan', -103.80615, 40.24565],
  ['mccook', 'McCook', -100.62666, 40.19625], ['lincoln', 'Lincoln', -96.71225, 40.81773],
  ['omaha', 'Omaha', -95.92864, 41.24933], ['ottumwa', 'Ottumwa', -92.41267, 41.01817],
  ['burlington', 'Burlington', -91.10062, 40.80712], ['galesburg', 'Galesburg', -90.36409, 40.94339],
  ['buechen', 'Büchen', 10.62160, 53.47730], ['ludwigslust', 'Ludwigslust', 11.49748, 53.33108],
  ['dresden-n', 'Dresden-Neustadt', 13.74088, 51.06568], ['bad-schandau', 'Bad Schandau', 14.13874, 50.91846],
);

function intercity(name: string, stops: string, minutes: number[], since = 1900, underground?: number) {
  const ids = stops.split(' ');
  for (let i = 1; i < ids.length; i++) {
    const from = ids[i - 1], to = ids[i];
    railEdges.push({ from, to, mode: 'intercityRail', line: name, level: i === underground ? 'underground' : 'surface',
      since, ...(stops.startsWith('lon-waterloo ') ? { until: 2006 } : {}), path: [railStations.get(from)!.point, railStations.get(to)!.point], minutes: minutes[i - 1] });
  }
}

intercity('Pacific Surfliner', 'sd la-anaheim la-fullerton la-union la-glendale la-burbank sb', [115, 10, 30, 15, 10, 105], 2000);
intercity('Coast Starlight', 'la-union sb slo salinas sanjose oakland emeryville martinez davis sac', [145, 190, 145, 110, 82, 17, 41, 55, 28], 1971);
intercity('California Zephyr', 'sac colfax truckee reno winnemucca elko slc provo helper greenriver gj glenwood granby den fort-morgan mccook lincoln omaha ottumwa burlington galesburg chi', [110, 145, 45, 165, 145, 252, 60, 124, 72, 131, 135, 135, 165, 85, 140, 171, 75, 171, 70, 50, 173], 1983);
intercity('Lake Shore Limited', 'chi cle buf alb ny-penn', [410, 195, 335, 155], 1975);
intercity('Maple Leaf', 'alb buf niagara-us niagara-ca tor-union', [305, 55, 65, 115], 1981);
intercity('Northeast Regional', 'boston new-rochelle ny-penn phila', [200, 30, 85], 1995);

intercity('Eurostar', 'lon-waterloo ash folk coq lille par-nord', [55, 20, 35, 30, 65], 1994, 3);
intercity('Eurostar', 'lon-stp ash folk coq lille par-nord', [40, 20, 35, 30, 65], 2007, 3);
intercity('TGV Sud-Est', 'par-lyon lyon avignon mrs toulon st-raphael cannes nice', [125, 70, 40, 45, 65, 25, 30], 1981);
intercity('TGV Atlantique', 'par-mont bordeaux bayonne hendaye', [190, 100, 40], 1989);
intercity('Renfe Media Distancia', 'irun don vitoria burgos valladolid madrid', [21, 105, 80, 70, 100]);
intercity('Renfe mainline', 'madrid zaragoza bcn girona portbou', [120, 115, 45, 45]);
intercity('Mediterranean mainline', 'mrs montpellier narbonne perpignan cerbere', [105, 55, 45, 40]);
intercity('Cross-border regional rail', 'cerbere portbou', [10]);
intercity('InterCity', 'par-est-main stras basel zurich zug arth gosch airolo bell lugano chiasso milano', [235, 82, 56, 22, 25, 54, 12, 42, 27, 25, 45], 1900, 7);
intercity('Swiss regional mainline', 'bell cad loc', [12, 21]);
intercity('Trenitalia mainline', 'milano brescia verona padova ven-mestre ven-sl', [42, 35, 46, 15, 12]);
intercity('Trenitalia mainline', 'ven-mestre padova bologna firenze roma', [15, 65, 58, 105]);
intercity('DB InterCity', 'basel mannheim frank hann uelzen ham-hbf', [130, 45, 146, 44, 55]);
intercity('DB InterCity', 'ham-hbf buechen ludwigslust wittenberge spandau ber-zoo', [26, 41, 29, 55, 14]);
intercity('DB / ČD EuroCity', 'ber-zoo ber-licht dresden-n dresden bad-schandau decin usti prague', [20, 109, 6, 27, 18, 18, 75]);
intercity('České dráhy Krušnohor', 'prague usti most chomutov kv', [77, 43, 15, 58]);

intercity('Tōkaidō Shinkansen', 'tokyo shinyoko shizuoka nagoya kyoto osaka', [18, 43, 65, 38, 16], 1964);
intercity('Kowloon–Canton Through Train', 'hk-hung hk-sha hk-tai hk-lowu shenzhen guangzhou', [20, 12, 14, 8, 63], 1979);
intercity('Taiwan Railways Tze-Chiang', 'tpe-main tpe-ban taoyuan hsinchu taichung tainan kaohsiung', [9, 25, 40, 65, 100, 34], 1978);
intercity('Korail Gyeongbu Line', 'busan mir daegu daejeon suwon seoul', [39, 34, 93, 89, 34]);


// Midpoints keep bridges, crossings and selected tunnels on their own alignments.
const bends: Record<string, Coordinates[]> = {
  'ham-veddel ham-hammerbrook': [[10.0188, 53.5286], [10.0273, 53.5351], [10.0255, 53.5418]],
  'ham-hammerbrook ham-hbf': [[10.0247, 53.5470], [10.0201, 53.5482], [10.0104, 53.5500]],
  'ham-roding ham-baumwall': [[9.9866, 53.5460], [9.9837, 53.5450]],
  'ham-baumwall ham-land-u': [[9.9778, 53.5445], [9.9745, 53.5451]],
  'folk coq': [[1.2589, 51.0714], [1.4766, 50.9885], [1.7015, 50.9463]],
  'niagara-us niagara-ca': [[-79.0596, 43.1094], [-79.0611, 43.1089]],
  'ven-porto ven-sl': [[12.2824, 45.4664], [12.2955, 45.4539], [12.3081, 45.4457]],
  'tor-ex tor-union': [[-79.4039, 43.6369], [-79.3920, 43.6419]],
  'slc-court slc-ballpark': [[-111.8912, 40.7545], [-111.8960, 40.7529], [-111.9002, 40.7491]],
};
for (const edge of railEdges) {
  const shape = bends[`${edge.from} ${edge.to}`];
  if (shape) edge.path.splice(1, 0, ...shape);
}


const mtaShapes: Record<string, Coordinates[]> = { 'NYC Subway 6': sixTrain, 'NYC Subway 4': fourTrain };
for (const edge of railEdges) {
  const shape = mtaShapes[edge.line];
  if (!shape) continue;
  const magnitude = ([x, y]: Coordinates, [lon, lat]: Coordinates) => ((x - lon) * .76) ** 2 + (y - lat) ** 2;
  const nearest = (point: Coordinates) => shape.reduce((best, candidate, index) =>
    magnitude(candidate, point) < magnitude(shape[best], point) ? index : best, 0);
  const a = edge.path[0], b = edge.path.at(-1)!;
  const first = nearest(a), last = nearest(b);
  if (first === last || magnitude(shape[first], a) > .000009 || magnitude(shape[last], b) > .000009) continue;
  const segment = shape.slice(Math.min(first, last), Math.max(first, last) + 1);
  edge.path = [a, ...(last < first ? segment.reverse() : segment), b];
}
