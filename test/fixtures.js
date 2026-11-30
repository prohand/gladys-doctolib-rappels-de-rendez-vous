// -----------------------------------------------------------------------------
// Test fixtures: an iCalendar export shaped like Doctolib's, and a fake fetch.
// -----------------------------------------------------------------------------

export const ICS_URL = 'https://www.doctolib.test/calendar/secret-token-123.ics';

// Folded lines, a VTIMEZONE block, an event with an alarm, a cancelled one, a
// full-day one, a UTC one and a floating one.
export const DOCTOLIB_ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Doctolib//Appointments//FR',
  'X-WR-CALNAME:Doctolib',
  'X-WR-TIMEZONE:Europe/Paris',
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Paris',
  'BEGIN:STANDARD',
  'DTSTART:19701025T030000',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'END:STANDARD',
  'END:VTIMEZONE',
  'BEGIN:VEVENT',
  'UID:appointment-1@doctolib.fr',
  'DTSTAMP:20261120T080000Z',
  'DTSTART;TZID=Europe/Paris:20261205T093000',
  'DTEND;TZID=Europe/Paris:20261205T100000',
  'SUMMARY:Dr Martin\\, médecin généraliste',
  'LOCATION:12 rue de la Paix\\, 75002 Paris',
  'DESCRIPTION:Consultation de suivi.\\nApportez votre carte Vitale.',
  'URL:https://www.doctolib.fr/account/appointments/1',
  'BEGIN:VALARM',
  'ACTION:DISPLAY',
  'DESCRIPTION:Reminder',
  'TRIGGER:-PT1H',
  'END:VALARM',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:appointment-2@doctolib.fr',
  'DTSTART;TZID=Europe/Paris:20261210T140000',
  'DTEND;TZID=Europe/Paris:20261210T143000',
  'SUMMARY:Dentiste',
  'STATUS:CANCELLED',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:appointment-3@doctolib.fr',
  'DTSTART:20270115T080000Z',
  'DURATION:PT45M',
  'SUMMARY:Kinésithérapeute - séance de rééducation du genou après une longue',
  '  opération',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:appointment-4@doctolib.fr',
  'DTSTART;VALUE=DATE:20261220',
  'DTEND;VALUE=DATE:20261221',
  'SUMMARY:Analyses de sang à jeun',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:appointment-5@doctolib.fr',
  'DTSTART:20261201T170000',
  'DTEND:20261201T171500',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:appointment-old@doctolib.fr',
  'DTSTART:20250101T080000Z',
  'DTEND:20250101T083000Z',
  'SUMMARY:Too old',
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n');

/**
 * A fake `fetch` answering every request with one response (its `body` can be
 * changed between two syncs), and recording the requested URLs.
 */
export function fakeFetch({ status = 200, body = DOCTOLIB_ICS, headers = {}, error } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (error) throw error;
    return new Response(fetchImpl.body, { status, headers });
  };
  fetchImpl.calls = calls;
  fetchImpl.body = body;
  return fetchImpl;
}
