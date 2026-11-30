// -----------------------------------------------------------------------------
// Consistency checks between `gladys-assistant-integration.json` and the code.
// The manifest is validated by the store indexer, but nothing there can know
// which handlers the code actually registers — these tests keep both in sync.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACTION_KEYS } from '../src/app.js';
import {
  DEFAULT_ACCOUNT,
  DEFAULT_CONFIG,
  SYNC_INTERVAL_MAX,
  SYNC_INTERVAL_MIN,
} from '../src/config.js';
import { LANGUAGES } from '../src/i18n.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

// Every list of form fields the manifest can declare (same field grammar).
const allFields = [
  ...(manifest.config_schema ?? []),
  ...(manifest.account_schema ?? []),
  ...(manifest.contact_schema ?? []),
  ...[
    ...(manifest.actions ?? []),
    ...(manifest.scene_triggers ?? []),
    ...(manifest.scene_actions ?? []),
  ].flatMap((item) => item.fields ?? []),
  ...(manifest.widgets ?? []).flatMap((widget) => widget.settings ?? []),
];

// Manifest fields older Gladys releases reject as unknown, with the first
// release accepting them. The store validator refuses a manifest whose
// `gladys_version` minimum is lower: these tests catch it before a release.
const CATEGORIES_MIN_GLADYS_VERSION = [4, 86, 0];
const CALENDAR_TYPE_MIN_GLADYS_VERSION = [5, 2, 0];
const COUNTRIES_MIN_GLADYS_VERSION = [5, 3, 0];

const keysOf = (list) => (list ?? []).map((entry) => entry.key);

// Minimum version of the manifest `gladys_version` range, e.g. [5, 1, 0].
function minGladysVersion() {
  const match = manifest.gladys_version.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, 'gladys_version must declare a minimum version');
  return match.slice(1).map(Number);
}

function isAtLeast(version, required) {
  for (let i = 0; i < required.length; i += 1) {
    if (version[i] !== required[i]) {
      return version[i] > required[i];
    }
  }
  return true;
}

test('every manifest action has a registered handler, and vice versa', () => {
  assert.deepEqual(keysOf(manifest.actions).sort(), [...ACTION_KEYS].sort());
});

test('declaring catalog categories requires Gladys >= 4.86.0', () => {
  // The store vocabulary itself is checked by the store validator (unknown
  // keys are dropped with a warning there) — what this test pins is the
  // coupling rule: older cores reject any unknown manifest field, so a
  // manifest declaring `categories` must not claim compatibility below the
  // first release that accepts it.
  assert.ok(manifest.categories.length >= 1 && manifest.categories.length <= 3);
  assert.ok(
    isAtLeast(minGladysVersion(), CATEGORIES_MIN_GLADYS_VERSION),
    `categories requires gladys_version >= 4.86.0, got "${manifest.gladys_version}"`,
  );
});

test('a calendar integration requires Gladys >= 5.2.0, countries >= 5.3.0', () => {
  assert.equal(manifest.type, 'calendar');
  assert.ok(isAtLeast(minGladysVersion(), CALENDAR_TYPE_MIN_GLADYS_VERSION));
  if (manifest.countries !== undefined) {
    assert.ok(isAtLeast(minGladysVersion(), COUNTRIES_MIN_GLADYS_VERSION));
    for (const country of manifest.countries) assert.match(country, /^[A-Z]{2}$/);
  }
});

test('a calendar integration declares no scene triggers, scene actions nor widgets', () => {
  // Gladys has none of them for the calendar type: the reminders are the core
  // `calendar.event-is-coming` trigger on the synced calendar.
  for (const field of ['scene_triggers', 'scene_actions', 'widgets']) {
    assert.equal(manifest[field], undefined, `${field} must not be declared`);
  }
});

test('the integration only talks to the Doctolib cloud', () => {
  assert.deepEqual(manifest.transports, ['cloud']);
});

