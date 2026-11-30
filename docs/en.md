# Doctolib

Your Doctolib medical appointments in the Gladys calendar, from the calendar export link of your account. Gladys can then remind you of an appointment, read it out or show it on a dashboard.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Doctolib** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Enable your calendar

Appointments are personal data: every Gladys user enables the integration for themselves, with their own link, and nobody else sees their calendar unless they share it.

1. In your Doctolib account, copy the **calendar export link** of your appointments (an address ending in `.ics`, or starting with `webcal://`). This link is private: whoever has it can read your appointments.
2. In Gladys, open the Doctolib integration page, block **My calendars**.
3. Paste the link in **Calendar export link**, optionally change the **Calendar name** (default `Doctolib`), then **Enable**.

A **Doctolib** calendar appears in the Gladys calendar view a few seconds later. It is **private** by default: share it from the calendar settings to make it visible to the household and to the scenes.

Any iCalendar link works the same way: if your Doctolib account does not offer the export, add your appointments to a calendar (Google, Outlook, Nextcloud...) and use the private iCal address of that calendar.

## What is synced

- the appointments from 30 days ago to one year ahead, with their time, place, details and link;
- a cancelled appointment, or one removed from Doctolib, disappears from Gladys at the next sync;
- a moved appointment is updated in place;
- the times are converted from the time zone of the file (Europe/Paris when it names none).

The integration never writes to Doctolib: it only reads the export.

## Configuration (administrator)

- **Sync interval (minutes)**: how often every enabled calendar is downloaded again (15 to 1440, default 60).
- **Sync now** button: syncs every enabled calendar right away and tells how many upcoming appointments were found, or why a calendar failed.

The status at the top of the page turns red when a user's link no longer works (expired link, page that is not a calendar...), with the reason.

## Scenes and dashboards

Gladys has no scene trigger, scene action nor widget specific to a calendar integration: use the built-in calendar features on the Doctolib calendar, once **shared**.

- **Appointment reminder**: a scene with the calendar trigger "an event is coming" (`calendar.event-is-coming`) on the **Doctolib** calendar, for example 60 minutes before, then a **Send a message** action quoting the name and place of the appointment (variables offered by the scene editor).
- **Dashboards**: the calendar widget of the Gladys dashboard shows your next appointments.
- **Assistant**: ask Gladys what your next events are.

## Privacy

- The export link is stored by Gladys as a secret field, never written to the logs.
- The integration only talks to the address of your link, over HTTPS (`http://` links are refused).

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/issues).
