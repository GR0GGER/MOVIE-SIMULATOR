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
    assert.ok(career.discovered.includes('home') && career.discovered.includes('library'));
    assert.ok(!career.discovered.includes('photographer'));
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
  const ready = advance(scheduled, scheduled.appointment!.when - 60 - scheduled.minute);
  const departure = { ...ready, lastWake: ready.minute - 120 };
  const traveling = startJourney(departure, 'casting', 'taxi');
  const arrived = elapse(traveling, tripPlan(departure.city, 'home', 'casting', 'taxi')!.seconds);
  assert.equal(arrived.location, 'casting');
  assert.equal(arrived.appointment?.arrived, true);
  const read = startActivity(arrived, 'audition');
  assert.equal(elapse(read, read.activity!.remaining).outcome, 'consideration');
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
  assert.deepEqual(route.legs[1].path[0], [-118.25227, 34.046694]);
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
  const midway = elapse(trip, plan.seconds - 1);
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
  const hungry = { ...c, foodStock: 500, character: { ...c.character, hunger: 70, rested: 50 } };
  const fed = elapse(startActivity(hungry, 'eat'), 900);
  assert.ok(fed.character.hunger < hungry.character.hunger);
  assert.ok(startActivity(fed, 'rest').character.rested > fed.character.rested);
  assert.equal(parseCareer({ ...c, character: undefined, phoneOwned: undefined }).phoneOwned, true);
});

test('browser and agency applications require a computer and internet at the current location', async () => {
  const { canBrowse } = await import('../src/career.ts');
  const { agencies, applyForRepresentation } = await import('../src/representation.ts');
  const home = createCareer('los-angeles', 1996);
  assert.deepEqual(placePosition(home.city, 'home'), [-118.24655, 34.04293]);
  assert.equal(canBrowse({ ...home, computer: true }), false);
  assert.equal(canBrowse({ ...home, computer: true, internet: true }), true);
  assert.equal(canBrowse({ ...home, minute: 12 * 60, location: 'library' }), true);
  const c = { ...home, agenciesResearched: true, portfolio: { ...home.portfolio, resume: true, headshot: true, reel: true } };
  assert.strictEqual(applyForRepresentation(c, agencies[0]), c);
  assert.strictEqual(startActivity(home, 'agencyResearch'), home);
  assert.equal(parseCareer({ ...home, speed: 10 }).speed, 10);
});

test('a talented unknown can get a meeting and sign an agent; eligibility and payouts use the tier', async () => {
  const { agencies, agencyTier, applyForRepresentation, respondToOffer } = await import('../src/representation.ts');
  const { readForRole } = await import('../src/career.ts');
  const home = createCareer('los-angeles', 1996);
  const base = { ...home, minute: 12 * 60, location: 'library' as const, agenciesResearched: true, character: { ...home.character, acting: 88 },
    portfolio: { ...home.portfolio, resume: true, headshot: true, reel: true } };
  const agency = agencies[0];
  let signed = base as Career;
  for (let dayOffset = 0; dayOffset < 100; dayOffset++) {
    const submitted = applyForRepresentation(advance(base, dayOffset * day), agency);
    const application = submitted.representation[0];
    assert.ok(application);
    assert.strictEqual(respondToOffer(submitted, agency, true), submitted);
    if (application.decision !== 'invited') continue;
    const arrived = advance(submitted, application.reply - submitted.minute);
    const office = { ...arrived, lastWake: arrived.minute - 120, location: 'representation' as const };
    const meeting = startActivity(office, 'agencyMeeting', { role: agency.id });
    assert.ok(meeting.activity);
    const after = elapse(meeting, meeting.activity.remaining);
    if (after.representation[0].meeting !== 'offered') continue;
    signed = respondToOffer(after, agency, true);
    break;
  }
  assert.equal(signed.agent, true);
  assert.equal(signed.portfolio.credits, 0);
  assert.equal(agencyTier(signed), 1);
  assert.ok(availableRoles(signed).some(role => role.id === 'local-commercial'));
  assert.ok(!availableRoles(signed).some(role => role.id === 'studio-tv'));
  assert.equal(parseCareer(JSON.parse(JSON.stringify(signed))).agentAgreement, agency.id);
  const withRole = { ...signed, appointment: { role: 'local-commercial', when: signed.minute, deadline: signed.minute - 60, moved: false, arrived: true } };
  const payout = readForRole(withRole, false);
  assert.equal(payout.cash - withRole.cash, 22464);
  assert.deepEqual(payout.lastPay, { gross: 24960, agent: 2496, manager: 0, negotiated: 960 });
  const direct = readForRole({ ...withRole, appointment: { ...withRole.appointment, role: 'theatre' } }, false);
  assert.equal(direct.lastPay?.agent, 0);
});

test('direct employees apply before hiring and are paid weekly instead of taking commission', async () => {
  const { jobs, advertiseJob, hireStaff, hasStaff, renewStaff } = await import('../src/representation.ts');
  const c = { ...createCareer('los-angeles', 1996), manager: true };
  const job = jobs[0];
  const posted = advertiseJob(c, job);
  assert.strictEqual(hireStaff(posted, job), posted);
  const hired = hireStaff(advance(posted, day), job);
  assert.ok(hasStaff(hired, job.id));
  assert.equal(hired.cash, c.cash - job.wage);
  assert.equal(renewStaff(advance(hired, 7 * day)).cash, c.cash - 2 * job.wage);
});

test('managers can sign independently and receive their commission on direct bookings', async () => {
  const { agencies, respondToOffer } = await import('../src/representation.ts');
  const { readForRole } = await import('../src/career.ts');
  const base = createCareer('new-york', 1996);
  const agency = agencies.find(agency => agency.kind === 'manager')!;
  const offered = { ...base, representation: [{ agency: agency.id, reply: base.minute, decision: 'invited' as const, meeting: 'offered' as const }] };
  const signed = respondToOffer(offered, agency, true);
  assert.equal(signed.manager, true);
  assert.equal(signed.agent, false);
  const paid = readForRole({ ...signed, appointment: { role: 'theatre', when: signed.minute, deadline: signed.minute, moved: false, arrived: true } }, false);
  assert.equal(paid.lastPay?.manager, 1500);
  assert.equal(paid.lastPay?.agent, 0);
});

test('January 2000 begins with prepaid rent and February charges $300 exactly once', async () => {
  const { gameDate, minuteOn, payOverdueRent } = await import('../src/game-calendar.ts');
  const c = createCareer('los-angeles', 2000);
  assert.equal(gameDate(c.year, c.minute).toISOString().slice(0, 10), '2000-01-01');
  assert.match(c.ledger[0].label, /prepaid/);
  const feb = minuteOn(2000, new Date('2000-02-01T00:00:00Z'));
  const paid = advance(c, feb - c.minute);
  assert.equal(paid.cash, c.cash - 30000);
  assert.equal(advance(paid, day).ledger.filter(event => event.label === 'Rent paid').length, 1);
  const overdue = advance({ ...c, cash: 100 }, feb - c.minute);
  assert.equal(overdue.rentArrears, 30000);
  assert.equal(payOverdueRent({ ...overdue, cash: 35000 }).cash, 5000);
});

