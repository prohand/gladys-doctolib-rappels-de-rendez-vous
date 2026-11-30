import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ICS_BYTES, fetchCalendar, normalizeIcsUrl } from '../src/doctolib.js';
import { SyncError } from '../src/i18n.js';
import { DOCTOLIB_ICS, ICS_URL, fakeFetch } from './fixtures.js';

const rejectsWith = (promise, code) =>
  assert.rejects(promise, (err) => err instanceof SyncError && err.code === code);

test('normalizeIcsUrl turns webcal:// links into https://', () => {
  assert.equal(
    normalizeIcsUrl('webcal://www.doctolib.test/a.ics').href,
    'https://www.doctolib.test/a.ics',
  );
  assert.equal(normalizeIcsUrl(` ${ICS_URL} `).href, ICS_URL);
});

test('normalizeIcsUrl refuses an empty, invalid or clear-text link', () => {
  assert.throws(
    () => normalizeIcsUrl(''),
    (err) => err.code === 'missing_url',
  );
  assert.throws(
    () => normalizeIcsUrl('not a link'),
    (err) => err.code === 'invalid_url',
  );
  assert.throws(
    () => normalizeIcsUrl('http://a.test/a.ics'),
    (err) => err.code === 'invalid_url',
  );
  assert.throws(
    () => normalizeIcsUrl('file:///etc/passwd'),
    (err) => err.code === 'invalid_url',
  );
});

test('fetchCalendar downloads the iCalendar text', async () => {
  const fetchImpl = fakeFetch();
  assert.equal(await fetchCalendar(ICS_URL, { fetchImpl }), DOCTOLIB_ICS);
  assert.equal(fetchImpl.calls[0].url, ICS_URL);
});

test('fetchCalendar reports an HTTP error with its status', async () => {
  await rejectsWith(
    fetchCalendar(ICS_URL, { fetchImpl: fakeFetch({ status: 404 }) }),
    'http_error',
  );
});

test('fetchCalendar refuses a page that is not a calendar', async () => {
  const fetchImpl = fakeFetch({ body: '<html>Login</html>' });
  await rejectsWith(fetchCalendar(ICS_URL, { fetchImpl }), 'not_ical');
});

test('fetchCalendar refuses a file announced too large', async () => {
  const fetchImpl = fakeFetch({ headers: { 'content-length': String(MAX_ICS_BYTES + 1) } });
  await rejectsWith(fetchCalendar(ICS_URL, { fetchImpl }), 'too_large');
});

test('fetchCalendar maps network errors and timeouts without quoting the link', async () => {
  const networkError = new TypeError(`fetch failed ${ICS_URL}`);
  networkError.cause = { code: 'ENOTFOUND' };
  await assert.rejects(
    fetchCalendar(ICS_URL, { fetchImpl: fakeFetch({ error: networkError }) }),
    (err) => err.code === 'network_error' && !err.message.includes('secret-token'),
  );
  const timeout = new DOMException('timed out', 'TimeoutError');
  await rejectsWith(
    fetchCalendar(ICS_URL, { fetchImpl: fakeFetch({ error: timeout }) }),
    'timeout',
  );
});

test('every error message exists in the four languages', () => {
  for (const code of ['missing_url', 'invalid_url', 'too_large', 'not_ical', 'timeout']) {
    const texts = new SyncError(code).localized();
    assert.deepEqual(Object.keys(texts).sort(), ['de', 'en', 'es', 'fr']);
  }
});
