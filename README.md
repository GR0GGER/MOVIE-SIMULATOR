# Hollywood · From Extra to Icon

A single-player career simulator. The first playtest follows one audition in Los Angeles on March 18, 1996.

## Play

Download and extract `hollywood-playtest` from the latest successful **Browser playtest** run in GitHub Actions. Open `index.html` in a recent browser with WebGL enabled. The file includes its own map data and runs offline. Windows users can open it in Edge or Chrome.

Browse the world with the globe button and return to your position with the crosshair. Take the bus to Silverline Casting, then choose how to read for the role. Progress autosaves when browser storage is available. Export your save before moving to another browser or opening an updated download, then import it in the new build.

## Develop

Use Node.js 24 and run `npm ci`. Start the development server with `npm run dev` on port 3000. Use `npm test` for the simulation tests and `npm run build` for the portable build. Run `npm run test:browser` after building to exercise the production file in the bundled Linux Chromium. On other platforms, set `CHROMIUM_PATH` to an installed Chromium binary or run `npx playwright-core install chromium` first.

## Map and scenario

World boundaries and regional major roads come from [Natural Earth](https://www.naturalearthdata.com/), public-domain 1:50m admin-0 countries and 1:10m roads. The repository bundles the boundaries and the subset of major roads intersecting Greater Los Angeles. The basemap uses modern geography and zooms from a world overview to regional detail. The detailed roads shown around Hollywood are street corridors traced by [LA Metro bus route geometry](https://github.com/LACMTA/gtfs-bus/tree/2199ceb2a3c07ca6f029cbcb10b7dc4c605c40fb). The audition route follows the mapped Line 2 geometry along Sunset Boulevard and its distance is computed from the coordinates. The surrounding layer covers selected bus corridors. The office, appointment, fare and travel time are scenario data.
