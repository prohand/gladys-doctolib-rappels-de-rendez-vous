// -----------------------------------------------------------------------------
// Integration configuration.
//
// Two forms, both declared in `gladys-assistant-integration.json`:
//   - `config_schema`: the administrator's settings, shared by every user
//     (`gladys.getConfig()`, `onConfigUpdated`);
//   - `account_schema`: what each user types in the "My calendars" block when
//     they enable the integration (`gladys.getCalendarAccounts()`).
//
// This module provides the defaults and normalizes the received objects, so
// the rest of the code never has to deal with `undefined` or form strings.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  // Minutes between two downloads of every enabled user's calendar.
  sync_interval: 60,
};

// Bounds of `sync_interval`, also declared in the manifest.
export const SYNC_INTERVAL_MIN = 15;
export const SYNC_INTERVAL_MAX = 1440;

// Defaults of the per-user `account_schema` fields.
export const DEFAULT_ACCOUNT = {
  ics_url: '',
  calendar_name: 'Doctolib',
};

// Limit of a calendar name in Gladys (1 to 100 characters).
const CALENDAR_NAME_MAX = 100;

/**
 * Merge the administrator's config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const interval = Number(raw.sync_interval ?? DEFAULT_CONFIG.sync_interval);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    sync_interval: Number.isFinite(interval)
      ? Math.min(SYNC_INTERVAL_MAX, Math.max(SYNC_INTERVAL_MIN, Math.round(interval)))
      : DEFAULT_CONFIG.sync_interval,
  };
}

/**
 * Merge one user's account values with the defaults.
 * @param {Record<string, unknown>} raw `config` of a calendar account
 */
export function normalizeAccount(raw = {}) {
  const name = typeof raw.calendar_name === 'string' ? raw.calendar_name.trim() : '';
  return {
    ics_url: typeof raw.ics_url === 'string' ? raw.ics_url.trim() : DEFAULT_ACCOUNT.ics_url,
    calendar_name: (name || DEFAULT_ACCOUNT.calendar_name).slice(0, CALENDAR_NAME_MAX),
  };
}