test('exhaustion lowers effective Acting and blocks meetings until sleep', async () => {
  const { effectiveActing, isExhausted, departureBlock } = await import('../src/career.ts');
  const c = createCareer('los-angeles', 2000);
  const edge = advance(c, 18 * 60);
  assert.equal(isExhausted(edge), false);
  const tired = tick(edge);
  assert.equal(isExhausted(tired), true);
  assert.equal(effectiveActing(tired), Math.floor(c.character.acting * .3));
  const appointment = { role: 'night-shift', when: tired.minute + 120, deadline: tired.minute, moved: false, arrived: false };
  assert.match(departureBlock({ ...tired, appointment }), /Too tired/);
  const office = { ...tired, location: 'representation' as const, representation: [
    { agency: 'local' as const, reply: tired.minute, decision: 'invited' as const, meeting: 'pending' as const },
  ] };
  assert.strictEqual(startActivity(office, 'agencyMeeting', { role: 'local' }), office);
  const slept = startActivity(tired, 'rest');
  assert.equal(isExhausted(slept), false);
  assert.equal(effectiveActing(slept), c.character.acting);
});

test('groceries debit the balance on purchase and home meals consume only stock', async () => {
  const { buyGroceries, mealStockCost } = await import('../src/career.ts');
  const c = createCareer('los-angeles', 2000);
  assert.strictEqual(buyGroceries(c, 800), c);
  const bought = buyGroceries({ ...c, location: 'grocery' }, 800);
  assert.equal(bought.cash, c.cash - 800);
  const atHome = { ...bought, location: 'home' as const };
  const eating = startActivity(atHome, 'eat');
  assert.equal(eating.cash, bought.cash);
  assert.equal(eating.foodStock, 800 - mealStockCost);
  assert.equal(eating.ledger.at(-1)?.label, 'Groceries');
  const noManager = (await import('../src/representation.ts'));
  assert.strictEqual(noManager.advertiseJob(c, noManager.jobs[0]), c);
});

test('legacy year-2000 saves retain the existing date and obligations', async () => {
  const { gameDate } = await import('../src/game-calendar.ts');
  const c = createCareer('los-angeles', 2000);
  const migrated = parseCareer({ ...c, calendarOrigin: undefined, applications: [
    { role: 'last-take', response: c.minute + day, score: 0 },
  ] });
  assert.equal(gameDate(migrated.year, migrated.minute).toISOString().slice(0, 10), '2000-03-18');
  assert.equal(migrated.applications[0].response - migrated.minute, day);
  assert.equal(migrated.cash, c.cash);
});

test('a mapped grocery can be used after reaching its coordinates', async () => {
  const { buyGroceries, recordGrocery } = await import('../src/career.ts');
  const c = createCareer('los-angeles', 2000);
  const coordinates: [number, number] = [-118.2503, 34.0485];
  const known = recordGrocery(c, coordinates, 'Market');
  assert.strictEqual(buyGroceries(known, 500), known);
  const arrived = parseCareer({ ...known, location: [...coordinates] });
  assert.equal(buyGroceries(arrived, 500).foodStock, 500);
});

test('acting books require a library or active loan, and cannot train Acting beyond 25', async () => {
  const { buyLibraryPass, checkOutActingBook, libraryPassPrice } = await import('../src/acting-development.ts');
  const base = createCareer('los-angeles', 2000);
  assert.strictEqual(startActivity(base, 'readActing'), base);
  const openLibrary = { ...base, minute: 9 * 60, location: 'central-library' as const };
  assert.strictEqual(startActivity({ ...openLibrary, minute: base.minute }, 'readActing').activity, null);
  let reader: Career = { ...checkOutActingBook(buyLibraryPass(openLibrary)), location: 'home' };
  for (let session = 0; session < 13; session++) {
    const study = startActivity(reader, 'readActing');
    reader = elapse(study, study.activity!.remaining);
    if (session === 11) assert.ok(Math.abs(reader.character.acting - 5.48) < 1e-10);
  }
  assert.ok(Math.abs(reader.character.acting - 5.52) < 1e-10);
  const library = { ...openLibrary, character: { ...base.character, acting: 24.99 } };
  const study = startActivity(library, 'readActing');
  const capped = elapse(study, study.activity!.remaining);
  assert.equal(capped.character.acting, 25);
  assert.equal(capped.cash, base.cash);
  assert.strictEqual(startActivity(capped, 'readActing'), capped);
  assert.strictEqual(checkOutActingBook(library), library);
  const passed = buyLibraryPass({ ...library, character: base.character });
  assert.equal(passed.cash, base.cash - libraryPassPrice);
  const loan = checkOutActingBook(passed);
  const atHome = { ...loan, location: 'home' as const };
  assert.ok(startActivity(atHome, 'readActing').activity);
  const expired = { ...atHome, minute: atHome.bookDue! };
  assert.strictEqual(startActivity(expired, 'readActing'), expired);
});

test('the café résumé snapshots Acting and credits and a low score fails a casting review', async () => {
  const { makeResumeValue, resumeValue } = await import('../src/acting-development.ts');
  const c = createCareer('los-angeles', 2000);
  assert.strictEqual(startActivity(c, 'resume'), c);
  const cafe = { ...c, location: 'copy' as const, character: { ...c.character, acting: 17.5 }, portfolio: { ...c.portfolio, credits: 2 } };
  const draft = startActivity(cafe, 'resume');
  const finished = elapse(draft, draft.activity!.remaining);
  assert.equal(resumeValue(finished), 34);
  assert.equal(resumeValue({ ...finished, character: { ...c.character, acting: 60 } }), 34);
  assert.equal(makeResumeValue({ ...finished, portfolio: { ...finished.portfolio, credits: 1 } }), 26);
  const role = roleById('last-take')!;
  const applied = apply({ ...c, researched: true, minute: 9 * 60 }, role);
  assert.equal(applied.applications[0].resumeValue, 0);
  const reviewing = advance(applied, 2 * day);
  assert.equal(responseFor(reviewing, applied.applications[0]), 'portfolio');
  const improved = { ...reviewing, minute: 2 * day + 9 * 60, portfolio: finished.portfolio };
  const revised = apply(improved, role);
  assert.equal(revised.applications[0].resumeValue, 34);
});

