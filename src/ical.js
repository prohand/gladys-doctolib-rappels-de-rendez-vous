// -----------------------------------------------------------------------------
// Minimal iCalendar (RFC 5545) reader for the Doctolib calendar export.
//
// No dependency on purpose: the integration only needs the VEVENT components,
// their dates (UTC, TZID or floating, full-day), the cancelled status and the
// simple recurrence rules a calendar export can carry. Everything else in the
// file (VALARM, VTIMEZONE, VTODO...) is skipped. Time zones are resolved with
// the IANA database built into Node (Intl), not with the VTIMEZONE blocks.
// -----------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

// Doctolib works in France, Germany, Italy and the Netherlands, all on the
// same Central European rules: the zone used for a floating time or an
// unknown TZID when the file names no X-WR-TIMEZONE.
export const DEFAULT_TIMEZONE = 'Europe/Paris';

// Bound of the recurrence expansion: a rule without COUNT nor UNTIL stops at
// the end of the sync window, and a runaway rule (a daily event since the
// last century) stops here.
const MAX_ITERATIONS = 20000;

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/**
 * Split an iCalendar text into logical lines (RFC 5545 §3.1: a line starting
 * with a space or a tab continues the previous one).
 * @param {string} text
 * @returns {string[]}
 */
export function unfoldLines(text) {
  const lines = [];
  for (const raw of String(text)
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)) {
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += raw.slice(1);
    } else if (raw.length > 0) {
      lines.push(raw);
    }
  }
  return lines;
}

/**
 * Parse one content line: `NAME;PARAM=value;PARAM="quoted":value`.
 * @param {string} line
 * @returns {{ name: string, params: Record<string, string>, value: string } | null}
 */
export function parseLine(line) {
  let index = 0;
  let inQuotes = false;
  let colon = -1;
  for (; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') inQuotes = !inQuotes;
    else if (char === ':' && !inQuotes) {
      colon = index;
      break;
    }
  }
  if (colon <= 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const parts = [];
  let current = '';
  inQuotes = false;
  for (const char of head) {
    if (char === '"') inQuotes = !inQuotes;
    if (char === ';' && !inQuotes) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  const params = {};
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '');
    }
  }
  return { name: parts[0].toUpperCase(), params, value };
}

/** Unescape a TEXT value (RFC 5545 §3.3.11). */
export function unescapeText(value) {
  return value.replace(/\\([\\;,nN])/g, (_match, char) =>
    char === 'n' || char === 'N' ? '\n' : char,
  );
}

/**
 * Parse a DATE or DATE-TIME value.
 * @returns {{ date: boolean, y: number, m: number, d: number, h: number, mi: number, s: number, utc: boolean, tzid: string | null } | null}
 */
export function parseDateValue(value, params = {}) {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(String(value).trim());
  if (!match) return null;
  const isDate = params.VALUE === 'DATE' || match[4] === undefined;
  return {
    date: isDate,
    y: Number(match[1]),
    m: Number(match[2]),
    d: Number(match[3]),
    h: isDate ? 0 : Number(match[4]),
    mi: isDate ? 0 : Number(match[5]),
    s: isDate ? 0 : Number(match[6]),
    utc: !isDate && match[7] === 'Z',
    tzid: params.TZID ?? null,
  };
}

const formatters = new Map();

/** The Intl formatter of a time zone, or null for a zone Node does not know. */
function formatterFor(timeZone) {
  if (!formatters.has(timeZone)) {
    let formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      formatter = null;
    }
    formatters.set(timeZone, formatter);
  }
  return formatters.get(timeZone);
}

/** Whether Node knows this IANA time zone. */
export function isValidTimeZone(timeZone) {
  return typeof timeZone === 'string' && timeZone.length > 0 && formatterFor(timeZone) !== null;
}

/**
 * A TZID as written by calendar software ("Europe/Paris",
 * "/mozilla.org/20050126_1/Europe/Paris"...), mapped to an IANA zone Node
 * knows, or the fallback.
 */
export function resolveTimeZone(tzid, fallback = DEFAULT_TIMEZONE) {
  if (!tzid) return fallback;
  if (isValidTimeZone(tzid)) return tzid;
  const iana = /([A-Za-z]+\/[A-Za-z_+-]+(?:\/[A-Za-z_+-]+)?)$/.exec(tzid);
  if (iana && isValidTimeZone(iana[1])) return iana[1];
  return fallback;
}

// Offset of a time zone (local minus UTC, in ms) at an instant.
function offsetAt(ms, timeZone) {
  const parts = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(new Date(ms))) {
    parts[type] = Number(value);
  }
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/**
 * The instant of a wall-clock time in a time zone. A time skipped by a DST
 * change resolves to the instant after the gap, like most calendar apps.
 */
