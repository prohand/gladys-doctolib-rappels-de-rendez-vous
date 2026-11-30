// -----------------------------------------------------------------------------
// The integration against the SDK's fake Gladys: per-user calendars, event
// publication with a prune window, the user's sync toggle, account updates,
// the "Sync now" action and the connection status. No network: `fetch` is
// faked (test/fixtures.js).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createApp } from '../src/app.js';
import { calendarExternalId, eventExternalId, publishWindowed } from '../src/sync.js';
import { DOCTOLIB_ICS, ICS_URL, fakeFetch } from './fixtures.js';

const NOW = new Date('2026-11-30T12:00:00Z');
const silent = createLogger({ level: 'silent' });

const alice = { selector: 'alice', first_name: 'Alice', language: 'fr' };
const bob = { selector: 'bob', first_name: 'Bob', language: 'en' };
const account = (user, config) => ({ user, config });

async function start({ accounts, fetchImpl = fakeFetch(), calendars } = {}) {
  const gladys = createFakeGladys({ calendarAccounts: accounts, calendars });
  const app = createApp(gladys, { fetchImpl, now: () => NOW, log: silent });
  await gladys.connect();
  return { gladys, app, fetchImpl };
}

test('on connection, each enabled user gets a private Doctolib calendar with their appointments', async (t) => {
  const { gladys, app, fetchImpl } = await start({
    accounts: [account(alice, { ics_url: ICS_URL, calendar_name: 'Mes rendez-vous' })],
  });
  t.after(() => app.stop());

  const calendarId = calendarExternalId(gladys, 'alice');
  assert.equal(calendarId, 'ext:test-integration:alice:doctolib');
  assert.deepEqual(
    gladys.fake.calendars.map((c) => [c.external_id, c.name, c.color, c.shared]),
    [[calendarId, 'Mes rendez-vous', '#107aca', false]],
  );
  assert.equal(
    gladys.fake.calendars[0].description,
    'Rendez-vous médicaux synchronisés depuis Doctolib.',
  );
  assert.equal(fetchImpl.calls.length, 1);

  const events = gladys.fake.calendarEvents;
  // The cancelled appointment and the one out of the window are left out.
  assert.equal(events.length, 4);
  const consultation = events.find((e) => e.name === 'Dr Martin, médecin généraliste');
  assert.equal(
    consultation.external_id,
    eventExternalId(gladys, 'alice', 'appointment-1@doctolib.fr'),
  );
  assert.match(consultation.external_id, /^ext:test-integration:alice:event-[0-9a-f]{32}$/);
  assert.equal(new Date(consultation.start).toISOString(), '2026-12-05T08:30:00.000Z');
  assert.equal(consultation.location, '12 rue de la Paix, 75002 Paris');
  // No summary: a name in the user's language.
  assert.ok(events.some((e) => e.name === 'Rendez-vous Doctolib'));
  const fullDay = events.find((e) => e.full_day);
  assert.equal(fullDay.name, 'Analyses de sang à jeun');

  // Published with a prune window, 30 days back, one year ahead.
  const [batch] = gladys.fake.publishedCalendarEvents;
  assert.deepEqual(batch.window, {
    from: '2026-10-31T12:00:00.000Z',
    to: '2027-11-30T12:00:00.000Z',
  });
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('an appointment removed from the export is pruned at the next sync', async (t) => {
  const fetchImpl = fakeFetch();
  const { gladys, app } = await start({
    accounts: [account(alice, { ics_url: ICS_URL })],
    fetchImpl,
  });
  t.after(() => app.stop());
  assert.equal(gladys.fake.calendarEvents.length, 4);

  fetchImpl.body = DOCTOLIB_ICS.replace(
    /BEGIN:VEVENT\r\nUID:appointment-1@[\s\S]*?END:VEVENT\r\n/,
    '',
  );
  await app.syncAll();
  assert.equal(gladys.fake.calendarEvents.length, 3);
  assert.ok(!gladys.fake.calendarEvents.some((e) => e.name.startsWith('Dr Martin')));
});

test('an unchanged calendar is not republished at every sync', async (t) => {
  const { gladys, app } = await start({ accounts: [account(alice, { ics_url: ICS_URL })] });
  t.after(() => app.stop());
  await app.syncAll();
  await app.syncAll();
  assert.equal(gladys.fake.publishedCalendars.length, 1);
  assert.equal(gladys.fake.publishedCalendarEvents.length, 3);
});

test('a calendar whose sync the user turned off is skipped', async (t) => {
  const { gladys, app, fetchImpl } = await start({
    accounts: [account(alice, { ics_url: ICS_URL })],
  });
  t.after(() => app.stop());
  gladys.fake.calendars[0].sync = false;
  const summary = await app.syncAll();
  assert.equal(fetchImpl.calls.length, 1, 'the export is not downloaded again');
  assert.equal(summary.synced, 0);
  assert.equal(summary.failed, 0);
});

test('one user failing does not stop the others, and the status says so', async (t) => {
  const { gladys, app } = await start({
    accounts: [
      account(alice, { ics_url: 'http://insecure.test/a.ics' }),
      account(bob, { ics_url: ICS_URL }),
    ],
  });
  t.after(() => app.stop());

  // No calendar is created from an invalid link.
  assert.deepEqual(
    gladys.fake.calendars.map((c) => c.user),
    ['bob'],
  );
  assert.ok(gladys.fake.calendarEvents.length > 0, "bob's appointments are synced");
  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(status.message.en, /^1 of 2 Doctolib calendar\(s\) could not be synced: /);
  assert.match(status.message.fr, /https:\/\/ ou webcal:\/\//);
  assert.deepEqual(Object.keys(status.message).sort(), ['de', 'en', 'es', 'fr']);
});

test('the "Sync now" action reports the synced calendars and upcoming appointments', async (t) => {
  const { gladys, app } = await start({ accounts: [account(bob, { ics_url: ICS_URL })] });
  t.after(() => app.stop());
  const ack = await gladys.fake.action('sync_now');
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, '1 calendar(s) synced, 4 upcoming appointment(s).');
  assert.equal(ack.data.message.fr, '1 agenda(s) synchronisé(s), 4 rendez-vous à venir.');
});

test('the "Sync now" action explains how to start when nobody enabled the integration', async (t) => {
  const { gladys, app } = await start({ accounts: [] });
  t.after(() => app.stop());
  const ack = await gladys.fake.action('sync_now');
  assert.match(ack.data.message.en, /No user has enabled the integration/);
});

test('the "Sync now" action reports a failure in every language', async (t) => {
  const { gladys, app } = await start({
    accounts: [account(bob, { ics_url: ICS_URL })],
    fetchImpl: fakeFetch({ status: 410 }),
  });
  t.after(() => app.stop());
  const ack = await gladys.fake.action('sync_now');
  assert.match(ack.data.message.en, /0 calendar\(s\) synced.*1 failed: .*HTTP 410/);
  assert.match(ack.data.message.de, /HTTP 410/);
});

test('a user enabling the integration later is synced on the account update', async (t) => {
  const { gladys, app } = await start({ accounts: [] });
  t.after(() => app.stop());
  assert.equal(gladys.fake.calendars.length, 0);

  gladys.fake.calendarAccounts = [account(alice, { ics_url: ICS_URL })];
  await gladys.fake.calendarAccountUpdated('alice');
  assert.equal(gladys.fake.calendars.length, 1);
  assert.equal(gladys.fake.calendarEvents.length, 4);
});

test('a user who fixes their link clears the error status', async (t) => {
  const { gladys, app } = await start({ accounts: [account(alice, { ics_url: '' })] });
  t.after(() => app.stop());
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /No calendar link/);

  gladys.fake.calendarAccounts = [account(alice, { ics_url: `webcal://${ICS_URL.slice(8)}` })];
  await gladys.fake.calendarAccountUpdated('alice');
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.calendarEvents.length, 4);
});