test('agent tiers unlock at their exact Acting thresholds and higher tiers can replace a signed agent', async () => {
  const { agencies, canSignAgency } = await import('../src/representation.ts');
  const c = createCareer('los-angeles', 2000);
  const agents = agencies.filter(agency => agency.kind === 'agent');
  assert.deepEqual(agents.map(agency => [agency.name, agency.requiredActing, agency.commission]), [
    ['Ethan Miller', 10, 10], ['Sofia Ramirez', 30, 10], ['Oliver Bennett', 48, 10],
    ['Camille Laurent', 67, 10], ['Alexander Whitmore', 85, 10],
  ]);
  for (const agent of agents) {
    assert.equal(canSignAgency({ ...c, character: { ...c.character, acting: agent.requiredActing - .5 } }, agent), false);
    assert.equal(canSignAgency({ ...c, character: { ...c.character, acting: agent.requiredActing } }, agent), true);
  }
  const client = { ...c, agent: true, agentAgreement: 'local' as const, character: { ...c.character, acting: 30 } };
  assert.equal(canSignAgency(client, agents[0]), false);
  assert.equal(canSignAgency(client, agents[1]), true);
  assert.equal(parseCareer({ ...client, agentAgreement: 'icm' }).agentAgreement, 'uta');
});

test('scouting picks open local IMDb matches within the signed agent tier and profile', async () => {
  const c = createCareer('los-angeles', 2000);
  const client = { ...c, agent: true, agentAgreement: 'local' as const, character: { ...c.character, acting: 12 },
    portfolio: { ...c.portfolio, resume: true, resumeValue: 12 } };
  const scouting = startActivity(client, 'agentScout');
  const results = elapse(scouting, scouting.activity!.remaining);
  assert.equal(results.agentLeadIds[0], 'bring-it-on-agent');
  assert.ok(!results.agentLeadIds.includes('coyote-ugly-agent'));
  assert.ok(!results.agentLeadIds.includes('what-women-want-agent'));
  assert.ok(!elapse(startActivity({ ...client, portfolio: { ...client.portfolio, resumeValue: 4 } }, 'agentScout'), 1800)
    .agentLeadIds.includes('bring-it-on-agent'));
});

test('day jobs require on-site weekday check-in and pay once at 17:00 across save and reload', async () => {
  const { recordEmployer, takeDayJob, leaveDayJob, shiftPay } = await import('../src/day-jobs.ts');
  const base = createCareer('los-angeles', 2000);
  const coordinates: [number, number] = [-118.245, 34.044];
  const known = recordEmployer(base, { name: 'Corner Diner', coordinates, kind: 'restaurant' });
  assert.strictEqual(takeDayJob(known), known);
  const employed = takeDayJob({ ...known, location: coordinates });
  assert.equal(employed.dayJob?.name, 'Corner Diner');
  assert.strictEqual(startActivity(employed, 'dayShift'), employed);
  const weekday = advance(employed, 2 * day);
  const late = { ...weekday, minute: weekday.minute + 60, second: 1 };
  assert.strictEqual(startActivity(late, 'dayShift'), late);
  const shift = startActivity(weekday, 'dayShift');
  assert.strictEqual(leaveDayJob(shift), shift);
  const beforePay = elapse(shift, shift.activity!.remaining - 1);
  assert.equal(beforePay.cash, base.cash);
  const paid = tick(parseCareer(JSON.parse(JSON.stringify(beforePay))));
  assert.equal(paid.minute % day, 17 * 60);
  assert.equal(paid.cash, base.cash + shiftPay(weekday));
  assert.equal(paid.ledger.at(-1)?.label, 'Day job wages');
  assert.strictEqual(startActivity(paid, 'dayShift'), paid);
  assert.equal(paid.portfolio.credits, 0);
});

test('full weekday attendance covers local rent, 31 days of food, and about $15 extra', async () => {
  const { shiftPay, isWeekday } = await import('../src/day-jobs.ts');
  const { gameDate, mealStockCost, monthlyRent } = await import('../src/game-calendar.ts');
  for (const city of ['los-angeles', 'new-york'] as const) {
    const c = createCareer(city, 2000);
    for (const [first, days] of [[0, 31], [31, 29], [60, 31]]) {
      const shifts = Array.from({ length: days }, (_, i) => gameDate(c.year, (first + i) * day)).filter(isWeekday).length;
      const spare = shifts * shiftPay(c, first * day) - monthlyRent(city) - 31 * 3 * mealStockCost;
      assert.ok(spare >= 1500 && spare < 1524);
    }
  }
});

test('a submission progresses through appointments, wrap, and release with a single payment at each milestone', async () => {
  const { checkIn, negotiateMovieContract, signMovieContract } = await import('../src/career.ts');
  const { movieReviewStatus, productionSchedule } = await import('../src/movie-production.ts');
  const { workLocation } = await import('../src/production-work.ts');
  const role = roleById('night-shift')!;
  const base = { ...createCareer('los-angeles', 2000), researched: true };
  const applied = apply(base, role);
  assert.equal(applied.applications[0].materials?.headshot, false);
  const audition = confirm(applied, getInvitation(applied, applied.applications[0])!);
  const prep = startActivity(audition, 'sides', { role: role.id });
  const prepared = elapse(prep, prep.activity!.remaining);
  assert.equal(prepared.applications[0].prepared, 1);
  const when = audition.appointment!.when;
  const arrived = checkIn({ ...advance(prepared, when - prepared.minute), lastWake: when - 60, location: 'casting' });
  const reading = startActivity(arrived, 'audition');
  const reviewed = elapse(reading, reading.activity!.remaining);
  assert.equal(movieReviewStatus(reviewed, role, reviewed.movieCast[0]), 'Audition Completed');
  assert.equal(signMovieContract(reviewed, role), reviewed);
  const offer = advance(reviewed, day);
  assert.equal(movieReviewStatus(offer, role, offer.movieCast[0]), 'Offer Received');
  const negotiated = negotiateMovieContract({ ...offer, legalBrief: true }, role);
  assert.equal(movieReviewStatus(negotiated, role, negotiated.movieCast[0]), 'Contract Negotiation');
  const signed = signMovieContract(negotiated, role);
  const restored = parseCareer(JSON.parse(JSON.stringify(signed)));
  assert.equal(movieReviewStatus(restored, role, restored.movieCast[0]), 'Cast Confirmed');
  assert.equal(signMovieContract(restored, role), restored);
  const work = restored.movieCast[0].work![0];
  const due = advance(restored, work.when - restored.minute);
  assert.equal(due.portfolio.credits, 0);
  assert.equal(startActivity({ ...due, location: 'home' }, 'production', { role: work.id }).activity, null);
  const ready = startActivity({ ...due, location: workLocation(work), lastWake: work.when - 60 }, 'production', { role: work.id });
  assert.ok(ready.activity);
  const paid = elapse(ready, ready.activity.remaining);
  assert.equal(paid.creditsEarned[0].minute, work.when + work.duration);
  assert.equal(paid.ledger.filter(event => event.label === 'Acting booking').length, 1);
  assert.equal(paid.cash - signed.cash, Math.round(restored.movieCast[0].contract!.pay.gross * .8));
  assert.equal(advance(paid, 1).portfolio.credits, 1);
  const release = productionSchedule(role, base.year).at(-1)!.minute;
  const released = advance(paid, release - paid.minute);
  assert.ok(released.movieCast[0].result);
  assert.equal(advance(released, day).portfolio.credits, 1);
  assert.deepEqual(productionSchedule(roleById('what-women-want')!, 2000), productionSchedule(roleById('what-women-want-agent')!, 2000));
});

