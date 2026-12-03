# Hollywood · From Extra to Icon

A single-player career simulator. Start in Skid Row, Los Angeles, or Hunts Point, New York City, on January 1, 2000. Each starter has a shared apartment, limited savings, a basic phone, and prepaid January rent. Older saves retain their date.

## Play

Download and extract `hollywood-playtest` from the latest successful **Browser playtest** run in GitHub Actions. Open `index.html` in a recent browser with WebGL enabled. The career simulation and overview map run offline. Street-level tiles stream while online.

Use the phone directory or research casting in the simulated browser. Applications can take days and can be declined or go unanswered. Confirm an invitation or add an open call to your calendar before arranging travel. Portfolio records qualifications and credits. Look up venues and representation from a connected location’s Browser. Public libraries are marked when a career starts. Export saves before changing browsers or switching to a new version of the downloaded file. Old playtest saves retain their city and any completed audition credit. The previous preset appointment is cleared.

## Map and player menu

The map fills the play area. Use the wheel over the map to zoom. Open **Character** in the top menu for condition, body composition, Acting, Portfolio and Calendar. The **Phone** menu appears for characters with a handset. The starter model supports calls and SMS. The WAP upgrade adds the casting bulletin.

Scroll below the map for the current location’s actions. For example, you can rest and eat at home, research at the library or take headshots at the portrait studio. The Browser appears in the location panel at the public library, internet café, or a home with a computer and dial-up access. After choosing a point on the map, use the trip planner to select a mode. A custom waypoint uses online routing for walking or taxi travel. Published bus and rail itineraries are available between their supported venues. Walking or riding within 60 metres of a playable venue adds it to the map.

## Calendar and living expenses

The Calendar has real Gregorian months and highlights rent, wages, posted balance changes and appointments. Skid Row rent is $300 due on the first of each month after prepaid January. Hunts Point uses a $350 game rent. Bills become overdue when the balance cannot cover them. The 24-hour clock shows hours and minutes.

More than 18 hours awake causes exhaustion. Effective Acting drops to 30% of base and auditions and professional meetings are blocked until you sleep. Buy a dollar amount of groceries at the playable neighborhood store. That purchase adds the same dollar value to food stock, and each meal consumes $3.50 from stock without charging the wallet again.

Small blue markers indicate transit. White markers indicate mapped amenities, with category initials at closer zoom. The basemap POIs are modern OpenStreetMap data. Buy food at mapped grocery stores or the fictional offline neighborhood grocery.

## Representation and recruitment

Prepare headshots, write a résumé at an internet café, record a showreel at the acting school, and research agents from a connected computer. Submit your portfolio, wait for a decision, then attend an introductory meeting at the shared in-game office. If offered representation, you can sign or decline. Skill and credits affect rejection risk, and the five agent tiers unlock different leads. The agent roster features Ethan Miller, Sofia Ramirez, Oliver Bennett, Camille Laurent and Alexander Whitmore. Their Acting unlock levels are 10, 30, 48, 67 and 85. Selection behavior is fictional.

Agents negotiate a simulated pay uplift and receive 10% on agent-secured bookings. Managers offer guidance and take 12% of bookings. The playtest settles a booking when the audition awards the role. Professional services charge a session fee. Call your signed personal manager from the Phone menu or talk to them at the representation office. Their dialogue handles direct hires, applicant review and weekly wages. Chauffeurs arrange faster hired-car pickup in the current travel system.

## Acting books and applications

Study for free at either public library or buy a $5 library pass to check out a book for 14 days. Each two-hour study session adds 0.04 Acting up to 25. Twelve sessions would use a full in-game day and add 0.48 Acting. Paid classes can develop Acting further. An internet café résumé records base Acting plus eight points per screen or stage credit, rounded and capped at 100. The stored value is visible in the playtest and can be improved by updating the résumé. Casting reviews use the résumé snapshot submitted with each application.

