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
    await page.getByRole('button', { name: 'Browser' }).click();
    await page.getByRole('button', { name: 'Find the public library' }).click();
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
    await page.getByTestId('game-clock').waitFor();
    assert.match(await page.getByTestId('game-clock').textContent(), /^\d{2}:\d{2}:\d{2}$/);
    await page.getByRole('button', { name: 'Browser' }).click();
    await page.getByRole('button', { name: 'Find the public library' }).click();
    const library = page.getByRole('button', { name: 'Select Cahuenga Branch Library on map' });
    await library.waitFor();
    assert.match(await library.getAttribute('class'), /maplibregl-marker-anchor-center/);
    await page.getByText('4591 Santa Monica Blvd, Los Angeles', { exact: true }).waitFor();
    await page.route('https://routing.openstreetmap.de/**', async request => {
      const walking = request.request().url().includes('routed-foot');
      await request.fulfill(walking ? {
        status: 200, json: { code: 'Ok', routes: [{ duration: 600, geometry: {
          coordinates: [[-118.293949, 34.09815], [-118.29176, 34.09816], [-118.2889504, 34.0910406]],
        } }] },
      } : { status: 503 });
    });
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
    await planner.getByText('Sunset / Edgemont', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Start trip' }).click();
    await planner.getByRole('status').filter({ hasText: 'Walk to the bus stop' }).waitFor();
    await page.getByRole('button', { name: '3×' }).click();
    await planner.getByRole('status').filter({ hasText: 'Waiting to board' }).waitFor({ timeout: 15000 });
    assert.equal(await page.getByRole('button', { name: '1×' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '3×' }).click();
    await planner.getByRole('status').filter({ hasText: 'City bus' }).waitFor({ timeout: 23000 });
    assert.equal(await page.getByRole('button', { name: '1×' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '3×' }).click();
    await planner.getByRole('status').filter({ hasText: 'Walk from drop-off' }).waitFor({ timeout: 15000 });
    assert.equal(await page.getByRole('button', { name: '1×' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: '3×' }).click();
    await page.getByText('You are here.').waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: 'Take headshots · $50' }).click();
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

    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('Offline Chromium passed: clock cadence, discovery pins, bus legs, automatic speed resets, arrival and recoverable timed service.');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