test('two contracts fit around each other and missed required work has consequences', async () => {
  const { signMovieContract } = await import('../src/career.ts');
  const first = roleById('last-take')!;
  const second = roleById('third-floor')!;
  const base = createCareer('los-angeles', 2000);
  const offered = { ...base, movieCast: [first, second].map(role => ({ role: role.id, reviewedAt: base.minute, callback: false })) };
  const signed = signMovieContract(signMovieContract(offered, first), second);
  const [a, b] = signed.movieCast;
  assert.ok(a.contract && b.contract);
  assert.ok(a.work && b.work);
  for (const before of a.work.filter(work => work.required)) {
    for (const after of b.work.filter(work => work.required)) {
      assert.ok(before.when + before.duration + 60 <= after.when || after.when + after.duration + 60 <= before.when);
    }
  }
  const missed = advance(signed, 30 * day);
  assert.equal(missed.movieCast.filter(cast => cast.terminated).length, 2);
  assert.equal(missed.portfolio.credits, 0);
  assert.equal(missed.ledger.filter(event => event.label === 'Acting booking').length, 0);
});

test('a movie callback can be scheduled and completed through the casting office', async () => {
  const { readForRole, scheduleMovieCallback } = await import('../src/career.ts');
  const { movieReviewStatus } = await import('../src/movie-production.ts');
  const role = roleById('last-take')!;
  const c = createCareer('los-angeles', 2000);
  const first = { ...c, appointment: { role: role.id, when: c.minute, deadline: 420, moved: false, arrived: true } };
  const review = readForRole(first, true);
  assert.equal(scheduleMovieCallback(review, role), review);
  const callback = advance(review, day);
  assert.equal(movieReviewStatus(callback, role, callback.movieCast[0]), 'Callback Requested');
  const scheduled = scheduleMovieCallback(callback, role);
  assert.ok(scheduled.appointment);
  assert.equal(scheduleMovieCallback(scheduled, role), scheduled);
  const when = scheduled.appointment.when;
  assert.equal(advance(scheduled, when + 11 - scheduled.minute).movieCast[0].decision, 'Rejected');
  const ready = advance(scheduled, when - scheduled.minute);
  const checkedIn = { ...ready, lastWake: when - 180, appointment: { ...ready.appointment!, arrived: true } };
  const offer = advance(readForRole(checkedIn, false), day);
  assert.equal(movieReviewStatus(offer, role, offer.movieCast[0]), 'Offer Received');
});

test('sleep jumps straight to wake time while processing rent and missed appointments', () => {
  const base = createCareer('los-angeles', 2000);
  const c: Career = { ...base, minute: 31 * day - 120, second: 23, appointment:
    { role: 'night-shift', when: 31 * day + 60, deadline: 31 * day, moved: false, arrived: false } };
  const slept = startActivity(c, 'rest');
  assert.equal(slept.minute, c.minute + 480);
  assert.equal(slept.second, 23);
  assert.equal(slept.character.hunger, c.character.hunger + 40);
  assert.equal(slept.lastWake, slept.minute);
  assert.equal(slept.activity, null);
  assert.equal(slept.outcome, 'missed');
  assert.equal(slept.cash, c.cash - 30000);
});

test('transit street estimates replace each walking leg and keep the vehicle path', async t => {
  const { streetEstimate } = await import('../src/street-routing.ts');
  const plan = tripPlan('los-angeles', 'home', 'casting', 'bus')!;
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests.push(url);
    const endpoints = url.split('/driving/')[1].split('?')[0].split(';')
      .map(point => point.split(',').map(Number));
    const bend = [endpoints[0][0], endpoints[1][1]];
    return Response.json({ code: 'Ok', routes: [{ duration: 123, geometry: {
      coordinates: [endpoints[0], bend, endpoints[1]],
    } }] });
  });
  const result = await streetEstimate(plan);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(url => url.includes('routed-foot')));
  assert.equal(result.legs[0].seconds, 123);
  assert.equal(result.legs[0].routed, true);
  assert.equal(result.legs[3].routed, true);
  assert.deepEqual(result.legs[2], plan.legs[2]);
});

test('everyday map categories produce named destinations and nightclubs do not offer day jobs', async () => {
  const { everydayPlace } = await import('../src/everyday-places.ts');
  const { dayJobAt, recordEmployer } = await import('../src/day-jobs.ts');
  const venue = everydayPlace({ subclass: 'nightclub', name: 'The Lantern' }, [-118.25020891, 34.0501846])!;
  assert.deepEqual(venue, { kind: 'nightclub', name: 'The Lantern', coordinates: [-118.250209, 34.050185] });
  const base = createCareer('los-angeles', 2000);
  const known = recordEmployer(base, venue);
  assert.equal(parseCareer({ ...known, location: venue.coordinates }).mappedEmployers[0].name, 'The Lantern');
  assert.equal(dayJobAt({ ...known, location: venue.coordinates }), null);
});

test('featured roles can require callback, screen test and chemistry read, and a weak read can end casting', async () => {
  const { readForRole, scheduleMovieCallback } = await import('../src/career.ts');
  const { movieReviewStatus } = await import('../src/movie-production.ts');
  const role = roleById('elite-exclusive')!;
  const base = createCareer('los-angeles', 2000);
  const c: Career = { ...base, location: 'casting', character: { ...base.character, acting: 90 },
    portfolio: { ...base.portfolio, credits: 2 },
    appointment: { role: role.id, when: base.minute, deadline: 420, moved: false, arrived: true } };
  let round = advance(readForRole(c, false), day);
  for (const stage of ['Callback Requested', 'Screen Test Requested', 'Chemistry Read Requested']) {
    assert.equal(movieReviewStatus(round, role, round.movieCast[0]), stage);
    round = scheduleMovieCallback(round, role);
    const when = round.appointment!.when;
    round = advance(round, when - round.minute);
    round = advance(readForRole({ ...round, lastWake: when - 60, appointment: { ...round.appointment!, arrived: true } }, false), day);
  }
  assert.equal(movieReviewStatus(round, role, round.movieCast[0]), 'Offer Received');
  const rejected = readForRole({ ...c, character: { ...c.character, acting: 5 } }, false);
  assert.equal(rejected.movieCast[0].decision, 'Rejected');
});

