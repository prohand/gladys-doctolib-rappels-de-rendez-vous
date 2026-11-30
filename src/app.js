// -----------------------------------------------------------------------------
// The integration: SDK handlers and the periodic sync of every enabled user.
//
// Kept apart from index.js so the tests can run it against the SDK's fake
// Gladys (createFakeGladys) with a fake `fetch`.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { TEXTS, localizeError } from './i18n.js';
import { syncAccount } from './sync.js';

// Keys of the manifest `actions` handled here (test/manifest.test.js checks it).
export const ACTION_KEYS = ['sync_now'];

/**
 * Register the handlers of the integration on a GladysIntegration.
 *
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ fetchImpl?: typeof fetch, now?: () => Date, log?: typeof logger }} [options]
 * @returns {{ syncAll: () => Promise<object>, syncUser: (selector: string) => Promise<void>, stop: () => void }}
 */
export function createApp(gladys, options = {}) {
  const { fetchImpl, now = () => new Date(), log = logger } = options;

  let config = normalizeConfig();
  let timer = null;
  let running = null;
  // userSelector -> signature of the calendar last published (see sync.js).
  const publishedCalendars = new Map();
  // userSelector -> the error of its last sync; absent when it succeeded.
  const errors = new Map();
  // userSelector -> promise of its sync in progress, to never run two at once.
  const inFlight = new Map();

  // One user's sync, queued after the one in progress for the same user.
  function runAccount(account) {
    const selector = account.user.selector;
    const previous = inFlight.get(selector) ?? Promise.resolve();
    const next = previous
      .catch(() => {})
      .then(() =>
        syncAccount(gladys, account, { fetchImpl, now: now(), publishedCalendars }).then(
          (result) => {
            errors.delete(selector);
            if (result.skipped) log.debug(`Calendar of user ${selector} not synced (sync off)`);
            else log.info(`Calendar of user ${selector} synced: ${result.events} appointment(s)`);
            return result;
          },
          (err) => {
            errors.set(selector, err);
            // err.message never holds the link: SyncError messages are ours,
            // host API errors quote the core.
            log.warn(`Calendar of user ${selector} not synced: ${err.message}`);
            throw err;
          },
        ),
      );
    inFlight.set(selector, next);
    next
      .finally(() => {
        if (inFlight.get(selector) === next) inFlight.delete(selector);
      })
      .catch(() => {});
    return next;
  }

  // The status shown in the Configuration screen: an error of any user's sync.
  async function publishStatus(total) {
    if (errors.size === 0) {
      await gladys.setConnectionStatus(true);
      return;
    }
    const [firstError] = errors.values();
    await gladys.setConnectionStatus(
      false,
      TEXTS.syncFailed({ failed: errors.size, total, reason: localizeError(firstError) }),
    );
  }

  /** Sync every user who enabled the integration. */
  function syncAll() {
    if (running) return running;
    running = (async () => {
      const accounts = await gladys.getCalendarAccounts();
      const enabled = new Set(accounts.map((account) => account.user.selector));
      // A disabled user: their calendars are already destroyed by the core.
      for (const selector of [...errors.keys()])
        if (!enabled.has(selector)) errors.delete(selector);
      for (const selector of [...publishedCalendars.keys()]) {
        if (!enabled.has(selector)) publishedCalendars.delete(selector);
      }
      const results = [];
      // One user after the other: 30 calendar writes per minute per integration.
      for (const account of accounts) {
        try {
          results.push({ account, ...(await runAccount(account)) });
        } catch (error) {
          results.push({ account, error });
        }
      }
      await publishStatus(accounts.length);
      return summarize(results);
    })();
    return running.finally(() => {
      running = null;
    });
  }

  /** Sync one user after they changed something in "My calendars". */
  async function syncUser(userSelector) {
    // Enabled again after a disable, or a calendar toggle flipped: republish.
    publishedCalendars.delete(userSelector);
    const accounts = await gladys.getCalendarAccounts();
    const account = accounts.find((entry) => entry.user.selector === userSelector);
    if (!account) {
      // Disabled: the core already destroyed the user's calendars.
      errors.delete(userSelector);
    } else {
      await runAccount(account).catch(() => {});
    }
    await publishStatus(accounts.length);
  }

  function schedule() {
    stop();
    timer = setInterval(
      () => {
        syncAll().catch((err) => log.error('Scheduled sync failed', err));
      },
      config.sync_interval * 60 * 1000,
    );
    // The WebSocket keeps the process alive; the timer alone must not.
    timer.unref?.();
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  // --- Handlers ----------------------------------------------------------------

  gladys.on('connected', async () => {
    try {
      config = normalizeConfig(await gladys.getConfig());
      // The core may have changed while we were away (an account updated
      // event is lost while disconnected): republish everything.
      publishedCalendars.clear();
      await syncAll();
    } catch (err) {
      log.error('Initial sync failed', err);
      await gladys.setConnectionStatus(false, localizeError(err)).catch(() => {});
    }
    schedule();
  });

  gladys.on('disconnected', () => stop());

  gladys.onConfigUpdated(async (newConfig) => {
    config = normalizeConfig(newConfig);
    log.info(`Sync interval: ${config.sync_interval} min`);
    schedule();
  });

  gladys.onCalendarAccountUpdated(async (userSelector) => {
    log.info(`Calendar account of user ${userSelector} updated`);
    await syncUser(userSelector);
  });

  gladys.onAction('sync_now', async () => {
    const summary = await syncAll();
    return summary.message;
  });

  return { syncAll, syncUser, stop };
}

/** Totals of a sync run and the message of the "Sync now" action. */
export function summarize(results) {
  const failed = results.filter((result) => result.error);
  const synced = results.filter((result) => !result.error && !result.skipped);
  const upcoming = synced.reduce((total, result) => total + result.upcoming, 0);
  let message;
  if (results.length === 0) {
    message = TEXTS.noAccount();
  } else if (failed.length === 0) {
    message = TEXTS.syncDone({ synced: synced.length, upcoming });
  } else {
    message = TEXTS.syncPartial({
      synced: synced.length,
      failed: failed.length,
      upcoming,
      reason: localizeError(failed[0].error),
    });
  }
  return { synced: synced.length, failed: failed.length, upcoming, message };
}
