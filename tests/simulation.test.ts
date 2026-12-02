import { test } from 'node:test';
import assert from 'node:assert/strict';
import corridors from '../src/data/hollywood-corridors.json' with { type: 'json' };
import { audition, finishTrip, initialSave, parseSave, startTrip, status, distanceKm, route, routePosition } from '../src/simulation.ts';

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
  assert.ok(distanceKm(route) > 2.9 && distanceKm(route) < 3.1);
  assert.deepEqual(routePosition(0), route[0]);
  assert.deepEqual(routePosition(1), route.at(-1));
});

test('the audition path follows the Sunset Boulevard corridor drawn on the map', () => {
  const sunset = corridors.features.find(feature => feature.properties.line === '2');
  const westbound = [...route].reverse();
  assert.ok(sunset?.geometry.coordinates.some(line => line.some((point, index) =>
    point[0] === westbound[0][0] && point[1] === westbound[0][1]
    && westbound.every(([lon, lat], offset) => line[index + offset]?.[0] === lon && line[index + offset]?.[1] === lat))));
});