test('financing cancellation clears a production’s appointments without granting wrap credit', async () => {
  const { signMovieContract } = await import('../src/career.ts');
  const { productionSchedule, productionStatus } = await import('../src/movie-production.ts');
  const film = roleById('winter-light')!;
  const c = createCareer('los-angeles', 2000);
  const offered = { ...c, movieCast: [{ role: film.id, reviewedAt: c.minute, callback: false }] };
  const signed = signMovieContract(offered, film);
  const cancelledAt = productionSchedule(film, c.year)[3].minute - 2 * day;
  const cancelled = advance(signed, cancelledAt - signed.minute);
  assert.equal(productionStatus(film, c.year, cancelled.minute), 'Cancelled');
  assert.ok(cancelled.movieCast[0].terminated);
  assert.equal(cancelled.portfolio.credits, 0);
  assert.equal(advance(cancelled, 180 * day).movieCast[0].result, undefined);
});

test('all requested award series obey their historical edition years and naming', async () => {
  const { awardEdition, awardEvents, awardName } = await import('../src/awards.ts');
  assert.equal(awardEvents.length, 45);
  assert.equal(new Set(awardEvents.map(event => event.id)).size, 45);
  for (const event of awardEvents) {
    assert.equal(awardEdition(2000, event.id, event.since - 1), null);
    assert.ok(awardEdition(2000, event.id, event.since));
    if ('until' in event && event.until) {
      assert.ok(awardEdition(2000, event.id, event.until));
      assert.equal(awardEdition(2000, event.id, event.until + 1), null);
    }
  }
  assert.equal(awardEdition(2000, 'bafta-rising-star', 2000), null);
  assert.equal(awardEdition(2000, 'cannes', 2020), null);
  assert.equal(awardName(awardEdition(2000, 'sag', 2025)!.event, 2025), 'Screen Actors Guild Awards');
  assert.equal(awardName(awardEdition(2000, 'sag', 2026)!.event, 2026), 'Actor Awards');
});

test('Calendar shows only accepted invitations, correctly spans festival dates, and removes withdrawals', async () => {
  const { awardCalendar, awardEdition, awardInvitations, respondToAward } = await import('../src/awards.ts');
  const c = createCareer('los-angeles', 2000);
  assert.deepEqual(awardCalendar(c, 0, 366 * day), []);
  assert.deepEqual(awardInvitations(c), []);
  assert.equal(respondToAward(c, 'oscars', 2000, true), c);

  const esteemed = { ...c, portfolio: { ...c.portfolio, credits: 12 }, standing: { ...c.standing, fame: 75, acclaim: 65 } };
  assert.ok(awardInvitations(esteemed).some(invitation => invitation.event.id === 'demille'));
  assert.deepEqual(awardCalendar(esteemed, 0, 366 * day), []);
  const accepted = respondToAward(esteemed, 'demille', 2000, true);
  assert.equal(respondToAward(accepted, 'demille', 2000, true), accepted);
  const loaded = parseCareer(JSON.parse(JSON.stringify(accepted)));
  assert.deepEqual(awardCalendar(loaded, 0, 366 * day).map(event => event.label), ['Cecil B. DeMille Award']);
  assert.deepEqual(awardCalendar(respondToAward(loaded, 'demille', 2000, false), 0, 366 * day), []);

  const edition = awardEdition(2000, 'sundance', 2000)!;
  const festival = parseCareer({ ...c, awardEntries: [{ event: 'sundance', year: 2000, role: 'last-take', accepted: true }] });
  assert.equal(awardCalendar(festival, edition.start, edition.end).length, 10);
  assert.equal(awardCalendar(festival, edition.end, edition.end + day)[0].label, 'Sundance Film Festival');
  assert.throws(() => parseCareer({ ...c, awardEntries: [{ event: 'tribeca', year: 2000, role: 'last-take', accepted: true }] }));
});

test('library search groups films by IMDb ID and distinguishes time, city, and agent access', async () => {
  const { castingStatus, filmCount, searchFilms } = await import('../src/film-search.ts');
  const { applicationBlock, scoutRoles } = await import('../src/career.ts');
  const c = { ...createCareer('los-angeles', 2000), researched: true };
  assert.equal(filmCount, 122);
  assert.equal(searchFilms(c, 'ocean\'s eleven 2001')[0].imdb, 'tt0240772');
  assert.equal(searchFilms(c, 'legally blonde').length, 1);
  assert.equal(searchFilms(c, 'legally blonde')[0].roles.length, 2);
  assert.equal(castingStatus(c, searchFilms(c, 'jerry maguire')[0].roles[0]), 'Closed');
  assert.equal(castingStatus(c, searchFilms(c, 'batman begins')[0].roles[0]), 'Upcoming');
  assert.equal(castingStatus(c, searchFilms(c, 'tt0200550')[0].roles[0]), 'Open in another city');
  assert.deepEqual(searchFilms(c, 'tt0200550', true), []);

  const available = searchFilms(c, '', true);
  assert.ok(available.length >= 5);
  const title = available.find(film => film.title === 'The Perfect Storm')!;
  const publicRole = title.roles.find(role => role.access === 'public')!;
  assert.equal(applicationBlock(c, publicRole), '');
  const player = { ...c, agent: true, agentAgreement: 'local' as const, character: { ...c.character, acting: 12 },
    portfolio: { ...c.portfolio, resume: true, resumeValue: 12 } };
  const initial = scoutRoles(player).filter(role => role.historical);
  assert.ok(initial.length > 1);
  assert.deepEqual(scoutRoles(player).filter(role => role.historical), initial);
  assert.notDeepEqual(scoutRoles(advance(player, 90 * day)).filter(role => role.historical), initial);
});

test('all award hosts have physical venues served by a playable airport itinerary', async () => {
  const { awardEvents, awardEdition } = await import('../src/awards.ts');
  const { awardTravelDetails } = await import('../src/award-journey.ts');
  const { airportIsOpen, flightPlan } = await import('../src/air-travel.ts');
  const { airports, awardHosts } = await import('../src/data/award-travel.ts');
  assert.deepEqual(Object.keys(awardHosts).sort(), [...new Set(awardEvents.map(event => event.location))].sort());
  for (const event of awardEvents) {
    const year = Math.max(2000, event.since);
    const base = createCareer('los-angeles', 2000);
    const edition = awardEdition(base.year, event.id, year)!;
    const c = { ...base, minute: edition.start - 14 * day, location: airports.LAX.terminal };
    const details = awardTravelDetails(c, { event: event.id, year })!;
    assert.ok(details, event.name);
    assert.ok(airportIsOpen(c, details.airport, details.firstDoors));
    if (details.airport !== 'LAX') {
      const plan = flightPlan(c, details.airport);
      assert.ok(plan, event.name);
      assert.ok(plan.arrival < details.firstDoors);
    }
  }
});

