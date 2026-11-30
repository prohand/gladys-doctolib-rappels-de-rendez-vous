// -----------------------------------------------------------------------------
// Sync of ONE user's Doctolib calendar into Gladys.
//
// Each user who enabled the integration gets one Gladys calendar, fed with the
// appointments of their export link over a window (30 days back, one year
// ahead). Publishing with a window prunes what disappeared from the export (a
// cancelled or moved appointment): the core deletes the integration's events
// overlapping the window that are absent from the list.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';
import { normalizeAccount } from './config.js';
import { fetchCalendar, normalizeIcsUrl } from './doctolib.js';
import { TEXTS, pick } from './i18n.js';
import { overlaps, readEvents } from './ical.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const PAST_DAYS = 30;
export const FUTURE_DAYS = 365;
// Core limits of POST /calendar/event.
export const MAX_EVENTS_PER_REQUEST = 500;
// Below this window, stop halving (a pathological file with hundreds of events
// at the same minute): the extra events are dropped instead.
const MIN_SPLIT_WINDOW_MS = 2 * 60 * 1000;
// Field limits of a Gladys calendar event.
const NAME_MAX = 200;
const LOCATION_MAX = 500;
const DESCRIPTION_MAX = 1000;
const URL_MAX = 500;

// Doctolib blue, the colour of the calendar until the user changes it.
export const CALENDAR_COLOR = '#107aca';

/**
 * The external id of a user's Doctolib calendar. Forever: changing it would
 * create a new calendar and orphan the old one.
 */
export function calendarExternalId(gladys, userSelector) {
  return gladys.externalId(`${userSelector}:doctolib`);
}

/**
 * The external id of an appointment: a hash of its iCalendar key (UID, plus
 * the occurrence start for a recurring event), so a long or exotic UID always
 * fits the 255-character limit. Forever too: Gladys keys the event on it.
 */
export function eventExternalId(gladys, userSelector, key) {
  const hash = createHash('sha256').update(key).digest('hex').slice(0, 32);
  return gladys.externalId(`${userSelector}:event-${hash}`);
}

/** The sync window around `now`. */
export function syncWindow(now) {
  return {
    from: new Date(now.getTime() - PAST_DAYS * DAY_MS),
    to: new Date(now.getTime() + FUTURE_DAYS * DAY_MS),
  };
}

/** The calendar published for a user (name and description owned by the integration). */
export function buildCalendar(gladys, user, account) {
  return {
    external_id: calendarExternalId(gladys, user.selector),
    name: account.calendar_name,
    description: pick(TEXTS.calendarDescription(), user.language),
    color: CALENDAR_COLOR,
  };
}

/** One appointment in the format of publishCalendarEvents. */
export function toCalendarEvent(gladys, user, occurrence) {
  const event = {
    external_id: eventExternalId(gladys, user.selector, occurrence.key),
    name: truncate(occurrence.summary, NAME_MAX) || pick(TEXTS.defaultEventName(), user.language),
    start: occurrence.start,
    full_day: occurrence.fullDay,
  };
  if (occurrence.end) event.end = occurrence.end;
  if (occurrence.location) event.location = truncate(occurrence.location, LOCATION_MAX);
  if (occurrence.description) {
    event.description = truncate(occurrence.description, DESCRIPTION_MAX);
  }
  if (isPublishableUrl(occurrence.url)) event.url = occurrence.url;
  return event;
}

function truncate(text, max) {
  const value = String(text ?? '').trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function isPublishableUrl(value) {
  if (!value || value.length > URL_MAX) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Publish the occurrences over the window. One window, one request: beyond
 * 500 events, the window is split in two halves, an event straddling the
 * middle being sent in both (the core rule for sub-windows).
 * @returns {Promise<number>} the number of requests sent
 */
export async function publishWindowed(gladys, calendarId, occurrences, fromMs, toMs, toEvent) {
  const inWindow = occurrences.filter((occurrence) => overlaps(occurrence, fromMs, toMs));
  if (inWindow.length <= MAX_EVENTS_PER_REQUEST || toMs - fromMs < MIN_SPLIT_WINDOW_MS) {
    await gladys.publishCalendarEvents(
      calendarId,
      inWindow.slice(0, MAX_EVENTS_PER_REQUEST).map(toEvent),
      { from: new Date(fromMs), to: new Date(toMs) },
    );
    return 1;
  }
  const middle = fromMs + Math.floor((toMs - fromMs) / 2);
  return (
    (await publishWindowed(gladys, calendarId, inWindow, fromMs, middle, toEvent)) +
    (await publishWindowed(gladys, calendarId, inWindow, middle, toMs, toEvent))
  );
}

/**
 * Sync one calendar account.
 *
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ user: { selector: string, language?: string }, config: object }} account
 * @param {{ fetchImpl?: typeof fetch, now?: Date, publishedCalendars?: Map<string, string> }} [options]
 *   `publishedCalendars` remembers the calendar last published per user, so an
 *   unchanged calendar is not re-sent at every sync (30 writes/minute limit).
 * @returns {Promise<{ skipped: boolean, events: number, upcoming: number }>}
 */
export async function syncAccount(gladys, account, options = {}) {
  const { fetchImpl, now = new Date(), publishedCalendars = new Map() } = options;
  const { user } = account;
  const settings = normalizeAccount(account.config);
  // A missing or invalid link fails before anything is created in Gladys.
  normalizeIcsUrl(settings.ics_url);

  const calendar = buildCalendar(gladys, user, settings);
  const signature = JSON.stringify(calendar);
  const stored = (await gladys.getCalendars(user.selector)).find(
    (entry) => entry.external_id === calendar.external_id,
  );
  if (!stored || publishedCalendars.get(user.selector) !== signature) {
    await gladys.publishCalendars(user.selector, [calendar]);
    publishedCalendars.set(user.selector, signature);
  }

  // `sync` is the user's toggle: a calendar turned off is skipped (the core
  // would answer 403), the next sync after it is turned back on refills it.
  if (stored && stored.sync === false) {
    return { skipped: true, events: 0, upcoming: 0 };
  }

  const text = await fetchCalendar(settings.ics_url, { fetchImpl });
  const { from, to } = syncWindow(now);
  const occurrences = readEvents(text, { from, to });
  await publishWindowed(
    gladys,
    calendar.external_id,
    occurrences,
    from.getTime(),
    to.getTime(),
    (o) => toCalendarEvent(gladys, user, o),
  );
  return {
    skipped: false,
    events: occurrences.length,
    upcoming: occurrences.filter((o) => o.startMs >= now.getTime()).length,
  };
}