A signed agent can scout for suitable, currently open roles from Calendar. Results use Acting, credits, résumé strength, city, agent tier and casting windows. The agent can submit the player for a matching role and arrange an audition through the established application and calendar flow. The game uses a bundled film catalog with IMDb title links and simulated casting windows. Live IMDb access and acting specialties are outside this build.

## Travel and time

The clock shows seconds in 24-hour format. With the game running, one real second advances ten game seconds at 1×, twenty at 2×, thirty at 3×, and one hundred at 10×. Pause stops the clock. Starting a trip or advancing to another leg restores 1×. Autosaves preserve active legs and timed activities.

Find a location through the career tools or pick a discovered icon on the map. The trip planner shows walking, pickup and platform waits, rides, and the final walk separately. Start a trip to move the player marker. Start the activity after arriving. Library research, headshots, training, in-person electronics purchases and off-site submissions all require travel. The starter home is available as a return destination.

Walking and taxis are available in all starter cities. Bundled bus and subway itineraries cover the original Los Angeles and New York starts. Skid Row trips use a bundled LA Metro Line 4 segment and reported stop positions. The New York apartment-to-casting route also offers a subway itinerary with an out-of-station walking transfer. The trip planner requests pedestrian and driving geometry from the [FOSSGIS OpenStreetMap routing service](https://routing.openstreetmap.de/). Bus and subway trips require routed walks to stops and between station entrances. Vehicle routes, boarding waits, and the short connections between subway entrances and platforms use bundled data and timings. Named locations can still use approximate offline routes on foot or by taxi. The transit planner links to current Google Maps directions for comparison. Long-distance award trips connect home cities to other regions through passenger airports. Local ground trips to airports and award venues need an online street route.

## Map coverage

OpenFreeMap streams OpenStreetMap vector tiles for the current view. The map key explains everyday-place letters. Nearby places from loaded tiles become named pins as you travel and remain in the save. The current venue is outlined where a building footprint is available, and its pin is highlighted. At street zoom, the renderer includes mapped service roads and paths, including alleys where present in the data. Unmapped streets, missing tiles and provider generalization can affect coverage. Offline, the public-domain Natural Earth overview and bundled transit geometry provide limited street detail. The street routes and named bus stops use subsets of [LA Metro Line 2 geometry](https://github.com/LACMTA/gtfs-bus/tree/2199ceb2a3c07ca6f029cbcb10b7dc4c605c40fb) and [2019 MTA Bx6 geometry](https://github.com/anastasiaclark/MTA-Mass-Transit/tree/597aed9b51e2bc5b83290857934c986e3b964437/october2019/bx_bus). Basemap geography is modern. The library pins use fixed coordinates for [Cahuenga Branch Library](https://github.com/Auburngrads/publicLibs/blob/804efbb6bc80f5053712e375a09d2d46ce2f61a6/inst/extdata2/CA_Libs.txt) at 4591 Santa Monica Boulevard, Central Library at 630 West Fifth Street, and [Hunts Point Library](https://github.com/nycommons/nyc-libraries/blob/d6a23598e26930a3d34735888b0cba3bc5d1b487/data/geojson/nyc-libraries.geojson) at 877 Southern Boulevard. Other starter venues are fictional and use fixed in-game locations.

## Historical listings

The bundled catalog contains 122 IMDb-linked films with release dates from 1996–2007. At any location with Browser access, open **Browser → Film casting search** to search by title, year, or IMDb ID. View open, upcoming, closed and out-of-city roles, or filter to open casting in your city. Searching works before researching the casting directory. Public applications still use the existing research and submission rules. Agents return all matching open roles for the player's current city, date, profile and representation tier. Repeating the same search with the same conditions returns the same matches.

Release dates were checked where available against the [Vega movie dataset](https://github.com/vega/vega-datasets/blob/192178cf90a83fedccbab80c1f067c29cac6a697/data/movies.json). Listings link to IMDb. Casting roles, cities and windows are simulated from the release dates. The catalog is shipped with the game and covers selected titles.

## Develop

Use Node.js 24 and run `npm ci`. Start the development server with `npm run dev` on port 3000. Use `npm test` for the simulation tests and `npm run build` for the portable build. Run `npm run test:browser` after building to exercise the production file in bundled Linux Chromium. On other platforms, set `CHROMIUM_PATH` or run `npx playwright-core install chromium` first. Set `LIVE_STREET_MAP=1` to validate the live street provider instead of the offline career flow.

### Day jobs

Visit an internet café, grocery, electronics shop, or a supported venue on the map to take a day job. Report in person between 08:00 and 09:00 for weekday shifts running 09:00–17:00. Completed shifts pay that evening. A full month covers local rent, 31 days of groceries at three meals a day, and about $15 extra before fares. The Calendar shows shifts and completed wages.

### Movie production

Open **Character → Movies → Open production overview** to check casting, offers, and the production timeline. Portfolio submissions record the current résumé score and qualifications. Use Calendar to confirm the audition and prepare up to three hours of sides in Movies. Larger roles can require a callback, camera test, and chemistry read. Casting can reject the actor after an evaluation. Invite-only opportunities and established actors can receive direct offers.

The signed contract generates role-specific work from the production's casting and release windows. Background work can be a single shoot. Speaking and featured roles can have remote script study, physical or dialect coaching, fittings, rehearsals, multiple shoot days, an ADR session, or publicity. Mandatory appointments reserve a time with a travel buffer. Optional commitments reserve time when confirmed. In the production overview, open the event in Calendar or plan travel to its venue. At the venue, choose **Attend appointment** during the check-in window. Late arrival, insufficient preparation, fatigue, stress, and missed calls affect performance or reputation. Two missed required appointments can terminate a contract. Personal assistants help with short-notice rescheduling, publicists improve publicity reach, and agents and legal reviews strengthen offer terms.

Offers can be declined or negotiated for compensation or an advance and travel allowance. The advance pays at signing and is deducted from the net wrap payment. The existing screen credit and remaining salary are awarded when shooting obligations are completed. Release bonuses and participation are settled once using the simulation's projected run totals. Release results track separate audience and critic scores, theatrical grosses and career effects weighted by role prominence. The distribution schedule can shift for fictional projects, and a production financing cancellation clears remaining work. Saved contracts from older versions retain their original payout schedule.

Historical title cards link to IMDb for credits, posters and reference ratings. The playtest uses simulated schedules and local venues, including for projects labeled as international releases. International player travel, regional premieres and tours, television and streaming production, and fully playable awards and sequel careers are still outside this build. Actual domestic and international theatrical grosses are separate from the simulated results shown in-game.

Résumé ratings use the saved score divided by ten with a minimum of one star. Update your résumé at the internet café when you want to refresh that score. Sleep advances the game clock immediately while processing time-based events. Historical movie cards link to IMDb’s poster and photo galleries.

### Awards and festivals

Open **Character → Awards** to respond to simulated nominations, honors, and festival selections. Confirmed participation appears on the Calendar and withdrawing before the event removes it. Festival ranges span every applicable date. The game uses the supplied dates and host cities as playtest schedule templates, gates each series by its historical opening and closing years, and labels representative dates for approximate entries. It also honors catalogued edition exceptions and switches the SAG event name to Actor Awards from 2026. Eligibility is a gameplay approximation based on released work, reception, and career standing. Confirming participation records the actor's entry or selection. Competitive results are outside this build.

### Airport and ceremony travel

After confirming an invitation, use its **Plan trip** action in Character → Awards. Start the taxi or walking trip from the map's trip planner. If the event is in another region, the event first sends you to the nearest supported departure airport. At the terminal, choose a destination or use **Find flights to** on the award card. The displayed fare covers the whole air itinerary. Buying the ticket begins check-in, bag drop, security, gate waits, boarding, connections, and arrival processing. The airport panel shows local departure and terminal-exit times. The flight follows a great-circle route on the map. Speed returns to 1× at each leg change. Mid-flight saves preserve the itinerary and avoid charging the fare again.

Continue to the venue after landing. Venice Lido uses a lagoon ferry between the airport pier and Lido. Use **Check in and attend** at the venue during its local admission hours. Completed attendance stays in the awards record and Calendar. Departures from any supported airport can be booked without an invitation, including the return flight.

Airport locations use [OurAirports](https://ourairports.com/data/) airfield data and mapped terminal access points. The game accounts for airports opening and closing, including Tegel and Brandenburg in Berlin and Kai Tak and Chek Lap Kok in Hong Kong. Flight schedules, fares, terminal processing times, and edition-specific venue assignments are playtest simulations. Ceremonies use mapped reference venues for all 23 catalogued host locations. Existing local activities remain based in the character's home city.

The Hunger meter shows fullness. It turns yellow with 40% fullness remaining and red at 20%, when professional appointments require a meal before check-in. Airport terminals and discovered cafés and restaurants sell meals during trips. The bottom-right travel panel follows the active leg, including waiting and boarding, with a blank artwork area.


### Starting cities

New careers can start in all 23 award host locations or in Hamburg. Search the city picker by city, region, or neighborhood. Hamburg starts in a fictional shared apartment in Veddel, with Zentralbibliothek Hamburg on the map and Hamburg Airport (HAM) on the flight network. Expanded starts use local map-based walking and taxi estimates, fictional neighborhood services, and a city-specific independent open call through the phone directory. Their housing uses the existing starter economy in dollars. The base map and public-library pins use present-day geography.

### Rail travel

Use **Rail travel** in the Current location panel or select a station on the map. The rail desk separates City train, Subway, and Intercity train. It offers a ground trip to the nearest supported station and lets you select a connected destination once there. Trips with a street access or transfer leg require online pedestrian routing. Trips between stations on a connected line can start offline.

**Surface rail** shows surface and elevated tracks. **Underground rail** shows the tunnel network. Tunnel legs have distinct map styling, underground entry and exit phases, and no street-level venue discovery. Some city and intercity trains also use tunnels.

Every starting city has access to a supported rail corridor, sometimes via a ground connection. Towns such as Park City have no in-town passenger railway, and cities without a subway use their actual surface services. Coverage is a selection of real routes, with station coordinates, some mapped geometry, and approximate track alignment elsewhere. The bundled Bronx subway shapes use the October 2019 MTA feed. Timings, waiting periods and fares are simulated. Some routes have opening-year gates, including the Los Angeles Gold and Expo lines and the change to London St Pancras for Eurostar.

### Fitness and location services

Fitness affects stamina during acting, shifts, and other demanding activities. Character shows stamina, muscle, fat, and weekly gym sessions. Three strength sessions per Monday–Sunday week maintain muscle above the playtest’s 30 kg threshold. Extended time below 50% fullness reduces fat and muscle. The progression uses resistance-training and energy-deficit research for direction, with game-tuned thresholds and rates. [ACSM resistance training guidance](https://doi.org/10.1249/MSS.0b013e3181915670) · [Energy deficit and lean mass study](https://pubmed.ncbi.nlm.nih.gov/26817506/)

Arrive at a mapped venue to use its services during opening hours. Cafés serve food and drinks, salons offer haircuts, gyms sell monthly memberships, and nightclubs offer dancing, drinks, and networking. The Calendar shows the next gym renewal. Opening hours follow simulated venue-type schedules with weekday and weekend differences, including overnight nightclub hours. Booked auditions and representation meetings have their own schedules. Acting-school names and addresses reference real campuses. Campus pins and year-specific operating details are approximate.

The map uses an **A** marker for the local casting office, including Hamburg Casting. A **★** marks a confirmed award or festival venue where the player can check in for accepted participation.
