import BundledChromium from '@sparticuz/chromium';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const executablePath = process.env.CHROMIUM_PATH ?? (process.platform === 'linux'
  ? await BundledChromium.executablePath() : undefined);
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve('dist/index.html')).href);
  await page.locator('.map-canvas[data-ready=true]').waitFor();
  await page.locator('.street-label', { hasText: 'Sunset Blvd' }).waitFor();
  await page.getByRole('button', { name: 'Show entire world' }).click();
  await page.getByRole('button', { name: 'Select Silverline Casting on map' }).waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.location-status strong').textContent(), 'East Hollywood');
  await page.getByRole('button', { name: 'Center on player' }).click();
  await page.getByRole('button', { name: 'Select Silverline Casting on map' }).click();
  assert.equal(await page.locator('aside').evaluate(element => element === document.activeElement), true);
  assert.equal(await page.getByRole('button', { name: 'Give a grounded read' }).count(), 0);
  await page.getByRole('button', { name: 'Start trip' }).click();
  await page.getByRole('progressbar').waitFor();
  await page.getByText('Arrived at 8:24 AM').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Give a grounded read' }).click();
  await page.getByText('Audition complete').waitFor();
  assert.equal(await page.locator('.top-status span').last().textContent(), ' $347.25');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export save' }).click();
  const download = await downloadPromise;
  const exported = await readFile(await download.path());
  await page.getByRole('button', { name: 'Replay this scenario' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'hollywood-save.json', mimeType: 'application/json', buffer: exported,
  });
  await page.getByText('Audition complete').waitFor();
  await page.reload();
  await page.getByText('Audition complete').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Offline Chromium playtest passed: world browsing, travel, audition, save export/import, reload, and mobile width.');
} finally {
  await browser.close();
}
