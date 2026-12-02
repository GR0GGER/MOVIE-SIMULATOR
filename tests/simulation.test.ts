import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cities } from '../src/cities.ts';
import { journeyPosition, placePosition, tripPlan } from '../src/mobility.ts';
import {
  advance, apply, availableRoles, confirm, createCareer, day, discover, getInvitation,
  parseCareer, responseFor, roleById, startActivity, startJourney, tick, type Career,
} from '../src/career.ts';

function elapse(career: Career, seconds: number) {
  for (let second = 0; second < seconds; second++) career = tick(career);
  return career;
}

test('new careers start at home without appointments, jobs, or undiscovered destinations', () => {
  for (const city of ['los-angeles', 'new-york'] as const) {
    const career = createCareer(city, 1996);
    assert.equal(career.appointment, null);
    assert.deepEqual(availableRoles(career), []);
    assert.deepEqual(career.discovered, ['home']);
    assert.strictEqual(startJourney(career, 'photographer', 'bus'), career);
    assert.strictEqual(startActivity(career, 'headshot'), career);
  }
});

test('release-based casting windows and access policies control discovery', () => {
  const researched = { ...createCareer('los-angeles', 1996), researched: true };
  assert.ok(availableRoles(researched).some(role => role.id === 'scream'));
  assert.ok(!availableRoles(advance(researched, 35 * day)).some(role => role.id === 'scream'));
  const ny = { ...researched, city: 'new-york' } as const;
  assert.ok(!availableRoles(ny).some(role => role.id === 'men-in-black'));
  assert.ok(availableRoles({ ...ny, agent: true }).some(role => role.id === 'men-in-black'));
});

test('walking, boarding, driving and alighting move the marker and reset acceleration every leg', () => {
  const base = discover(createCareer('los-angeles', 1996), 'photographer');
  const plan = tripPlan(base.city, 'home', 'photographer', 'bus')!;
  assert.deepEqual(plan.legs.map(leg => leg.mode), ['walk', 'wait', 'bus', 'walk']);
  let career = startJourney({ ...base, speed: 3 }, 'photographer', 'bus');
  assert.equal(career.speed, 1);
  assert.equal(career.cash, base.cash - plan.fare);
  assert.deepEqual(journeyPosition(career.city, career.journey!), placePosition(base.city, 'home'));
  assert.notDeepEqual(journeyPosition(career.city, tick(career).journey!), placePosition(base.city, 'home'));
  for (const [index, leg] of plan.legs.entries()) {
    career = elapse({ ...career, speed: 3 }, leg.seconds - 1);
    assert.equal(career.speed, 3);
    assert.equal(career.journey?.leg, index);
    career = tick(career);
    assert.equal(career.speed, 1);
  }
  assert.equal(career.journey, null);
  assert.equal(career.location, 'photographer');
  assert.equal(career.minute * 60 + career.second, 8 * 3600 + plan.seconds);
  const session = startActivity(career, 'headshot');
  assert.equal(session.portfolio.headshot, false);
  assert.equal(session.cash, career.cash - 5000);
  assert.equal(elapse(session, session.activity!.remaining).portfolio.headshot, true);
});

test('casting travel uses the confirmed appointment, and missing it still has consequences', () => {
  const base = { ...createCareer('los-angeles', 1996), researched: true, minute: 9 * 60 };
  const inquiry = apply(base, roleById('last-take')!);
  assert.equal(responseFor(inquiry, inquiry.applications[0]), 'pending');
  const applied = apply(base, roleById('scream')!);
  const invitation = getInvitation(applied, applied.applications[0])!;
  assert.equal(applied.appointment, null);
  const scheduled = confirm(applied, invitation);
  assert.ok(scheduled.discovered.includes('casting'));
  const departure = advance(scheduled, scheduled.appointment!.when - 60 - scheduled.minute);
  const traveling = startJourney(departure, 'casting', 'taxi');
  const arrived = elapse(traveling, tripPlan(departure.city, 'home', 'casting', 'taxi')!.seconds);
  assert.equal(arrived.location, 'casting');
  assert.equal(arrived.appointment?.arrived, true);
  const read = startActivity(arrived, 'audition');
  assert.equal(elapse(read, read.activity!.remaining).portfolio.credits, 1);
  assert.equal(advance(scheduled, 3 * day).outcome, 'missed');
});

test('saved journeys resume at the same second without another fare', () => {
  const ny = discover(createCareer('new-york', 2000), 'library');
  const traveling = elapse(startJourney(ny, 'library', 'taxi'), 42);
  const restored = parseCareer(JSON.parse(JSON.stringify(traveling)));
  assert.deepEqual(restored, traveling);
  assert.equal(tick(restored).cash, traveling.cash);
  assert.throws(() => parseCareer({ ...ny, city: 'invalid' }));
  assert.equal(parseCareer({ version: 1, stage: 'auditioned', choice: 'grounded' }).portfolio.credits, 1);
  const library = placePosition('new-york', 'library');
  assert.notDeepEqual(library, cities['new-york'].route[0]);
});