export function zonedTimeToUtc(y, m, d, h, mi, s, timeZone) {
  const local = Date.UTC(y, m - 1, d, h, mi, s);
  let utc = local - offsetAt(local, timeZone);
  const corrected = local - offsetAt(utc, timeZone);
  if (corrected !== utc) utc = corrected;
  return utc;
}

/** The instant of a parsed date value. */
export function toInstant(value, defaultTimeZone = DEFAULT_TIMEZONE) {
  if (value.utc) return Date.UTC(value.y, value.m - 1, value.d, value.h, value.mi, value.s);
  const zone = value.date ? defaultTimeZone : resolveTimeZone(value.tzid, defaultTimeZone);
  return zonedTimeToUtc(value.y, value.m, value.d, value.h, value.mi, value.s, zone);
}

/**
 * Parse a DURATION value (`P1D`, `PT1H30M`, `-PT15M`, `P2W`) into days and
 * milliseconds, or null.
 */
export function parseDuration(value) {
  const match = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(
    String(value).trim(),
  );
  if (!match || /^[+-]?PT?$/.test(String(value).trim())) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const days = (Number(match[2] ?? 0) * 7 + Number(match[3] ?? 0)) * sign;
  const ms =
    (Number(match[4] ?? 0) * 3600 + Number(match[5] ?? 0) * 60 + Number(match[6] ?? 0)) *
    1000 *
    sign;
  return { days, ms };
}

/** Parse an RRULE value into an object of upper-cased parts. */
export function parseRule(value) {
  const rule = {};
  for (const part of String(value).split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) rule[part.slice(0, eq).trim().toUpperCase()] = part.slice(eq + 1).trim();
  }
  return rule;
}

/**
 * Read the VEVENT components of an iCalendar text.
 * @param {string} text
 * @returns {{ timezone: string | null, events: object[] }}
 */
export function parseCalendar(text) {
  const events = [];
  let timezone = null;
  // The stack of open components: properties only belong to the innermost one,
  // so a VALARM's DESCRIPTION never overwrites its event's.
  const stack = [];
  let event = null;
  for (const line of unfoldLines(text)) {
    const prop = parseLine(line);
    if (!prop) continue;
    if (prop.name === 'BEGIN') {
      const component = prop.value.trim().toUpperCase();
      stack.push(component);
      if (component === 'VEVENT' && stack.length === 2) {
        event = { exdates: [] };
      }
      continue;
    }
    if (prop.name === 'END') {
      const component = stack.pop();
      if (component === 'VEVENT' && event) {
        events.push(event);
        event = null;
      }
      continue;
    }
    const where = stack[stack.length - 1];
    if (where === 'VCALENDAR' && prop.name === 'X-WR-TIMEZONE') {
      timezone = prop.value.trim();
    }
    if (where !== 'VEVENT' || !event) continue;
    switch (prop.name) {
      case 'UID':
        event.uid = prop.value.trim();
        break;
      case 'SUMMARY':
        event.summary = unescapeText(prop.value).trim();
        break;
      case 'DESCRIPTION':
        event.description = unescapeText(prop.value).trim();
        break;
      case 'LOCATION':
        event.location = unescapeText(prop.value).trim();
        break;
      case 'URL':
        event.url = prop.value.trim();
        break;
      case 'STATUS':
        event.status = prop.value.trim().toUpperCase();
        break;
      case 'DTSTART':
        event.dtstart = parseDateValue(prop.value, prop.params);
        break;
      case 'DTEND':
        event.dtend = parseDateValue(prop.value, prop.params);
        break;
      case 'DURATION':
        event.duration = parseDuration(prop.value);
        break;
      case 'RRULE':
        event.rrule = parseRule(prop.value);
        break;
      case 'RECURRENCE-ID':
        event.recurrenceId = parseDateValue(prop.value, prop.params);
        break;
      case 'EXDATE':
        for (const value of prop.value.split(',')) {
          const parsed = parseDateValue(value, prop.params);
          if (parsed) event.exdates.push(parsed);
        }
        break;
      default:
        break;
    }
  }
  return { timezone, events };
}

// --- Calendar arithmetic on wall-clock values --------------------------------

