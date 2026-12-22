# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-11-30

### Added

- First version of the Doctolib integration, created from the Gladys JavaScript template.
- Calendar integration (`type: "calendar"`): each Gladys user enables it in "My calendars" with the calendar export link (iCal, `.ics` or `webcal://`) of their Doctolib account, and gets a private "Doctolib" calendar in Gladys with their appointments, 30 days back to one year ahead.
- iCalendar reader without dependency: time zones (TZID, `X-WR-TIMEZONE`, floating times), full-day events, durations, cancelled appointments, recurrences (daily, weekly with `BYDAY`, monthly, yearly; `COUNT`, `UNTIL`, `EXDATE`, moved occurrences).
- Cancelled or removed appointments disappear from Gladys at the next sync (publication with a prune window).
- Administrator setting: sync interval (15 to 1440 minutes, default 60), and a "Sync now" button reporting the upcoming appointments or the reason of a failure.
- Connection status naming the calendars that could not be synced, in English, French, German and Spanish.
- User documentation in English, French, German and Spanish, and a cover image drawn for the integration.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).
- Manifest: `countries` FR, DE, IT and NL (where Doctolib operates), `transports` cloud only, `gladys_version` >= 5.3.0, texts in English, French, German and Spanish.

### Removed

- Example code of the template: demo devices, Open-Meteo weather station, demo scene trigger, scene action and widget, with their manifest entries, tests and documentation.

### Security

- The export link is a `secret` field, refused over plain `http://`, and never written to the logs nor to the error messages.

[Unreleased]: https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/releases/tag/v1.1.0