test('the Bronx subway itinerary joins two mapped trains with a walking transfer', () => {
  const base = discover(createCareer('new-york', 1996), 'casting');
  const plan = tripPlan(base.city, 'home', 'casting', 'train')!;
  assert.deepEqual(plan.legs.map(leg => leg.mode), ['walk', 'wait', 'train', 'walk', 'wait', 'train', 'walk']);
  assert.deepEqual(plan.legs[2].path?.at(-1), plan.legs[3].path?.[0]);
  assert.deepEqual(plan.legs[3].path?.at(-1), plan.legs[5].path?.[0]);
  let career = startJourney(base, 'casting', 'train');
  for (const leg of plan.legs) {
    career = elapse({ ...career, speed: 2 }, leg.seconds);
    assert.equal(career.speed, 1);
  }
  assert.equal(career.location, 'casting');
  assert.equal(career.cash, base.cash - plan.fare);
});

test('both library routes end at the actual named library coordinates', async () => {
  const { clock } = await import('../src/simulation.ts');
  assert.equal(clock(12 * 60, 4), '12:00:04');
  assert.equal(clock(19 * 60 + 12), '19:12');
  assert.equal(clock(0, 0), '00:00:00');
  for (const [city, coordinates] of [
    ['los-angeles', [-118.2889504, 34.0910406]],
    ['new-york', [-73.894164, 40.818686]],
  ] as const) {
    const plan = tripPlan(city, 'home', 'library', 'walk')!;
    assert.deepEqual(placePosition(city, 'library'), coordinates);
    assert.deepEqual(plan.legs[0].path.at(-1), coordinates);
  }
  const route = tripPlan('los-angeles', 'home', 'photographer', 'bus')!;
  assert.deepEqual(route.legs[1].path[0], [-118.295966, 34.098016]);
});

test('older saves in transit can migrate to a recorded route', () => {
  const c = discover(createCareer('los-angeles', 1996), 'photographer');
  const onTrip = startJourney(c, 'photographer', 'bus');
  const { plan, ...oldJourney } = onTrip.journey!;
  const migrated = parseCareer({ ...onTrip, journey: { ...oldJourney, elapsed: 2000 } });
  assert.equal(migrated.journey?.elapsed, migrated.journey!.plan!.legs[0].seconds - 1);
  assert.equal(migrated.cash, onTrip.cash);
});

test('a routed waypoint walk discovers passed venues and preserves the exact arrival in saves', () => {
  const c = createCareer('los-angeles', 1996);
  const target: [number, number] = [-118.307, 34.09815];
  const base = tripPlan(c.city, 'home', target, 'walk')!;
  assert.strictEqual(startJourney(c, target, 'walk', base), c);
  const plan = { ...base, legs: base.legs.map(leg => ({
    ...leg, routed: true, path: [leg.path[0], placePosition(c.city, 'photographer'), target],
  })) };
  const trip = startJourney(c, target, 'walk', plan);
  const midway = elapse(trip, Math.ceil(plan.seconds * .94));
  assert.ok(midway.discovered.includes('photographer'));
  assert.ok(midway.journey);
  const restored = parseCareer(JSON.parse(JSON.stringify(midway)));
  const arrived = elapse(restored, plan.seconds - midway.journey.elapsed);
  assert.deepEqual(arrived.location, target);
  assert.equal(arrived.journey, null);
  assert.deepEqual(parseCareer(JSON.parse(JSON.stringify(arrived))).location, target);
});

test('phone ownership gates calling and texts, while rest and meals affect character condition', () => {
  const c = createCareer('new-york', 1996);
  const withoutPhone = { ...c, phoneOwned: false };
  assert.strictEqual(startActivity(withoutPhone, 'phone'), withoutPhone);
  assert.strictEqual(startActivity(withoutPhone, 'sms'), withoutPhone);
  assert.equal(elapse(startActivity(c, 'sms'), 45).smsAt, c.minute);
  const hungry = { ...c, character: { ...c.character, hunger: 70, rested: 50 } };
  const fed = elapse(startActivity(hungry, 'eat'), 900);
  assert.ok(fed.character.hunger < hungry.character.hunger);
  assert.ok(elapse(startActivity(fed, 'rest'), 3600).character.rested > fed.character.rested);
  assert.equal(parseCareer({ ...c, character: undefined, phoneOwned: undefined }).phoneOwned, true);
});