test('historic airports open and close on their local dates', async () => {
  const { airportIsOpen, localTravelMinute } = await import('../src/air-travel.ts');
  const { airports } = await import('../src/data/award-travel.ts');
  const c = createCareer('los-angeles', 1996);
  const local = (id: keyof typeof airports, date: string) => localTravelMinute(c, Date.parse(date), airports[id].zone);
  assert.ok(airportIsOpen(c, 'kai-tak', local('kai-tak', '1998-07-05T12:00Z')));
  assert.equal(airportIsOpen(c, 'kai-tak', local('kai-tak', '1998-07-06T12:00Z')), false);
  assert.ok(airportIsOpen(c, 'HKG', local('HKG', '1998-07-06T12:00Z')));
  assert.equal(airportIsOpen(c, 'BER', local('BER', '2020-10-30T12:00Z')), false);
  assert.ok(airportIsOpen(c, 'BER', local('BER', '2020-10-31T12:00Z')));
  assert.equal(airportIsOpen(c, 'TXL', local('TXL', '2020-11-09T12:00Z')), false);
});

test('award trip travels by road, via a flight connection, and into the venue before check-in', async () => {
  const { airportAt, airportDate, flightPlan, startFlight } = await import('../src/air-travel.ts');
  const { awardAttendance, awardKey, awardTravelDetails, awardTravelStep } = await import('../src/award-journey.ts');
  const { airports } = await import('../src/data/award-travel.ts');
  const entry = { event: 'cannes', year: 2000, role: 'last-take', accepted: true };
  const base = { ...createCareer('los-angeles', 2000), cash: 500000, awardEntries: [entry] };
  const details = awardTravelDetails(base, entry)!;
  const c = advance(base, details.firstDoors - 3 * day - base.minute);
  const step = awardTravelStep(c, details);
  assert.equal(step.kind, 'ground');
  assert.strictEqual(startFlight(c, 'NCE'), c);
  const drive = (state: Career, target: [number, number]) => {
    const raw = tripPlan(state.city, state.location, target, 'taxi')!;
    const plan = { ...raw, legs: raw.legs.map(leg => ({ ...leg, routed: true })) };
    return elapse(startJourney(state, target, 'taxi', plan), plan.seconds);
  };
  const terminal = drive(c, airports.LAX.terminal);
  assert.equal(airportAt(terminal.location), 'LAX');
  const quote = flightPlan(terminal, 'NCE')!;
  assert.deepEqual(quote.itinerary, ['LAX', 'CDG', 'NCE']);
  assert.ok(quote.legs.some(leg => leg.label?.includes('Passport control')));
  const booked = startFlight(terminal, 'NCE');
  assert.equal(booked.cash, terminal.cash - quote.fare);
  assert.strictEqual(startFlight(booked, 'NCE'), booked);
  const inFlight = elapse(booked, quote.legs.slice(0, 3).reduce((sum, leg) => sum + leg.seconds, 0) + 10);
  const saved = parseCareer(JSON.parse(JSON.stringify(inFlight)));
  assert.equal(saved.journey?.leg, 3);
  assert.equal(saved.journey?.elapsed, 10);
  const landed = elapse(saved, quote.seconds - quote.legs.slice(0, 3).reduce((sum, leg) => sum + leg.seconds, 0) - 10);
  assert.equal(airportAt(landed.location), 'NCE');
  assert.equal(landed.minute, quote.arrival);
  assert.equal(landed.ledger.filter(event => event.label === 'Airfare').length, 1);
  assert.equal(awardAttendance(landed, awardKey(entry)), null);
  assert.ok(landed.character.hunger >= 80);
  const airportMeal = startActivity(landed, 'buyMeal');
  assert.ok(airportMeal.activity);
  const fed = elapse(airportMeal, airportMeal.activity.remaining);
  assert.equal(fed.cash, landed.cash - 800);
  const onSite = drive(fed, details.venue.coordinates);
  const ready = advance(onSite, details.firstDoors - onSite.minute);
  assert.equal(airportDate(ready, 'NCE', ready.minute).getUTCHours(), 10);
  const attending = startActivity(ready, 'awardCeremony', { role: awardKey(entry) });
  assert.equal(attending.activity?.id, 'awardCeremony');
  assert.ok(elapse(attending, attending.activity!.remaining).awardEntries[0].attendedAt);
  const late = advance(ready, details.lastEntry - ready.minute + 1);
  assert.strictEqual(startActivity(late, 'awardCeremony', { role: awardKey(entry) }), late);
});

test('Venice award travel uses a lagoon transfer to Lido in both directions', async () => {
  const { lagoonPier, lidoPier, startLagoonTransfer } = await import('../src/air-travel.ts');
  const { awardTravelDetails, awardTravelStep, recommendedGroundStop } = await import('../src/award-journey.ts');
  const entry = { event: 'venice', year: 2000 };
  const base = { ...createCareer('los-angeles', 2000), location: lagoonPier };
  const details = awardTravelDetails(base, entry)!;
  assert.equal(awardTravelStep(base, details).kind, 'ferry');
  const ferry = startLagoonTransfer(base);
  const arrived = elapse(parseCareer(JSON.parse(JSON.stringify(ferry))), ferry.journey!.plan!.seconds);
  assert.deepEqual(arrived.location, lidoPier);
  assert.equal(awardTravelStep(arrived, details).kind, 'ground');
  assert.deepEqual(recommendedGroundStop(arrived, 'VCE'), lidoPier);
  assert.deepEqual(startLagoonTransfer(arrived).journey?.destination, lagoonPier);
});


test('hunger gets a 20-point warning before appointments lock and a meal unlocks them again', async () => {
  const { hungerAppointmentLimit, hungerWarning, isTooHungry } = await import('../src/career-access.ts');
  const { checkIn } = await import('../src/career.ts');
  const home = createCareer('los-angeles', 2000);
  const c: Career = { ...home, character: { ...home.character, hunger: hungerAppointmentLimit }, location: 'casting',
    appointment: { role: 'night-shift', when: home.minute + 120, deadline: home.minute, moved: false, arrived: false } };
  assert.equal(hungerAppointmentLimit - hungerWarning, 20);
  assert.ok(isTooHungry(c));
  assert.strictEqual(checkIn(c), c);
  const arrived = { ...c, appointment: { ...c.appointment!, arrived: true } };
  assert.strictEqual(startActivity(arrived, 'audition'), arrived);
  const almostHungry = { ...c, character: { ...c.character, hunger: hungerAppointmentLimit - 1 } };
  assert.ok(checkIn(almostHungry).appointment?.arrived);
  const meal = startActivity({ ...c, location: 'home', foodStock: 350 }, 'eat');
  const fed = elapse(meal, meal.activity!.remaining);
  assert.ok(!isTooHungry(fed));
  assert.ok(checkIn({ ...fed, location: 'casting' }).appointment?.arrived);
});