test('a user disabling the integration clears their error', async (t) => {
  const { gladys, app } = await start({ accounts: [account(alice, { ics_url: '' })] });
  t.after(() => app.stop());
  gladys.fake.calendarAccounts = [];
  await gladys.fake.calendarAccountUpdated('alice');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('the link never reaches the logs', async (t) => {
  const lines = [];
  const log = {
    debug: (m) => lines.push(m),
    info: (m) => lines.push(m),
    warn: (m) => lines.push(m),
    error: (m) => lines.push(m),
  };
  const error = new TypeError(`fetch failed ${ICS_URL}`);
  const gladys = createFakeGladys({ calendarAccounts: [account(alice, { ics_url: ICS_URL })] });
  const app = createApp(gladys, { fetchImpl: fakeFetch({ error }), now: () => NOW, log });
  t.after(() => app.stop());
  await gladys.connect();
  assert.ok(lines.length > 0);
  assert.ok(lines.every((line) => !String(line).includes('secret-token')));
});

test('more than 500 appointments are published in split windows', async () => {
  const gladys = createFakeGladys({ calendarAccounts: [account(bob, {})] });
  await gladys.connect();
  const calendarId = calendarExternalId(gladys, 'bob');
  await gladys.publishCalendars('bob', [{ external_id: calendarId, name: 'Doctolib' }]);
  const from = Date.parse('2027-01-01T00:00:00Z');
  const occurrences = Array.from({ length: 1200 }, (_, i) => ({
    key: `k${i}`,
    summary: `Event ${i}`,
    start: new Date(from + i * 3600000).toISOString(),
    end: null,
    fullDay: false,
    startMs: from + i * 3600000,
    endMs: from + i * 3600000,
  }));
  const requests = await publishWindowed(
    gladys,
    calendarId,
    occurrences,
    from,
    from + 1200 * 3600000,
    (o) => ({
      external_id: eventExternalId(gladys, 'bob', o.key),
      name: o.summary,
      start: o.start,
    }),
  );
  assert.ok(requests >= 3);
  assert.ok(gladys.fake.publishedCalendarEvents.every((batch) => batch.events.length <= 500));
  assert.equal(gladys.fake.calendarEvents.length, 1200);
});

test('the sync timer follows the configured interval and stops on disconnection', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const fetchImpl = fakeFetch();
  const { gladys, app } = await start({
    accounts: [account(bob, { ics_url: ICS_URL })],
    fetchImpl,
  });
  t.after(() => app.stop());
  assert.equal(fetchImpl.calls.length, 1);

  await gladys.fake.configUpdated({ sync_interval: 15 });
  t.mock.timers.tick(15 * 60 * 1000);
  await new Promise((resolve) => setImmediate(resolve));
  await app.syncAll(); // waits for the run the timer started
  assert.ok(fetchImpl.calls.length >= 2);

  await gladys.disconnect();
  const calls = fetchImpl.calls.length;
  t.mock.timers.tick(60 * 60 * 1000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fetchImpl.calls.length, calls);
});
