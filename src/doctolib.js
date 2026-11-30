// -----------------------------------------------------------------------------
// Download of a Doctolib calendar export (iCalendar / .ics).
//
// The export link is personal: it carries a private token, so it never goes
// to the logs and never appears in an error message. `fetchImpl` is
// injectable so the tests never touch the network.
// -----------------------------------------------------------------------------

import { SyncError } from './i18n.js';

// A calendar export of years of appointments weighs a few hundred KB.
export const MAX_ICS_BYTES = 5 * 1024 * 1024;
export const FETCH_TIMEOUT_MS = 30000;

/**
 * The https URL to download, from what the user pasted: `webcal://` and
 * `webcals://` (the "subscribe" links of calendar apps) become `https://`.
 * Plain `http://` is refused: the token would travel in clear.
 * @param {string} raw
 * @returns {URL}
 */
export function normalizeIcsUrl(raw) {
  const text = String(raw ?? '').trim();
  if (!text) throw new SyncError('missing_url');
  let url;
  try {
    url = new URL(text.replace(/^webcals?:\/\//i, 'https://'));
  } catch {
    throw new SyncError('invalid_url');
  }
  if (url.protocol !== 'https:' || !url.hostname) throw new SyncError('invalid_url');
  return url;
}

/**
 * Download the iCalendar text of a calendar export.
 * @param {string} rawUrl the link pasted by the user
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [options]
 * @returns {Promise<string>}
 */
export async function fetchCalendar(rawUrl, { fetchImpl = globalThis.fetch, timeoutMs } = {}) {
  const url = normalizeIcsUrl(rawUrl);
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { accept: 'text/calendar, */*;q=0.5', 'user-agent': 'gladys-doctolib' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs ?? FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw new SyncError('timeout');
    // Only the error code: the message of a fetch error may quote the URL.
    throw new SyncError('network_error', { code: safeCode(err?.cause?.code ?? err?.code) });
  }
  if (!response.ok) throw new SyncError('http_error', { status: response.status });
  const length = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(length) && length > MAX_ICS_BYTES) throw new SyncError('too_large');
  const text = await response.text();
  if (text.length > MAX_ICS_BYTES) throw new SyncError('too_large');
  // A login page or an error page instead of the file: the link is stale.
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw new SyncError('not_ical');
  return text;
}

function safeCode(code) {
  return typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code) ? code : 'NETWORK';
}