test('config_schema defaults stay consistent with DEFAULT_CONFIG', () => {
  for (const field of manifest.config_schema) {
    if (field.default !== undefined) {
      assert.equal(
        DEFAULT_CONFIG[field.key],
        field.default,
        `DEFAULT_CONFIG.${field.key} must match the manifest default`,
      );
    }
  }
  const interval = manifest.config_schema.find((field) => field.key === 'sync_interval');
  assert.equal(interval.min, SYNC_INTERVAL_MIN);
  assert.equal(interval.max, SYNC_INTERVAL_MAX);
});

test('account_schema keys and defaults stay consistent with DEFAULT_ACCOUNT', () => {
  const valueFields = manifest.account_schema.filter((field) => field.type !== 'section');
  assert.deepEqual(
    valueFields.map((field) => field.key).sort(),
    Object.keys(DEFAULT_ACCOUNT).sort(),
  );
  for (const field of valueFields) {
    if (field.default !== undefined) assert.equal(DEFAULT_ACCOUNT[field.key], field.default);
  }
  // The export link carries a private token: a secret field, never echoed back.
  assert.equal(manifest.account_schema.find((field) => field.key === 'ics_url').type, 'secret');
});

test('section fields are purely presentational', () => {
  const sections = allFields.filter((f) => f.type === 'section');
  assert.ok(sections.length > 0, 'the account form opens with a section block');
  for (const section of sections) {
    // A section stores NO value: declaring `required`, `default` or
    // `placeholder` on it rejects the manifest, and its key must never leak
    // into the config the code manipulates.
    assert.equal(section.required, undefined, `section "${section.key}" must not be required`);
    assert.equal(section.default, undefined, `section "${section.key}" must not have a default`);
    assert.equal(
      section.placeholder,
      undefined,
      `section "${section.key}" must not have a placeholder`,
    );
    assert.ok(section.label?.en, `section "${section.key}" needs an English label`);
    assert.ok(
      !(section.key in DEFAULT_CONFIG) && !(section.key in DEFAULT_ACCOUNT),
      `section "${section.key}" stores no value and must not appear in the defaults`,
    );
    for (const link of section.links ?? []) {
      assert.match(link.url, /^https:\/\//, 'section links must be https');
    }
  }
});

test('the manifest version is the package version, and the image is tagged with it', () => {
  // The Release workflow writes all three: a mismatch means one was edited by
  // hand, and Gladys would offer a version whose image is another one.
  assert.equal(manifest.version, pkg.version, 'manifest version must match package.json');
  assert.ok(
    manifest.docker_image.endsWith(`:${manifest.version}`),
    `docker_image must be tagged :${manifest.version}, got "${manifest.docker_image}"`,
  );
});

test('the catalog description holds 10 to 100 characters per language', () => {
  // A store rule (the catalog card is short): a longer text rejects the
  // manifest.
  assert.ok(manifest.description.en, 'the description needs an English text');
  for (const [lang, text] of Object.entries(manifest.description)) {
    assert.ok(
      text.length >= 10 && text.length <= 100,
      `description.${lang} has ${text.length} characters (10 to 100 allowed)`,
    );
  }
});

test('field placeholders are multi-language objects', () => {
  // Like `label` and `description`: a plain string rejects the manifest.
  const withPlaceholder = allFields.filter((f) => f.placeholder !== undefined);
  assert.ok(withPlaceholder.length > 0, 'the account form shows placeholders');
  for (const field of withPlaceholder) {
    assert.equal(typeof field.placeholder, 'object', `field "${field.key}": placeholder`);
    assert.ok(field.placeholder.en, `field "${field.key}": placeholder needs an English text`);
  }
});

test('every multi-language text of the manifest has en, fr, de and es', () => {
  const missing = [];
  const visit = (value, path) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (['label', 'description', 'placeholder'].includes(key) && typeof child === 'object') {
          for (const lang of LANGUAGES) {
            if (typeof child[lang] !== 'string' || child[lang].length === 0) {
              missing.push(`${path}.${key}.${lang}`);
            }
          }
        } else {
          visit(child, `${path}.${key}`);
        }
      }
    }
  };
  visit(manifest, 'manifest');
  assert.deepEqual(missing, []);
});