function addDays(value, days) {
  const date = new Date(Date.UTC(value.y, value.m - 1, value.d + days));
  return { ...value, y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
}

// The same day of month, `months` later; null when that day does not exist
// (RFC 5545: an invalid date such as February 30 is skipped, not moved).
function addMonths(value, months) {
  const index = value.m - 1 + months;
  const y = value.y + Math.floor(index / 12);
  const m = (((index % 12) + 12) % 12) + 1;
  const date = new Date(Date.UTC(y, m - 1, value.d));
  if (date.getUTCDate() !== value.d) return null;
  return { ...value, y, m };
}

function weekday(value) {
  return new Date(Date.UTC(value.y, value.m - 1, value.d)).getUTCDay();
}

/**
 * Wall-clock start values of a recurring event, DTSTART first, in order, up to
 * the first one starting at or after `endMs`. Supports FREQ
 * DAILY/WEEKLY/MONTHLY/YEARLY with INTERVAL, COUNT, UNTIL and (WEEKLY) BYDAY;
 * returns null for a rule using other parts, which the caller reads as "first
 * occurrence only".
 * @param {object} dtstart parsed DTSTART
 * @param {Record<string, string>} rule parsed RRULE
 * @param {{ instantOf: (value: object) => number, endMs: number }} bounds
 */
export function expandRule(dtstart, rule, { instantOf, endMs }) {
  const freq = rule.FREQ;
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;
  const supported = new Set(['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST', 'BYDAY']);
  if (Object.keys(rule).some((part) => !supported.has(part))) return null;
  let byDay = null;
  if (rule.BYDAY !== undefined) {
    if (freq !== 'WEEKLY') return null;
    const days = rule.BYDAY.split(',').map((day) => day.trim().toUpperCase());
    if (days.some((day) => !WEEKDAYS.includes(day))) return null;
    byDay = days.map((day) => WEEKDAYS.indexOf(day));
  }
  const interval = Math.max(1, Number.parseInt(rule.INTERVAL ?? '1', 10) || 1);
  const count = rule.COUNT !== undefined ? Number.parseInt(rule.COUNT, 10) : null;
  const until = rule.UNTIL !== undefined ? parseDateValue(rule.UNTIL) : null;
  const weekStart = WEEKDAYS.indexOf((rule.WKST ?? 'MO').toUpperCase());

  const values = [];
  const isPastUntil = (value, instant) => {
    if (!until) return false;
    if (until.date) {
      return Date.UTC(value.y, value.m - 1, value.d) > Date.UTC(until.y, until.m - 1, until.d);
    }
    return until.utc
      ? instant > toInstant(until)
      : Date.UTC(value.y, value.m - 1, value.d, value.h, value.mi, value.s) >
          Date.UTC(until.y, until.m - 1, until.d, until.h, until.mi, until.s);
  };
  // `emit` returns false once the expansion must stop.
  const emit = (value) => {
    if (count !== null && values.length >= count) return false;
    const instant = instantOf(value);
    if (instant >= endMs || isPastUntil(value, instant)) return false;
    values.push(value);
    return true;
  };

  if (!emit(dtstart)) return values;
  const startDay = Date.UTC(dtstart.y, dtstart.m - 1, dtstart.d);
  for (let step = 1; step < MAX_ITERATIONS; step += 1) {
    if (freq === 'DAILY') {
      if (!emit(addDays(dtstart, step * interval))) return values;
    } else if (freq === 'WEEKLY' && !byDay) {
      if (!emit(addDays(dtstart, step * interval * 7))) return values;
    } else if (freq === 'WEEKLY') {
      // The week of DTSTART (from WKST), then every `interval` weeks.
      const offset = (weekday(dtstart) - weekStart + 7) % 7;
      const weekFirstDay = addDays(dtstart, (step - 1) * interval * 7 - offset);
      const days = byDay
        .map((day) => addDays(weekFirstDay, (day - weekStart + 7) % 7))
        .sort((a, b) => Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d));
      for (const value of days) {
        if (Date.UTC(value.y, value.m - 1, value.d) <= startDay) continue;
        if (!emit(value)) return values;
      }
    } else {
      const value = addMonths(dtstart, step * interval * (freq === 'YEARLY' ? 12 : 1));
      if (value && !emit(value)) return values;
    }
  }
  return values;
}

// --- Events ------------------------------------------------------------------

function formatDate(value) {
  const pad = (n, size = 2) => String(n).padStart(size, '0');
  return `${pad(value.y, 4)}-${pad(value.m)}-${pad(value.d)}`;
}

// The core keeps the integration's events overlapping a window: `start < to`
// and either `end > from` or `start >= from` (exclusive end).
export function overlaps(event, fromMs, toMs) {
  return event.startMs < toMs && (event.endMs > fromMs || event.startMs >= fromMs);
}

/**
 * The occurrences of the events of an iCalendar text overlapping a window,
 * cancelled ones removed, recurrences expanded, sorted by start.
 *
 * Each occurrence has a stable `key` (the UID, plus the original start of the
 * occurrence for a recurring event) from which the Gladys external id is
 * derived.
 *
 * @param {string} text iCalendar text
 * @param {{ from: Date, to: Date, timezone?: string }} options
 * @returns {Array<{ key: string, summary: string, start: string, end: string | null, fullDay: boolean, location: string | null, description: string | null, url: string | null, startMs: number, endMs: number }>}
 */
