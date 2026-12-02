import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audition, finishTrip, initialSave, parseSave, startTrip, status, distanceKm, route } from '../src/simulation.ts';

test('travel charges one fare, advances time, and unlocks the audition on arrival', () => {
  assert.strictEqual(audition(initialSave, 'bold'), initialSave);
  const traveling = startTrip(initialSave);
  assert.strictEqual(startTrip(traveling), traveling);
  assert.equal(status(traveling, 0.5).minute, 492);
  assert.equal(status(traveling).balance, 34725);
  assert.strictEqual(audition(traveling, 'bold'), traveling);
  const arrived = finishTrip(traveling);
  assert.deepEqual(status(arrived), { minute: 504, balance: 34725, location: 'Silverline Casting' });
  assert.equal(audition(arrived, 'grounded').choice, 'grounded');
});

test('saves round-trip and reject malformed progression', () => {
  const completed = audition(finishTrip(startTrip(initialSave)), 'bold');
  assert.deepEqual(parseSave(JSON.parse(JSON.stringify(completed))), completed);
  assert.throws(() => parseSave({ ...completed, choice: null }));
  assert.throws(() => parseSave({ ...completed, version: 2 }));
  assert.throws(() => parseSave(null));
});

test('route distance is measured in kilometers from its geographic coordinates', () => {
  assert.ok(distanceKm(route) > 3 && distanceKm(route) < 5);
});
