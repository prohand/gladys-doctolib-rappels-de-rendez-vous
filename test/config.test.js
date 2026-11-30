import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ACCOUNT,
  DEFAULT_CONFIG,
  normalizeAccount,
  normalizeConfig,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces a numeric string coming from a form', () => {
  assert.equal(normalizeConfig({ sync_interval: '120' }).sync_interval, 120);
});

test('normalizeConfig keeps the sync interval within its bounds', () => {
  assert.equal(normalizeConfig({ sync_interval: 1 }).sync_interval, 15);
  assert.equal(normalizeConfig({ sync_interval: 99999 }).sync_interval, 1440);
  assert.equal(normalizeConfig({ sync_interval: 'abc' }).sync_interval, 60);
});

test('normalizeAccount fills the defaults and trims the values', () => {
  assert.deepEqual(normalizeAccount(), DEFAULT_ACCOUNT);
  assert.deepEqual(normalizeAccount({ ics_url: '  https://x.test/a.ics ', calendar_name: '  ' }), {
    ics_url: 'https://x.test/a.ics',
    calendar_name: 'Doctolib',
  });
});

test('normalizeAccount caps the calendar name to the Gladys limit', () => {
  assert.equal(normalizeAccount({ calendar_name: 'x'.repeat(150) }).calendar_name.length, 100);
});