test('travel panel labels follow the current leg and handle private services', async () => {
  const { travelPanelLabel } = await import('../src/mobility.ts');
  const modes = ['walk', 'wait', 'bus', 'walk', 'taxi', 'flight', 'ferry', 'train'] as const;
  const legs = modes.map(mode => ({ mode, seconds: 1, path: [[0, 0]] as [number, number][] }));
  const plan = { legs, seconds: legs.length, fare: 0 };
  assert.deepEqual(legs.map((_, i) => travelPanelLabel(plan, i)),
    ['On Foot', 'Bus Travel', 'Bus Travel', 'On Foot', 'Taxi Travel', 'Plane Flight', 'Ferry', 'Train Travel']);
  const privateLegs = [{ ...legs[4], service: 'chauffeur' as const }, { ...legs[5], service: 'private-jet' as const }];
  assert.equal(travelPanelLabel({ ...plan, legs: privateLegs }, 0), 'Private Chauffeur');
  assert.equal(travelPanelLabel({ ...plan, legs: privateLegs }, 1), 'Private Jet');
});

test('all award host cities and Hamburg can start, save, find a local casting call, and route to their library', async () => {
  const { awardHosts, airports } = await import('../src/data/award-travel.ts');
  const { airportDate, homeAirport, nearestAirport } = await import('../src/air-travel.ts');
  assert.equal(Object.keys(cities).length, Object.keys(awardHosts).length + 1);
  for (const host of Object.keys(awardHosts)) {
    assert.ok(Object.values(cities).some(city => city.name === host.split(',')[0]));
  }
  for (const id of Object.keys(cities) as (keyof typeof cities)[]) {
    const c = createCareer(id, 2000);
    assert.equal(parseCareer(JSON.parse(JSON.stringify(c))).city, id);
    assert.ok(c.discovered.includes('library'));
    assert.ok(availableRoles({ ...c, phoneBook: true }).some(role => role.city === id));
    const library = tripPlan(id, 'home', 'library', 'walk')!;
    assert.notDeepEqual(library.legs[0].path[0], library.legs[0].path.at(-1));
    if (id !== 'los-angeles' && id !== 'new-york') {
      assert.strictEqual(startJourney(c, 'library', 'walk'), c);
      const routed = { ...library, legs: library.legs.map(leg => ({ ...leg, routed: true })) };
      assert.equal(elapse(startJourney(c, 'library', 'walk', routed), routed.seconds).location, 'library');
    }
    const hub = homeAirport(c);
    assert.ok(airports[hub]);
    assert.equal(airportDate(c, hub, c.minute).getUTCHours(), 8);
  }
  const hamburg = createCareer('hamburg', 2000);
  assert.equal(cities.hamburg.neighborhood, 'Veddel');
  assert.deepEqual(placePosition('hamburg', 'home'), [10.01780, 53.52387]);
  assert.equal(nearestAirport(hamburg), 'HAM');
  assert.equal(homeAirport(createCareer('berlin', 2000)), 'TXL');
  assert.equal(homeAirport(createCareer('hong-kong', 1996)), 'kai-tak');
});

test('Hamburg rail has its own S-Bahn and U-Bahn paths with separate track levels', async () => {
  const { railPlan, needsRailStreetAccess } = await import('../src/rail-travel.ts');
  const { railStations } = await import('../src/data/rail-networks.ts');
  const point = (id: string) => railStations.get(id)!.point;
  const city = railPlan(point('ham-veddel'), point('ham-hbf'), 'cityRail', 2000)!;
  const subway = railPlan(point('ham-hbf-u'), point('ham-rathaus'), 'subway', 2000)!;
  assert.ok(city.legs.some(leg => leg.railLevel === 'surface' && leg.mode === 'cityRail'));
  assert.ok(city.legs.some(leg => leg.railLevel === 'elevated' && leg.mode === 'cityRail'));
  assert.ok(subway.legs.some(leg => leg.railLevel === 'underground' && leg.mode === 'subway'));
  assert.ok(subway.legs.some(leg => leg.label === 'Enter the underground platform'));
  assert.ok(subway.legs.some(leg => leg.label === 'Exit the underground station'));
  assert.equal(needsRailStreetAccess(subway), false);
  assert.equal(railPlan(point('ham-veddel'), point('ham-rathaus'), 'subway', 2000), null);
  const home = createCareer('hamburg', 2000);
  const fromHome = railPlan(placePosition('hamburg', 'home'), point('ham-hbf'), 'cityRail', 2000)!;
  assert.ok(needsRailStreetAccess(fromHome));
  assert.equal(startJourney(home, point('ham-hbf'), 'cityRail', fromHome).journey, null);
});

test('intercity rail connects real rail corridors, preserves saved trips, and stays within the land network', async () => {
  const { railPlan, connectedRailStations, nearestRailStation, activeRailEdges } = await import('../src/rail-travel.ts');
  const { railStations } = await import('../src/data/rail-networks.ts');
  const point = (id: string) => railStations.get(id)!.point;
  assert.ok(connectedRailStations('ham-hbf', 2000, 'intercityRail').some(station => station.id === 'ber-zoo'));
  assert.ok(connectedRailStations('ny-penn', 2000, 'intercityRail').some(station => station.id === 'tor-union'));
  assert.equal(railPlan(point('ny-penn'), point('ber-zoo'), 'intercityRail', 2000), null);
  assert.equal(nearestRailStation(placePosition('park-city', 'home'), 2000)?.station.id, 'slc');
  for (const city of Object.keys(cities) as (keyof typeof cities)[]) {
    const access = nearestRailStation(placePosition(city, 'home'), 2000)!;
    assert.ok(access.km < 80, city);
    assert.ok(connectedRailStations(access.station.id, 2000, 'intercityRail').length, city);
  }
  assert.ok(activeRailEdges(2000, 'intercityRail').some(edge => edge.from === 'lon-waterloo'));
  assert.ok(!activeRailEdges(2008, 'intercityRail').some(edge => edge.from === 'lon-waterloo'));
  const base = { ...createCareer('hamburg', 2000), location: point('ham-hbf') };
  const plan = railPlan(base.location, point('ber-zoo'), 'intercityRail', 2000)!;
  const boarded = startJourney(base, point('ber-zoo'), 'intercityRail', plan);
  assert.ok(boarded.journey);
  assert.equal(base.cash - boarded.cash, plan.fare);
  const onTrain = elapse(boarded, plan.legs[0].seconds + 15);
  const saved = parseCareer(JSON.parse(JSON.stringify(onTrain)));
  assert.equal(saved.journey?.elapsed, 15);
  const arrived = elapse(saved, plan.seconds - plan.legs[0].seconds - 15);
  assert.deepEqual(arrived.location, point('ber-zoo'));
  assert.equal(arrived.ledger.filter(event => event.label === 'Travel fare').length, 1);
});

