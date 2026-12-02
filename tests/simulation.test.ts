import { test } from 'node:test';
import assert from 'node:assert/strict';
import corridors from '../src/data/hollywood-corridors.json' with { type: 'json' };
import { cities } from '../src/cities.ts';
import { distanceKm, routePosition } from '../src/simulation.ts';
import {
  advance, apply, availableRoles, confirm, createCareer, day, getInvitation,
  parseCareer, readForRole, responseFor, returnHome, roleById, travel,
} from '../src/career.ts';

test('new careers start at home without invitations, discovered work or a route', () => {
  for (const city of ['los-angeles', 'new-york'] as const) {
    const career = createCareer(city, 1996);
    assert.equal(career.appointment, null);
    assert.equal(career.location, 'home');
    assert.deepEqual(availableRoles(career), []);
    assert.deepEqual(career.applications, []);
    assert.strictEqual(travel(career, 'bus'), career);
    assert.deepEqual(routePosition(city, 0), cities[city].route[0]);
    assert.deepEqual(routePosition(city, 1), cities[city].route.at(-1));
  }
});

test('release-based casting windows and access policies control discovery', () => {
  const researched = { ...createCareer('los-angeles', 1996), researched: true };
  assert.ok(availableRoles(researched).some(role => role.id === 'scream'));
  assert.ok(!availableRoles(advance(researched, 35 * day)).some(role => role.id === 'scream'));
  assert.ok(!availableRoles({ ...researched, year: 2000 }).some(role => role.id === 'scream'));
  const ny = { ...researched, city: 'new-york' } as const;
  assert.ok(!availableRoles(ny).some(role => role.id === 'men-in-black'));
  assert.ok(availableRoles({ ...ny, agent: true }).some(role => role.id === 'men-in-black'));
});

test('applications wait for replies and authorized travel charges the selected fare', () => {
  const base = { ...createCareer('los-angeles', 1996), researched: true, minute: 9 * 60 };
  const inquiry = apply(base, roleById('last-take')!);
  assert.equal(responseFor(inquiry, inquiry.applications[0]), 'pending');
  assert.equal(getInvitation(inquiry, inquiry.applications[0]), null);
  const applied = apply(base, roleById('scream')!);
  const invitation = getInvitation(applied, applied.applications[0])!;
  assert.ok(invitation);
  assert.equal(applied.appointment, null);
  const scheduled = confirm(applied, invitation);
  assert.strictEqual(travel(scheduled, 'taxi'), scheduled);
  const departure = advance(scheduled, scheduled.appointment!.when - 60 - scheduled.minute);
  const arrived = travel(departure, 'taxi');
  assert.equal(arrived.cash, 33750);
  assert.equal(arrived.location, 'casting');
  assert.equal(arrived.appointment?.arrived, true);
  const completed = readForRole(arrived, false);
  assert.equal(completed.portfolio.credits, 1);
  assert.equal(completed.appointment, null);
  assert.equal(returnHome(completed).location, 'home');
  assert.equal(advance(scheduled, 3 * day).outcome, 'missed');
});

test('saves retain city, year and portfolio and migrate completed legacy careers', () => {
  const ny = createCareer('new-york', 2000);
  assert.deepEqual(parseCareer(JSON.parse(JSON.stringify(ny))), ny);
  assert.throws(() => parseCareer({ ...ny, city: 'invalid' }));
  assert.equal(parseCareer({ version: 1, stage: 'auditioned', choice: 'grounded' }).portfolio.credits, 1);
});

test('the audition path matches the drawn Sunset Boulevard corridor', () => {
  const sunset = corridors.features.find(feature => feature.properties.line === '2');
  const route = cities['los-angeles'].route;
  assert.ok(distanceKm(route) > 2.9 && distanceKm(route) < 3.1);
  const forward = [...route].reverse();
  assert.ok(sunset?.geometry.coordinates.some(line => line.some((point, index) =>
    point[0] === forward[0][0] && point[1] === forward[0][1]
    && forward.every(([lon, lat], offset) => line[index + offset]?.[0] === lon && line[index + offset]?.[1] === lat))));
});
