# Doctolib

Your Doctolib medical appointments in the Gladys calendar, from the calendar export link of your account.

_Vos rendez-vous médicaux Doctolib dans le calendrier de Gladys, via le lien d'export d'agenda de votre compte._

A calendar integration (`type: "calendar"`): every Gladys user enables it with their own export link (iCal / `.ics` / `webcal://`) and gets a private "Doctolib" calendar, which feeds the calendar view, the `calendar.event-is-coming` scene trigger (appointment reminders) and the assistant.

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Doctolib** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## How it works

```
index.js        SDK wiring only
src/app.js      handlers: connection, account updates, config, "Sync now", sync timer
src/sync.js     one user's sync: calendar, events, prune window
src/doctolib.js download of the export link (https only, size and time limits)
src/ical.js     iCalendar reader: time zones, full days, recurrences, cancellations
src/i18n.js     user-facing texts in en, fr, de, es
src/config.js   defaults of config_schema and account_schema
```

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-doctolib-rappels-de-rendez-vous · Open in a codespace: https://codespaces.new/prohand/gladys-doctolib-rappels-de-rendez-vous

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-doctolib-rappels-de-rendez-vous:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