test('underground travel cannot discover surface destinations on the same coordinates', () => {
  const c = createCareer('hamburg', 2000);
  const surfaceStore = placePosition(c.city, 'grocery');
  const end: [number, number] = [surfaceStore[0] + .003, surfaceStore[1]];
  const plan = { fare: 0, seconds: 120, legs: [
    { mode: 'subway' as const, railLevel: 'underground' as const, seconds: 120, path: [surfaceStore, end] },
  ] };
  const boarding = { ...c, location: surfaceStore };
  const trip = startJourney(boarding, end, 'subway', plan);
  assert.ok(trip.journey);
  assert.equal(tick(trip).discovered.includes('grocery'), false);
});

test('strength training maintains muscle, fitness protects stamina, and sustained low fullness reduces body mass', async () => {
  const { recordWorkout, trainingWeek, updateCondition } = await import('../src/conditioning.ts');
  const start = createCareer('hamburg', 2000);
  const monday = 2 * day;
  const base: Career = { ...start, minute: monday + 10 * 60, character: { ...start.character, muscle: 32, weight: 75 } };
  const skipped = { ...base, condition: { ...base.condition, trainingWeek: trainingWeek(base) } };
  let trained = skipped;
  for (const offset of [0, 2, 4]) trained = recordWorkout({ ...trained, minute: base.minute + offset * day });
  assert.equal(trained.condition.sessions, 3);
  assert.equal(updateCondition({ ...trained, minute: monday + 7 * day }).character.muscle, trained.character.muscle);
  assert.ok(updateCondition({ ...skipped, minute: monday + 7 * day }).character.muscle < 32);
  const acting: Career = { ...base, minute: base.minute + 1, activity: { id: 'training', remaining: 600 } };
  const fit = updateCondition({ ...acting, character: { ...acting.character, fitness: 90 } });
  assert.ok(fit.condition.stamina > updateCondition(acting).condition.stamina);
  assert.ok(fit.character.rested < updateCondition({ ...acting, activity: null }).character.rested);
  const underfed = updateCondition({ ...base, condition: { ...base.condition, lowFuelMinutes: 719 },
    character: { ...base.character, hunger: 51 } });
  assert.ok(underfed.character.muscle < base.character.muscle && underfed.character.fat < base.character.fat);
  assert.ok(underfed.character.weight < base.character.weight);
});

test('venue actions respect opening times and gym renewal debits the calendar ledger', async () => {
  const { gymPrice, joinGym } = await import('../src/venue-services.ts');
  const { venueOpen } = await import('../src/venue-hours.ts');
  const base = createCareer('hamburg', 2000);
  const gym = { kind: 'gym' as const, name: 'Local Gym', coordinates: [10, 53] as [number, number] };
  const club = { kind: 'nightclub' as const, name: 'Local Club', coordinates: [10.01, 53] as [number, number] };
  const venues = { ...base, mappedEmployers: [gym, club] };
  const closed = { ...venues, location: gym.coordinates, minute: 7 * 60 };
  assert.strictEqual(joinGym(closed), closed);
  const member = joinGym({ ...closed, minute: 9 * 60 });
  assert.equal(member.cash, base.cash - gymPrice);
  assert.ok(startActivity(member, 'workout').activity);
  const renewal = advance(member, member.gymMembership!.due - member.minute);
  assert.ok(renewal.ledger.some(event => event.label === 'Gym membership renewal' && event.amount === -gymPrice));
  const inside = { ...venues, location: club.coordinates, minute: day + 3 * 60 };
  assert.ok(venueOpen(inside));
  assert.equal(venueOpen({ ...inside, minute: day + 4 * 60 }), false);
  const networking = startActivity(inside, 'socialise');
  const finished = elapse(networking, networking.activity!.remaining);
  assert.equal(finished.condition.contacts, 1);
  assert.strictEqual(startActivity(finished, 'socialise'), finished);
});

test('fast-forwarding a long shift leaves exactly thirty minutes and preserves pay and condition', async () => {
  const { canSkipTask, skipTask } = await import('../src/time-skip.ts');
  const { takeDayJob } = await import('../src/day-jobs.ts');
  const home = createCareer('los-angeles', 2000);
  const started = startActivity(takeDayJob({ ...home, location: 'copy', minute: 2 * day + 9 * 60 - 1, second: 23 }), 'dayShift');
  assert.ok(canSkipTask(started));
  const later = skipTask(started);
  assert.equal(later.activity?.remaining, 1800);
  assert.equal(later.cash, started.cash);
  assert.deepEqual(later, elapse(started, started.activity!.remaining - 1800));
  assert.equal(canSkipTask(later), false);
  assert.ok(elapse(later, 1800).ledger.some(event => event.label === 'Day job wages'));
  assert.equal(canSkipTask({ ...started, activity: { id: 'training', remaining: 3600, duration: 3600 } }), false);
  assert.equal(canSkipTask({ ...started, activity: { id: 'training', remaining: 2700, duration: 5400 } }), true);
});

test('calendar fast-forward processes rent and missed auditions and stops for an incoming callback', async () => {
  const { simulateTime, totalSeconds } = await import('../src/time-skip.ts');
  const base = { ...createCareer('los-angeles', 2000), minute: 30 * day + 20 * 60 };
  const career: Career = { ...base, appointment: { role: 'night-shift', when: base.minute + 60,
    deadline: base.minute, moved: false, arrived: false } };
  const target = 31 * day * 60;
  const result = simulateTime(career, target);
  assert.equal(totalSeconds(result.career), target);
  assert.deepEqual(result.career, elapse(career, target - totalSeconds(career)));
  assert.equal(result.career.outcome, 'missed');
  assert.equal(result.career.cash, career.cash - 30000);
  const reply = base.minute + 15;
  const interrupted = simulateTime({ ...career, representation: [{ agency: 'local', reply, decision: 'invited', meeting: 'pending' }] }, target);
  assert.equal(interrupted.stopped, true);
  assert.equal(totalSeconds(interrupted.career), reply * 60);
});
