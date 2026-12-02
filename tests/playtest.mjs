import BundledChromium from '@sparticuz/chromium';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  if (process.env.LIVE_ROUTING === '1') {
    await page.goto(file);
    await page.getByRole('button', { name: /Los Angeles/ }).click();
    await page.getByRole('region', { name: 'Current location' }).getByRole('button', { name: 'Find the public library' }).click();
    await page.getByLabel('Transportation').selectOption('walk');
    await page.getByRole('button', { name: 'Get online street estimate' }).click();
    await page.getByRole('link', { name: 'FOSSGIS / OpenStreetMap' }).waitFor({ timeout: 12000 });
    console.log('Live FOSSGIS walking route displayed in the game.');
  } else if (process.env.LIVE_STREET_MAP === '1') {
    await page.goto(file);
    await page.getByRole('button', { name: /Los Angeles/ }).click();
    await page.locator('[data-streets=ready]').waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'Center on player' }).click();
    console.log('Live OpenFreeMap tile request and MapLibre tile rendering passed.');
  } else {
    await page.context().setOffline(true);
    await page.goto(file);
    await page.getByRole('button', { name: /Los Angeles/ }).click();
    await page.locator('.map-canvas[data-ready=true]').waitFor();
    await page.getByText('Offline overview · Limited street detail').waitFor();
    const map = await page.getByRole('region', { name: 'World map' }).boundingBox();
    assert.ok(map.width > 1250, `Expected a full-width map, got ${map.width}px`);
    const mainMenu = page.getByRole('navigation', { name: 'Player menu' });
    await mainMenu.getByRole('button', { name: 'Character' }).click();
    await page.getByRole('meter', { name: 'Hunger' }).waitFor();
    await page.getByRole('meter', { name: 'Acting' }).waitFor();
    const tabs = page.getByRole('navigation', { name: 'Character sub-tabs' });
    await tabs.getByRole('button', { name: 'Portfolio' }).waitFor();
    await tabs.getByRole('button', { name: 'Calendar' }).waitFor();
    assert.equal(await tabs.getByRole('button', { name: 'Browser' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Browser', exact: true }).count(), 0);
    await page.getByRole('region', { name: 'Current location' }).getByRole('heading', { name: 'Skid Row starter apartment' }).waitFor();
    await page.getByRole('button', { name: '10×', exact: true }).waitFor();
    await mainMenu.getByRole('button', { name: 'Phone' }).click();
    await page.getByRole('button', { name: 'Call the casting directory' }).waitFor();
    await page.getByRole('button', { name: /Text casting information/ }).waitFor();
    await mainMenu.getByRole('button', { name: 'Character' }).click();
    await page.getByTestId('game-clock').waitFor();
    assert.match(await page.getByTestId('game-clock').textContent(), /^\d{2}:\d{2}:\d{2}$/);
    await page.getByRole('region', { name: 'Current location' }).getByRole('button', { name: 'Find the public library' }).click();
    const library = page.getByRole('button', { name: 'Select Cahuenga Branch Library on map' });
    await library.waitFor();
    assert.match(await library.getAttribute('class'), /maplibregl-marker-anchor-center/);
    await page.getByText('4591 Santa Monica Blvd, Los Angeles', { exact: true }).waitFor();
    await page.route('https://routing.openstreetmap.de/**', async request => {
      const walking = request.request().url().includes('routed-foot');
      await request.fulfill(walking ? {
        status: 200, json: { code: 'Ok', routes: [{ duration: 600, geometry: {
          coordinates: [[-118.24655, 34.04293], [-118.29176, 34.09816], [-118.2889504, 34.0910406]],
        } }] },
      } : { status: 503 });
    });
    await page.getByLabel('Transportation').selectOption('walk');
    await page.getByRole('button', { name: 'Get online street estimate' }).click();
    await page.getByRole('link', { name: 'FOSSGIS / OpenStreetMap' }).waitFor();
    await page.getByText('10m 00s · $0.00', { exact: true }).waitFor();
    await page.getByLabel('Transportation').selectOption('taxi');
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Get online street estimate' }).click();
    await page.getByText('Street estimate unavailable.', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Close trip planner' }).click();
    const before = totalSeconds(await stored(page));
    await page.waitForTimeout(1000);
    const change = totalSeconds(await stored(page)) - before;
    assert.ok(change >= 8 && change <= 12, `Expected 10 game seconds in one real second, got ${change}`);
    for (const [speed, expected] of [['2×', 20], ['3×', 30]]) {
      await page.getByRole('button', { name: speed }).click();
      const acceleratedStart = totalSeconds(await stored(page));
      await page.waitForTimeout(1000);
      const accelerated = totalSeconds(await stored(page)) - acceleratedStart;
      assert.ok(Math.abs(accelerated - expected) <= 4, `Expected ${expected} seconds at ${speed}, got ${accelerated}`);
    }
    await page.getByRole('button', { name: '1×' }).click();
    await page.getByRole('button', { name: 'Calendar' }).click();
    await page.getByText('No scheduled appointments.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Select Silverline Casting on map' }).count(), 0);

    await page.getByRole('button', { name: 'Portfolio' }).click();
    assert.equal(await page.getByRole('button', { name: 'Select Portrait studio on map' }).count(), 0);
    await page.getByRole('button', { name: 'Find a photographer' }).click();
    await page.getByRole('button', { name: 'Select Portrait studio on map' }).waitFor();
    const planner = page.getByRole('region', { name: 'Trip planner' });
    await page.getByLabel('Transportation').selectOption('bus');
    await planner.getByText('6th / Broadway', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Start trip' }).click();
    await planner.getByRole('status').filter({ hasText: 'Walk to the bus stop' }).waitFor();
    await page.getByRole('button', { name: '10×' }).click();
    await planner.getByRole('status').filter({ hasText: 'Waiting to board' }).waitFor({ timeout: 50000 });
    assert.equal(await page.getByRole('button', { name: '1×' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '10×' }).click();
    await planner.getByRole('status').filter({ hasText: 'Metro Line 4' }).waitFor({ timeout: 23000 });
    assert.equal(await page.getByRole('button', { name: '1×' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '10×' }).click();
    await planner.getByRole('status').filter({ hasText: 'Walk from drop-off' }).waitFor({ timeout: 50000 });
    assert.equal(await page.getByRole('button', { name: '1×' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '3×' }).click();
    await page.getByText('You are here.').waitFor({ timeout: 50000 });
    const currentLocation = page.getByRole('region', { name: 'Current location' });
    await currentLocation.getByRole('heading', { name: 'Portrait studio' }).waitFor();
    await currentLocation.getByRole('button', { name: 'Take headshots · $50' }).click();
    await page.getByText('Taking headshots', { exact: false }).waitFor();
    const snapshot = await stored(page);
    assert.equal(snapshot.location, 'photographer');
    assert.equal(snapshot.portfolio.headshot, false);
    assert.equal(snapshot.cash, 29725);
    await page.reload();
    await page.getByText('Taking headshots', { exact: false }).waitFor();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export save' }).click();
    const download = await downloadPromise;
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(exported.location, 'photographer');
    assert.ok(exported.activity.remaining < 5400);

    const waypointPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    waypointPage.on('pageerror', error => errors.push(error.message));
    await waypointPage.context().setOffline(true);
    await waypointPage.route('https://routing.openstreetmap.de/**', request => {
      const match = /route\/v1\/driving\/([^?]+)/.exec(request.request().url());
      const coordinates = decodeURIComponent(match[1]).split(';').map(point => point.split(',').map(Number));
      return request.fulfill({ json: { code: 'Ok', routes: [{ duration: 200, geometry: {
        coordinates: [coordinates[0], [-118.305603, 34.09825], coordinates[1]],
      } }] } });
    });
    await waypointPage.goto(file);
    await waypointPage.getByRole('button', { name: /Los Angeles/ }).click();
    await waypointPage.locator('.map-canvas[data-ready=true]').waitFor();
    const canvas = waypointPage.locator('canvas.maplibregl-canvas');
    await canvas.hover({ position: { x: 470, y: 350 } });
    const zoomLabel = waypointPage.locator('.maplibregl-ctrl-scale');
    const beforeZoom = await zoomLabel.textContent();
    await waypointPage.mouse.wheel(0, -360);
    await waypointPage.waitForTimeout(600);
    const afterWheel = await zoomLabel.textContent();
    assert.notEqual(afterWheel, beforeZoom, 'Wheel zoom should work without Ctrl');
    await canvas.click({ position: { x: 470, y: 350 } });
    await waypointPage.getByText('Map waypoint', { exact: true }).waitFor();
    const startTrip = waypointPage.getByRole('button', { name: 'Start trip' });
    assert.equal(await startTrip.isDisabled(), true);
    await waypointPage.getByRole('button', { name: 'Get online street estimate' }).click();
    await startTrip.click();
    await waypointPage.getByRole('button', { name: '10×' }).click();
    await waypointPage.getByRole('button', { name: 'Select Portrait studio on map' }).waitFor();
    await waypointPage.waitForFunction(() => Array.isArray(JSON.parse(localStorage.getItem('hollywood-playtest-v1')).location));
    const waypointSave = await stored(waypointPage);
    await waypointPage.locator('input[type=file]').setInputFiles({
      name: 'library.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ...waypointSave, location: 'library', journey: null })),
    });
    const libraryTab = waypointPage.getByRole('navigation', { name: 'Location tabs' }).getByRole('button', { name: 'Browser' });
    await libraryTab.click();
    await waypointPage.getByRole('button', { name: 'Research talent agencies and managers' }).waitFor();
    await waypointPage.close();

    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('Offline Chromium passed: clock cadence, discovery pins, bus legs, automatic speed resets, arrival and recoverable timed service.');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
