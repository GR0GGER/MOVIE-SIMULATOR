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
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (process.env.LIVE_STREET_MAP === '1') {
    await page.goto(file);
    await page.getByRole('button', { name: /Los Angeles/ }).click();
    await page.locator('[data-streets=ready]').waitFor({ timeout: 30000 });
    await page.getByRole('button', { name: 'Center on player' }).click();
    assert.deepEqual(errors, []);
    console.log('Live OpenFreeMap tile request and MapLibre tile rendering passed.');
  } else {
    await page.context().setOffline(true);
    await page.goto(file);
    await page.getByRole('button', { name: /Los Angeles/ }).click();
    await page.locator('.map-canvas[data-ready=true]').waitFor();
    await page.getByText('Offline overview · Limited street detail').waitFor();
    const destination = page.getByRole('button', { name: 'Select Silverline Casting on map' });
    assert.equal(await destination.count(), 0);
    await page.getByRole('button', { name: 'Calendar' }).click();
    await page.getByText('No scheduled appointments.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Leave for appointment' }).count(), 0);
    await page.getByRole('button', { name: 'Browser' }).click();
    await page.getByRole('button', { name: /Visit the public library/ }).click();
    await page.getByLabel('Search casting listings').fill('Scream');
    await page.getByText('1996-12-20', { exact: false }).waitFor();
    await page.getByRole('button', { name: '+1 hour' }).click();
    await page.getByRole('button', { name: 'Get open call details' }).click();
    await page.getByRole('button', { name: 'Calendar' }).click();
    assert.equal(await destination.count(), 0);
    await page.getByRole('button', { name: 'Add open call to calendar' }).click();
    await destination.waitFor();
    assert.equal(await page.getByRole('button', { name: 'Leave for appointment' }).isEnabled(), false);
    await page.getByRole('button', { name: 'Wait until one hour before' }).click();
    await page.getByLabel('Transportation').selectOption('taxi');
    await page.getByRole('button', { name: 'Leave for appointment' }).click();
    await page.getByRole('button', { name: 'Give a grounded read' }).click();
    await page.getByText('You earned a credit.', { exact: false }).waitFor();
    assert.equal(await page.locator('.top-status span').last().textContent(), ' $337.50');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export save' }).click();
    const download = await downloadPromise;
    const exported = await readFile(await download.path());
    await page.getByRole('button', { name: 'New career' }).click();
    await page.getByLabel('Starting year').selectOption('2000');
    await page.getByRole('button', { name: /New York City/ }).click();
    await page.getByText('Hunts Point', { exact: true }).waitFor();
    await page.getByText('Mar 18, 2000').waitFor();
    await page.getByRole('button', { name: 'Portfolio' }).click();
    await page.getByRole('button', { name: /Buy a WAP handset/ }).waitFor();
    await page.reload();
    await page.getByText('Hunts Point', { exact: true }).waitFor();
    await page.locator('input[type=file]').setInputFiles({
      name: 'hollywood-save.json', mimeType: 'application/json', buffer: exported,
    });
    await page.getByText('1 screen or stage credits').waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log('Offline chromium passed: two city starts, historical casting discovery, no early route, booking, travel, read, and saves.');
  }
} finally {
  await browser.close();
}
