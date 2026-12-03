import BundledChromium from '@sparticuz/chromium';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const executablePath = process.env.CHROMIUM_PATH ?? (process.platform === 'linux'
  ? await BundledChromium.executablePath() : undefined);
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
const file = pathToFileURL(resolve('dist/index.html')).href;
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('hollywood-playtest-v1')));
const totalSeconds = save => save.minute * 60 + save.second;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async () => {
    await page.goto(file);
    await page.getByRole('button', { name: /Los Angeles/ }).click();
    await page.locator('.map-canvas[data-ready=true]').waitFor();
  };
  const central = page.getByRole('button', { name: 'Select Los Angeles Central Library on map' });
  if (process.env.LIVE_ROUTING === '1') {
    await open();
    await central.click();
    await page.getByLabel('Transportation').selectOption('walk');
    await page.getByRole('link', { name: 'FOSSGIS / OpenStreetMap' }).waitFor({ timeout: 12000 });
    await page.getByRole('button', { name: 'Awards', exact: true }).click();
    await page.getByRole('button', { name: 'Plan trip to LAX' }).click();
    const airportGround = page.getByRole('region', { name: 'Trip planner' });
    await airportGround.getByText('LAX · Los Angeles terminal', { exact: true }).waitFor();
    await airportGround.getByRole('link', { name: 'FOSSGIS / OpenStreetMap' }).waitFor({ timeout: 12000 });
    console.log('Live FOSSGIS routes displayed for the library walk and LAX taxi transfer.');
  } else if (process.env.LIVE_STREET_MAP === '1') {
    await open();
    await page.locator('[data-streets=ready]').waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'Center on player' }).click();
    console.log('Live OpenFreeMap tile request and MapLibre tile rendering passed.');
  } else {
    await page.context().setOffline(true);
    await open();
    await page.getByText('Offline overview · Limited street detail').waitFor();
    assert.match(await page.getByTestId('game-clock').textContent(), /^\d{2}:\d{2}$/);
    await page.getByText('Jan 1, 2000', { exact: true }).waitFor();
    await central.waitFor();
    await page.getByText('Map key', { exact: true }).click();
    await page.getByText('Hair salon', { exact: true }).waitFor();
    await page.getByText('Map key', { exact: true }).click();
    await page.locator('.pin-current[aria-current=location]').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Select Neighborhood grocery on map' }).count(), 0);

    const before = totalSeconds(await stored(page));
    await page.waitForTimeout(1000);
    const change = totalSeconds(await stored(page)) - before;
    assert.ok(change >= 8 && change <= 12, `Expected 10 game seconds in one real second, got ${change}`);
    const scope = page.getByRole('navigation', { name: 'Character sub-tabs' });
    await scope.getByRole('button', { name: 'Portfolio' }).click();
    await page.getByText('Professional headshots', { exact: true }).waitFor();
    assert.equal(await page.getByRole('region', { name: 'Character' }).locator('.assignment-body button').count(), 0);
    await scope.getByRole('button', { name: 'Calendar' }).click();
    const calendar = page.getByRole('region', { name: 'Monthly calendar' });
    await calendar.getByRole('heading', { name: 'January 2000' }).waitFor();
    await calendar.getByText(/Rent prepaid/).first().waitFor();
    await calendar.getByRole('button', { name: 'Next month' }).click();
    await calendar.getByRole('heading', { name: 'February 2000' }).waitFor();
    await calendar.getByRole('button', { name: 'Feb 29, 2000' }).waitFor();
    await calendar.getByRole('button', { name: /Feb 1, 2000/ }).click();
    await calendar.getByText('-$300.00', { exact: true }).waitFor();

    const load = career => page.locator('input[type=file]').setInputFiles({
      name: 'career.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(career)),
    });
    const starter = await stored(page);
    const local = page.getByRole('region', { name: 'Current location' });
    const reply = starter.minute + 1;
    const application = { agency: 'local', reply, decision: 'invited', meeting: 'pending' };
    await load({ ...starter, second: 59, representation: [application] });
    const callback = page.getByRole('dialog', { name: 'Call from Ethan Miller' });
    await callback.getByText(/Thanks for sending me your portfolio/).waitFor();
    assert.equal(await callback.evaluate(dialog => dialog.matches(':modal')), true);
    await callback.getByRole('img', { name: 'Ethan Miller' }).waitFor();
    await callback.getByRole('button', { name: /check the address later/ }).click();
    assert.equal((await stored(page)).representation[0].replyHeard, true);
    await page.getByRole('navigation', { name: 'Player menu' }).getByRole('button', { name: 'Phone' }).click();
    await page.getByRole('button', { name: /Replay Ethan/ }).click();
    await callback.getByRole('button', { name: 'Thanks, show me the office' }).click();
    await callback.waitFor({ state: 'hidden' });
    assert.ok((await stored(page)).discovered.includes('representation'));
    await load({ ...starter, minute: reply, representation: [{ ...application, decision: 'rejected' }] });
    await callback.getByText(/pass on representation for now/).waitFor();
    await callback.getByRole('button', { name: 'Thanks for letting me know' }).click();
    await load({ ...starter, location: 'school', activity: { id: 'training', duration: 7200, remaining: 7200 } });
    await page.getByRole('button', { name: 'Fast-forward task to 30 min left' }).click();
    assert.ok((await stored(page)).activity.remaining <= 1800);
    assert.ok((await stored(page)).activity.remaining > 1790);
    await load(starter);
    await page.getByRole('navigation', { name: 'Character sub-tabs' }).getByRole('button', { name: 'Calendar' }).click();
    await calendar.getByRole('button', { name: 'Jan 2, 2000' }).click();
    await calendar.getByRole('button', { name: /Fast-forward to this date/ }).click();
    await page.getByTestId('game-clock').filter({ hasText: '00:00' }).waitFor();
    assert.equal((await stored(page)).minute, 1440);
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await load(starter);
    const hungerBar = page.getByRole('meter', { name: 'Hunger' });
    for (const [hunger, level] of [[59, 'normal'], [60, 'warning'], [80, 'locked']]) {
      await load({ ...starter, character: { ...starter.character, hunger } });
      await page.locator(`meter[aria-label="Hunger"][data-level="${level}"][value="${100 - hunger}"]`).waitFor();
      assert.equal(await hungerBar.getAttribute('aria-valuetext'), `${100 - hunger}% full`);
    }
    await load(starter);
    assert.equal(await local.getByRole('button', { name: 'Eat a meal · $3.50 from food stock' }).isDisabled(), true);
    const venue = { kind: 'cafe', name: 'Corner Café', coordinates: [-118.24808, 34.04397] };
    await load({ ...starter, mappedEmployers: [venue], location: venue.coordinates });
    const venueMarker = page.getByRole('button', { name: 'Select Corner Café on map' });
    await venueMarker.waitFor();
    await page.locator('.pin-current[aria-current=location]').filter({ hasText: 'Corner Café' }).waitFor();
    await local.getByRole('heading', { name: 'Corner Café' }).waitFor();
    assert.equal(await local.getByRole('button', { name: /Order coffee or tea/ }).isEnabled(), true);
    await load({ ...starter, minute: 7 * 60, lastWake: 7 * 60, mappedEmployers: [venue], location: venue.coordinates });
    await local.getByText('Closed · Today 08:00–20:00').waitFor();
    assert.equal(await local.getByRole('button', { name: /Order coffee or tea/ }).isDisabled(), true);
    await load(starter);
    await local.getByRole('button', { name: 'Sleep until rested' }).click();
    assert.equal((await stored(page)).minute, starter.minute + 480);
    await load(starter);
    await load({ ...starter, minute: 9 * 60, location: 'central-library' });
    await local.getByRole('button', { name: 'Browser', exact: true }).click();
    const directory = local.getByRole('region', { name: 'Location browser' });
    const filmSearch = directory.getByRole('region', { name: 'Film casting search' });
    const input = filmSearch.getByRole('searchbox', { name: 'Search films' });
    await input.fill('the perfect storm 2000');
    await filmSearch.getByText('The Perfect Storm', { exact: true }).waitFor();
    assert.ok(await filmSearch.getByText('Open in your city', { exact: true }).count());
    assert.match(await filmSearch.getByRole('link', { name: 'View title on IMDb' }).getAttribute('href'), /tt0177971/);
    await input.fill('tt0200550');
    await filmSearch.getByText('Open in another city', { exact: true }).waitFor();
    await filmSearch.getByRole('checkbox', { name: 'Casting in my city only' }).check();
    await filmSearch.getByText('No matching films.', { exact: true }).waitFor();
    await filmSearch.getByRole('checkbox', { name: 'Casting in my city only' }).uncheck();
    await input.fill('batman begins');
    await filmSearch.getByText('Upcoming', { exact: true }).first().waitFor();
    await input.fill('jerry maguire');
    await filmSearch.getByText('Closed', { exact: true }).waitFor();
    await directory.getByRole('button', { name: 'Neighborhood grocery' }).click();
    await page.getByRole('button', { name: 'Select Neighborhood grocery on map' }).waitFor();
    const discovered = await stored(page);

    await load({ ...discovered, location: 'grocery' });
    await local.getByRole('heading', { name: 'Neighborhood grocery' }).waitFor();
    await local.getByLabel('Grocery budget in dollars').fill('12');
    await local.getByRole('button', { name: 'Buy groceries' }).click();
    await local.getByText(/Food stock \$12\.00/).waitFor();
    const bought = await stored(page);
    assert.equal(bought.cash, starter.cash - 1200);

    await load({ ...bought, minute: 2 * 1440 + 8 * 60 });
    const job = local.getByRole('region', { name: 'Day job' });
    await job.getByRole('button', { name: 'Take day job' }).click();
    await job.getByRole('heading', { name: /Grocery clerk/ }).waitFor();
    assert.equal((await stored(page)).dayJob.location, 'grocery');
    await job.getByRole('button', { name: /Clock in/ }).click();
    await local.getByText(/Working a day shift/).waitFor();
    assert.equal((await stored(page)).cash, bought.cash);

    await load({ ...bought, location: 'home', minute: bought.lastWake + 18 * 60 + 1, manager: true });
    await page.getByText('Exhausted · Professional meetings unavailable').waitFor();
    await local.getByRole('button', { name: 'Eat a meal · $3.50 from food stock' }).click();
    await local.getByText(/Food stock \$8\.50/).waitFor();
    assert.equal((await stored(page)).cash, bought.cash);
    await load({ ...(await stored(page)), activity: null, manager: true });
    await page.getByRole('navigation', { name: 'Player menu' }).getByRole('button', { name: 'Phone' }).click();
    await page.getByRole('button', { name: 'Call your manager' }).click();
    const dialogue = page.getByRole('dialog', { name: 'Personal manager' });
    await dialogue.getByRole('img', { name: 'Your personal manager' }).waitFor();
    assert.ok(await dialogue.getByRole('img', { name: 'Your personal manager' }).evaluate(image => image.complete && image.naturalWidth > 0));
    const staff = dialogue.getByRole('region', { name: 'Staff options' });
    await staff.locator('article').filter({ hasText: 'Personal assistant' }).getByRole('button', { name: 'Advertise position' }).click();
    await dialogue.getByText(/I’ll advertise/).waitFor();
    const posted = await stored(page);
    assert.equal(posted.staff[0].job, 'assistant');
    await dialogue.getByRole('button', { name: 'Close manager dialogue' }).click();
    await load({ ...posted, minute: posted.staff[0].applicantsAt + 5 });
    await page.getByRole('navigation', { name: 'Player menu' }).getByRole('button', { name: 'Phone' }).click();
    await page.getByRole('button', { name: 'Call your manager' }).click();
    await staff.getByRole('button', { name: 'Hire applicant' }).click();
    await dialogue.getByText(/I’ve hired Jamie Rivera/).waitFor();
    assert.ok((await stored(page)).staff[0].renewal);
    await dialogue.getByRole('button', { name: 'Close manager dialogue' }).click();
    await load({ ...starter, minute: 9 * 60, location: 'central-library', agenciesResearched: true });
    const books = local.getByRole('region', { name: 'Acting books' });
    await books.getByRole('button', { name: 'Read at the library · Free' }).waitFor();
    await books.getByRole('button', { name: /Buy a library pass/ }).click();
    await books.getByRole('button', { name: /Check out an acting book/ }).click();
    assert.ok((await stored(page)).bookDue);
    await local.getByRole('button', { name: 'Browser', exact: true }).click();
    const ethan = local.getByRole('img', { name: 'Ethan Miller' });
    await ethan.waitFor();
    assert.equal(await ethan.evaluate(image => image.naturalWidth), 2500);
    for (const [name, level] of [['Ethan Miller', 10], ['Sofia Ramirez', 30], ['Oliver Bennett', 48], ['Camille Laurent', 67], ['Alexander Whitmore', 85]]) {
      const card = local.locator('article').filter({ hasText: name });
      await card.getByText(`Unlocks at Acting ${level}`, { exact: true }).waitFor();
    }
    for (const [site, name] of [
      [{ location: 'home', computer: true, internet: true }, 'Skid Row starter apartment'],
      [{ location: 'copy' }, 'Internet café'],
    ]) {
      await load({ ...starter, ...site });
      await local.getByRole('heading', { name, exact: true }).waitFor();
      await local.getByRole('button', { name: 'Browser', exact: true }).click();
      await input.fill('the perfect storm');
      await filmSearch.getByText('The Perfect Storm', { exact: true }).waitFor();
    }
    await load({ ...starter, location: 'copy', character: { ...starter.character, acting: 12 } });
    const resume = local.getByRole('region', { name: 'Résumé desk' });
    await resume.getByRole('button', { name: 'Write a résumé' }).click();
    const writing = await stored(page);
    assert.equal(writing.activity?.id, 'resume');
    await load({ ...writing, activity: { ...writing.activity, remaining: 1 } });
    await resume.getByText(/Current 12 \/ 100/).waitFor();
    await scope.getByRole('button', { name: 'Portfolio' }).click();
    await page.getByText('Résumé value · Playtest', { exact: true }).waitFor();
    await page.getByRole('region', { name: 'Character' }).getByRole('img', { name: '1.2 out of 10 stars' }).waitFor();
    const trained = await stored(page);
    assert.ok(await resume.getByRole('button', { name: 'Update résumé' }).isEnabled());
    await resume.getByRole('button', { name: 'Update résumé' }).click();
    assert.equal((await stored(page)).activity?.id, 'resume');
    await load({ ...trained, agent: true, agentAgreement: 'local' });
    await scope.getByRole('button', { name: 'Calendar' }).click();
    const leads = page.getByRole('region', { name: 'Agent leads' });
    await leads.getByRole('button', { name: 'Ask agent to scout roles' }).click();
    const scouting = await stored(page);
    assert.equal(scouting.activity?.id, 'agentScout');
    await load({ ...scouting, activity: { ...scouting.activity, remaining: 1 } });
    await scope.getByRole('button', { name: 'Calendar' }).click();
    await leads.getByText('Bring It On', { exact: true }).waitFor();
    await leads.locator('article').filter({ hasText: 'Bring It On' }).getByRole('link', { name: 'IMDb release' }).waitFor();

    const film = 'night-shift';
    const showMovies = () => scope.getByRole('button', { name: 'Movies' }).click();
    const movie = page.getByRole('region', { name: 'Movies' }).locator('article').filter({ hasText: 'Night Shift' });
    await load({ ...starter, applications: [{ role: film, response: starter.minute, score: 0 }] });
    await showMovies();
    await movie.getByText('Audition Invited', { exact: true }).waitFor();
    await movie.getByText('Casting', { exact: true }).first().waitFor();
    await movie.getByRole('button', { name: 'Open production overview' }).click();
    await movie.getByRole('button', { name: 'View in Calendar' }).click();
    await page.getByRole('button', { name: 'Add open call to calendar' }).click();
    await showMovies();
    await movie.getByText('Audition Scheduled', { exact: true }).waitFor();
    const casting = await stored(page);
    await load({ ...casting, minute: casting.appointment.when, lastWake: casting.appointment.when - 60, second: 0,
      location: 'casting', appointment: { ...casting.appointment, arrived: true }, activity: { id: 'audition', remaining: 1 } });
    await showMovies();
    await movie.getByText('Audition Completed', { exact: true }).waitFor();
    const reviewed = await stored(page);
    await load({ ...reviewed, minute: reviewed.movieCast[0].reviewedAt });
    await showMovies();
    await movie.getByText('Offer Received', { exact: true }).waitFor();
    await movie.getByRole('button', { name: 'Open production overview' }).click();
    await movie.getByRole('button', { name: 'Sign acting contract' }).click();
    await movie.getByText('Cast Confirmed', { exact: true }).waitFor();
    assert.equal((await stored(page)).portfolio.credits, 0);
    await movie.getByText('Shooting day', { exact: true }).waitFor();
    await movie.getByRole('button', { name: 'Show in Calendar' }).click();
    await calendar.getByText(/Night Shift · 09:00 · Casting office/).waitFor();

    await load({ ...starter, portfolio: { ...starter.portfolio, credits: 12 },
      standing: { ...starter.standing, acclaim: 60, fame: 75 } });
    await scope.getByRole('button', { name: 'Calendar' }).click();
    assert.equal(await calendar.getByText('Cecil B. DeMille Award', { exact: true }).count(), 0);
    await scope.getByRole('button', { name: 'Awards' }).click();
    const award = page.getByRole('region', { name: 'Awards and festivals' }).locator('article').filter({ hasText: 'Cecil B. DeMille Award' });
    await award.getByRole('button', { name: 'Confirm participation' }).click();
    await award.getByRole('button', { name: 'Show in Calendar' }).click();
    await calendar.getByRole('heading', { name: 'Jan 6, 2000' }).waitFor();
    await calendar.getByText('Cecil B. DeMille Award · Beverly Hills, USA · Honoree', { exact: true }).waitFor();
    await scope.getByRole('button', { name: 'Awards' }).click();
    await award.getByRole('button', { name: 'Withdraw participation' }).click();
    await scope.getByRole('button', { name: 'Calendar' }).click();
    assert.equal(await calendar.getByText(/Cecil B\. DeMille Award/).count(), 0);

    const sundance = { event: 'sundance', year: 2000, role: 'last-take', accepted: true };
    const traveler = { ...starter, cash: 100000, awardEntries: [sundance] };
    await load({ ...traveler, location: [-118.41019, 33.94514] });
    const desk = local.getByRole('region', { name: 'Airport departures' });
    await desk.getByRole('heading', { name: 'Los Angeles International Airport · LAX' }).waitFor();
    await scope.getByRole('button', { name: 'Awards' }).click();
    const festival = page.getByRole('region', { name: 'Awards and festivals' }).locator('article').filter({ hasText: 'Sundance Film Festival' });
    await festival.getByRole('button', { name: 'Find flights to SLC' }).click();
    assert.equal(await desk.getByLabel('Flight destination').inputValue(), 'SLC');
    await desk.getByText(/Flight departs.*Terminal exit at destination/).waitFor();
    await desk.getByRole('button', { name: /Buy ticket and check in/ }).click();
    const flight = await stored(page);
    assert.equal(flight.journey.method, 'flight');
    assert.equal(flight.ledger.at(-1).label, 'Airfare');
    const travelPanel = page.getByRole('complementary', { name: 'Travel mode' });
    await travelPanel.getByText('Plane Flight', { exact: true }).waitFor();
    assert.equal(await travelPanel.locator('img').count(), 0);
    await page.getByRole('region', { name: 'Trip planner' }).getByText(/Check-in, bag drop and security/).first().waitFor();
    await load({ ...traveler, location: [-111.98050, 40.78510] });
    await desk.getByRole('heading', { name: 'Salt Lake City International Airport · SLC' }).waitFor();
    await travelPanel.waitFor({ state: 'hidden' });
    await scope.getByRole('button', { name: 'Awards' }).click();
    await festival.getByRole('button', { name: /Plan trip to Eccles Theatre/ }).click();
    await page.getByRole('region', { name: 'Trip planner' }).getByText(/Eccles Theatre/).waitFor();
    await load({ ...traveler, location: [-111.50128, 40.66469], minute: 21 * 1440 + 12 * 60 });
    await local.getByRole('heading', { name: /Eccles Theatre/ }).waitFor();
    await scope.getByRole('button', { name: 'Awards' }).click();
    await festival.getByRole('button', { name: 'Check in and attend' }).click();
    const attending = await stored(page);
    assert.equal(attending.activity.id, 'awardCeremony');
    await load({ ...attending, activity: { ...attending.activity, remaining: 1 } });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('hollywood-playtest-v1')).awardEntries[0].attendedAt);
    await scope.getByRole('button', { name: 'Awards' }).click();
    await festival.getByText(/Attended/).waitFor();

    await page.goto(file);
    await page.getByRole('button', { name: 'New career' }).click();
    const starts = page.getByRole('region', { name: 'Choose your starting city.' });
    await starts.getByRole('button', { name: /Santa Monica/ }).waitFor();
    await starts.getByRole('button', { name: /Busan/ }).waitFor();
    await starts.getByRole('searchbox', { name: 'Search starting cities' }).fill('Veddel');
    await starts.getByRole('button', { name: /Hamburg.*Veddel/ }).click();
    await local.getByRole('heading', { name: 'Veddel starter apartment' }).waitFor();
    assert.equal((await stored(page)).city, 'hamburg');
    await page.getByRole('button', { name: 'Select Zentralbibliothek Hamburg on map' }).waitFor();
    await scope.getByRole('button', { name: 'Awards' }).click();
    await page.getByRole('button', { name: 'Plan trip to HAM', exact: true }).click();
    await page.getByRole('region', { name: 'Trip planner' }).getByText('HAM · Hamburg terminal', { exact: true }).waitFor();

    const hamburg = await stored(page);
    const rail = page.getByRole('region', { name: 'Rail travel' });
    await rail.getByLabel('Rail service').selectOption('cityRail');
    await rail.getByRole('button', { name: 'Plan trip to Veddel', exact: true }).waitFor();
    await load({ ...hamburg, location: [10.00839, 53.55152] });
    await local.getByRole('heading', { name: 'Hauptbahnhof Süd (U-Bahn)', exact: true }).waitFor();
    await rail.getByLabel('Rail service').selectOption('subway');
    await rail.getByLabel('Rail destination').selectOption({ label: 'Rathaus' });
    await rail.getByRole('button', { name: 'Plan train trip' }).click();
    const railPlanner = page.getByRole('region', { name: 'Trip planner' });
    assert.equal(await railPlanner.getByLabel('Transportation').inputValue(), 'subway');
    await railPlanner.getByText(/Hamburg U3 · Underground/).waitFor();
    await railPlanner.getByRole('button', { name: 'Start trip' }).click();
    await page.getByRole('complementary', { name: 'Travel mode' }).getByText('Subway Travel', { exact: true }).waitFor();
    assert.equal((await stored(page)).journey.method, 'subway');

    await load({ ...hamburg, location: [10.00671, 53.55290], cash: 35000 });
    await local.getByRole('heading', { name: 'Hamburg Hauptbahnhof', exact: true }).waitFor();
    await rail.getByLabel('Rail service').selectOption('intercityRail');
    await rail.getByRole('heading', { name: 'Hamburg Hauptbahnhof · Intercity train departures' }).waitFor();
    await rail.getByLabel('Intercity destination').selectOption({ label: 'Berlin Zoologischer Garten' });
    await rail.getByRole('button', { name: 'Plan train trip' }).click();
    await railPlanner.getByText(/DB InterCity · Surface/).waitFor();
    assert.ok(await railPlanner.getByRole('button', { name: 'Start trip' }).isEnabled());

    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('Offline Chromium passed the calendar, location discovery, grocery stock, day jobs, fatigue, manager recruitment, acting books, résumé scoring, IMDb-linked agent scouting, movie contracts, awards participation, library film search, airport-to-awards travel, and Hamburg rail booking.');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
