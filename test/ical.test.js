import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCalendar,
  parseDateValue,
  parseDuration,
  parseLine,
  readEvents,
  resolveTimeZone,
  unfoldLines,
  zonedTimeToUtc,
} from '../src/ical.js';
import { DOCTOLIB_ICS } from './fixtures.js';

const WINDOW = { from: new Date('2026-11-01T00:00:00Z'), to: new Date('2027-12-01T00:00:00Z') };

const calendar = (...events) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flat(), 'END:VCALENDAR'].join('\r\n');
const vevent = (...lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'];

test('unfoldLines joins the continuation lines and drops the empty ones', () => {
  assert.deepEqual(unfoldLines('A:1\r\n  two\r\nB:3\n\tfour\n\nC:5'), [
    'A:1 two',
    'B:3four',
    'C:5',
  ]);
});

test('parseLine reads the name, the parameters (quoted too) and the value', () => {
  assert.deepEqual(parseLine('DTSTART;TZID="Europe/Paris";VALUE=DATE-TIME:20261205T093000'), {
    name: 'DTSTART',
    params: { TZID: 'Europe/Paris', VALUE: 'DATE-TIME' },
    value: '20261205T093000',
  });
  assert.equal(parseLine('URL:https://a.test/x?y=1').value, 'https://a.test/x?y=1');
  assert.equal(parseLine('garbage'), null);
});

test('parseDateValue tells dates, UTC times and local times apart', () => {
  assert.equal(parseDateValue('20261205').date, true);
  assert.equal(parseDateValue('20261205T093000Z').utc, true);
  assert.equal(parseDateValue('20261205T093000', { TZID: 'Europe/Paris' }).tzid, 'Europe/Paris');
  assert.equal(parseDateValue('not a date'), null);
});

test('parseDuration reads weeks, days and times, signed', () => {
  assert.deepEqual(parseDuration('PT45M'), { days: 0, ms: 45 * 60000 });
  assert.deepEqual(parseDuration('P1W2D'), { days: 9, ms: 0 });
  assert.deepEqual(parseDuration('-PT1H'), { days: -0, ms: -3600000 });
  assert.equal(parseDuration('P'), null);
});

test('zonedTimeToUtc follows the daylight saving time of the zone', () => {
  // Winter (UTC+1) and summer (UTC+2) in Paris.
  assert.equal(
    new Date(zonedTimeToUtc(2026, 12, 5, 9, 30, 0, 'Europe/Paris')).toISOString(),
    '2026-12-05T08:30:00.000Z',
  );
  assert.equal(
    new Date(zonedTimeToUtc(2026, 7, 5, 9, 30, 0, 'Europe/Paris')).toISOString(),
    '2026-07-05T07:30:00.000Z',
  );
});

test('resolveTimeZone maps vendor TZIDs and falls back on unknown ones', () => {
  assert.equal(resolveTimeZone('/mozilla.org/20050126_1/Europe/Berlin'), 'Europe/Berlin');
  assert.equal(resolveTimeZone('Romance Standard Time'), 'Europe/Paris');
  assert.equal(resolveTimeZone(null, 'Europe/Rome'), 'Europe/Rome');
});

test('parseCalendar ignores the properties of nested components (VALARM)', () => {
  const { timezone, events } = parseCalendar(DOCTOLIB_ICS);
  assert.equal(timezone, 'Europe/Paris');
  assert.equal(events.length, 6);
  assert.equal(events[0].description, 'Consultation de suivi.\nApportez votre carte Vitale.');
});

test('readEvents reads a Doctolib export: zones, durations, full days, cancellations', () => {
  const events = readEvents(DOCTOLIB_ICS, WINDOW);
  assert.deepEqual(
    events.map((event) => event.key),
    [
      'appointment-5@doctolib.fr',
      'appointment-1@doctolib.fr',
      'appointment-4@doctolib.fr',
      'appointment-3@doctolib.fr',
    ],
  );
  const [floating, consultation, fullDay, physio] = events;
  // Floating time: the X-WR-TIMEZONE of the file.
  assert.equal(floating.start, '2026-12-01T16:00:00.000Z');
  assert.equal(floating.summary, '');
  assert.deepEqual(
    {
      summary: consultation.summary,
      start: consultation.start,
      end: consultation.end,
      location: consultation.location,
      url: consultation.url,
      fullDay: consultation.fullDay,
    },
    {
      summary: 'Dr Martin, médecin généraliste',
      start: '2026-12-05T08:30:00.000Z',
      end: '2026-12-05T09:00:00.000Z',
      location: '12 rue de la Paix, 75002 Paris',
      url: 'https://www.doctolib.fr/account/appointments/1',
      fullDay: false,
    },
  );
  assert.deepEqual(
    [fullDay.start, fullDay.end, fullDay.fullDay],
    ['2026-12-20', '2026-12-21', true],
  );
  assert.equal(physio.end, '2027-01-15T08:45:00.000Z');
  assert.equal(
    physio.summary,
    'Kinésithérapeute - séance de rééducation du genou après une longue opération',
  );
});

test('readEvents keeps an event without end as a zero-duration one', () => {
  const [event] = readEvents(
    calendar(vevent('UID:a', 'DTSTART:20261205T080000Z', 'SUMMARY:x')),
    WINDOW,
  );
  assert.equal(event.end, null);
  assert.equal(event.endMs, event.startMs);
});

test('readEvents expands a weekly rule with COUNT, EXDATE and a moved occurrence', () => {
  const text = calendar(
    vevent(
      'UID:physio',
      'DTSTART;TZID=Europe/Paris:20261102T180000',
      'DTEND;TZID=Europe/Paris:20261102T183000',
      'RRULE:FREQ=WEEKLY;COUNT=5',
      'EXDATE;TZID=Europe/Paris:20261109T180000',
      'SUMMARY:Kiné',
    ),
    vevent(
      'UID:physio',
      'RECURRENCE-ID;TZID=Europe/Paris:20261116T180000',
      'DTSTART;TZID=Europe/Paris:20261117T190000',
      'DTEND;TZID=Europe/Paris:20261117T193000',
      'SUMMARY:Kiné (déplacé)',
    ),
    vevent(
      'UID:physio',
      'RECURRENCE-ID;TZID=Europe/Paris:20261123T180000',
      'DTSTART;TZID=Europe/Paris:20261123T180000',
      'STATUS:CANCELLED',
    ),
  );
  const events = readEvents(text, WINDOW);
  assert.deepEqual(
    events.map((event) => [event.start, event.summary]),
    [
      ['2026-11-02T17:00:00.000Z', 'Kiné'],
      ['2026-11-17T18:00:00.000Z', 'Kiné (déplacé)'],
      ['2026-11-30T17:00:00.000Z', 'Kiné'],
    ],
  );
  // The key of an occurrence is its original start: stable when it is moved.
  assert.equal(events[1].key, 'physio|2026-11-16T17:00:00.000Z');
});

test('readEvents expands BYDAY, UNTIL and monthly rules, and stops at the window', () => {
  const weekly = readEvents(
    calendar(
      vevent(
        'UID:w',
        'DTSTART:20261102T080000Z',
        'RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20261112T235959Z',
      ),
    ),
    WINDOW,
  );
  assert.deepEqual(
    weekly.map((event) => event.start.slice(0, 10)),
    ['2026-11-02', '2026-11-05', '2026-11-09', '2026-11-12'],
  );
  const monthly = readEvents(
    calendar(vevent('UID:m', 'DTSTART;VALUE=DATE:20270131', 'RRULE:FREQ=MONTHLY;COUNT=4')),
    WINDOW,
  );
  // February has no 31st: skipped, not moved, and not counted (RFC 5545).
  assert.deepEqual(
    monthly.map((event) => event.start),
    ['2027-01-31', '2027-03-31', '2027-05-31', '2027-07-31'],
  );
  const endless = readEvents(
    calendar(vevent('UID:d', 'DTSTART:20200101T080000Z', 'RRULE:FREQ=DAILY')),
    WINDOW,
  );
  assert.equal(endless[0].start, '2026-11-01T08:00:00.000Z');
  assert.equal(endless.at(-1).start, '2027-11-30T08:00:00.000Z');
});

test('readEvents keeps only the first occurrence of an unsupported rule', () => {
  const events = readEvents(
    calendar(vevent('UID:x', 'DTSTART:20261203T080000Z', 'RRULE:FREQ=MONTHLY;BYDAY=1TH;COUNT=3')),
    WINDOW,
  );
  assert.equal(events.length, 1);
  assert.equal(events[0].key, 'x');
});

test('readEvents keeps an event straddling the start of the window', () => {
  const events = readEvents(
    calendar(vevent('UID:s', 'DTSTART:20261031T230000Z', 'DTEND:20261101T010000Z')),
    WINDOW,
  );
  assert.equal(events.length, 1);
});