export function readEvents(text, { from, to, timezone } = {}) {
  const calendar = parseCalendar(text);
  const defaultZone = resolveTimeZone(timezone ?? calendar.timezone, DEFAULT_TIMEZONE);
  const fromMs = from.getTime();
  const toMs = to.getTime();

  const masters = [];
  const overrides = new Map(); // uid -> Map(recurrence instant -> event)
  for (const event of calendar.events) {
    if (!event.dtstart) continue;
    if (event.recurrenceId && event.uid) {
      if (!overrides.has(event.uid)) overrides.set(event.uid, new Map());
      overrides.get(event.uid).set(toInstant(event.recurrenceId, defaultZone), event);
    } else {
      masters.push(event);
    }
  }

  const occurrences = new Map();
  const addOccurrence = (event, start, key) => {
    if (event.status === 'CANCELLED') {
      occurrences.delete(key);
      return;
    }
    const occurrence = buildOccurrence(event, start, key, defaultZone);
    if (overlaps(occurrence, fromMs, toMs)) occurrences.set(key, occurrence);
  };

  for (const event of masters) {
    const uid = event.uid || fallbackUid(event);
    const eventOverrides = overrides.get(event.uid) ?? new Map();
    overrides.delete(event.uid);
    const instantOf = (value) => toInstant(value, defaultZone);
    const starts = event.rrule
      ? expandRule(event.dtstart, event.rrule, { instantOf, endMs: toMs })
      : null;
    if (!starts) {
      addOccurrence(event, event.dtstart, uid);
      continue;
    }
    const excluded = new Set(event.exdates.map(instantOf));
    for (const start of starts) {
      const instant = instantOf(start);
      if (excluded.has(instant)) continue;
      const key = `${uid}|${new Date(instant).toISOString()}`;
      const override = eventOverrides.get(instant);
      if (override) {
        addOccurrence(override, override.dtstart, key);
      } else {
        addOccurrence(event, start, key);
      }
    }
    // A moved occurrence whose original start is outside the expanded range
    // (before an UNTIL change, past the window...) still shows if it overlaps.
    for (const [instant, override] of eventOverrides) {
      const key = `${uid}|${new Date(instant).toISOString()}`;
      if (!occurrences.has(key) && !starts.some((start) => instantOf(start) === instant)) {
        addOccurrence(override, override.dtstart, key);
      }
    }
  }
  // Overrides whose master is not in the file: shown as single events.
  for (const [uid, eventOverrides] of overrides) {
    for (const [instant, override] of eventOverrides) {
      addOccurrence(override, override.dtstart, `${uid}|${new Date(instant).toISOString()}`);
    }
  }

  return [...occurrences.values()].sort(
    (a, b) => a.startMs - b.startMs || (a.key < b.key ? -1 : 1),
  );
}

function fallbackUid(event) {
  const start = event.dtstart;
  return `no-uid:${formatDate(start)}T${start.h}:${start.mi}:${event.summary ?? ''}`;
}

function buildOccurrence(event, start, key, defaultZone) {
  const master = event.dtstart;
  if (start.date) {
    // Full day: calendar dates, the end exclusive (iCalendar DTEND convention).
    let lengthDays = 1;
    if (event.dtend && event.dtend.date) {
      lengthDays = Math.round(
        (Date.UTC(event.dtend.y, event.dtend.m - 1, event.dtend.d) -
          Date.UTC(master.y, master.m - 1, master.d)) /
          DAY_MS,
      );
    } else if (event.duration) {
      lengthDays = event.duration.days + Math.ceil(event.duration.ms / DAY_MS);
    }
    lengthDays = Math.max(1, lengthDays);
    const end = addDays(start, lengthDays);
    return {
      key,
      summary: event.summary ?? '',
      start: formatDate(start),
      end: formatDate(end),
      fullDay: true,
      location: event.location || null,
      description: event.description || null,
      url: event.url || null,
      startMs: toInstant(start, defaultZone),
      endMs: toInstant(end, defaultZone),
    };
  }
  const startMs = toInstant(start, defaultZone);
  let lengthMs = null;
  if (event.dtend && !event.dtend.date) {
    lengthMs = toInstant(event.dtend, defaultZone) - toInstant(master, defaultZone);
  } else if (event.duration) {
    lengthMs = event.duration.days * DAY_MS + event.duration.ms;
  }
  const endMs = lengthMs === null ? startMs : startMs + Math.max(0, lengthMs);
  return {
    key,
    summary: event.summary ?? '',
    start: new Date(startMs).toISOString(),
    end: lengthMs === null ? null : new Date(endMs).toISOString(),
    fullDay: false,
    location: event.location || null,
    description: event.description || null,
    url: event.url || null,
    startMs,
    endMs,
  };
}
