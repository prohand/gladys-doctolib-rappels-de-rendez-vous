# Doctolib

Ihre Doctolib-Arzttermine im Gladys-Kalender, über den Kalender-Exportlink Ihres Kontos. Gladys kann Sie dann an einen Termin erinnern, ihn ansagen oder auf einem Dashboard anzeigen.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Doctolib** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Ihren Kalender aktivieren

Termine sind persönliche Daten: Jeder Gladys-Benutzer aktiviert die Integration für sich selbst, mit seinem eigenen Link, und niemand sonst sieht seinen Kalender, solange er ihn nicht teilt.

1. Kopieren Sie in Ihrem Doctolib-Konto den **Kalender-Exportlink** Ihrer Termine (eine Adresse, die auf `.ics` endet oder mit `webcal://` beginnt). Dieser Link ist privat: Wer ihn besitzt, kann Ihre Termine lesen.
2. Öffnen Sie in Gladys die Seite der Doctolib-Integration, Bereich **Meine Kalender**.
3. Fügen Sie den Link unter **Kalender-Exportlink** ein, ändern Sie bei Bedarf den **Kalendernamen** (Standard `Doctolib`) und klicken Sie auf **Aktivieren**.

Einige Sekunden später erscheint ein Kalender **Doctolib** in der Kalenderansicht von Gladys. Er ist standardmäßig **privat**: Teilen Sie ihn in den Kalendereinstellungen, damit der Haushalt und die Szenen ihn sehen.

Jeder iCalendar-Link funktioniert genauso: Bietet Ihr Doctolib-Konto keinen Export an, tragen Sie Ihre Termine in einen Kalender (Google, Outlook, Nextcloud…) ein und verwenden Sie dessen private iCal-Adresse.

## Was synchronisiert wird

- die Termine von vor 30 Tagen bis ein Jahr im Voraus, mit Uhrzeit, Ort, Details und Link;
- ein abgesagter oder aus Doctolib entfernter Termin verschwindet bei der nächsten Synchronisierung aus Gladys;
- ein verschobener Termin wird an Ort und Stelle aktualisiert;
- die Uhrzeiten werden aus der Zeitzone der Datei umgerechnet (Europe/Paris, wenn sie keine angibt).

Die Integration schreibt nie in Doctolib: Sie liest nur den Export.

## Konfiguration (Administrator)

- **Synchronisierungsintervall (Minuten)**: wie oft jeder aktivierte Kalender neu geladen wird (15 bis 1440, Standard 60).
- Schaltfläche **Jetzt synchronisieren**: synchronisiert sofort jeden aktivierten Kalender und zeigt, wie viele anstehende Termine gefunden wurden oder warum ein Kalender fehlgeschlagen ist.

Der Status oben auf der Seite wird rot, wenn der Link eines Benutzers nicht mehr funktioniert (abgelaufener Link, Seite, die kein Kalender ist…), mit dem Grund.

## Szenen und Dashboards

Gladys hat keine Szenenauslöser, Szenenaktionen oder Widgets speziell für eine Kalenderintegration: Nutzen Sie die eingebauten Kalenderfunktionen mit dem Doctolib-Kalender, sobald er **geteilt** ist.

- **Terminerinnerung**: eine Szene mit dem Kalenderauslöser „ein Ereignis steht bevor“ (`calendar.event-is-coming`) auf dem Kalender **Doctolib**, zum Beispiel 60 Minuten vorher, dann eine Aktion **Nachricht senden** mit Name und Ort des Termins (Variablen aus dem Szeneneditor).
- **Dashboards**: Das Kalender-Widget des Gladys-Dashboards zeigt Ihre nächsten Termine.
- **Assistent**: Fragen Sie Gladys nach Ihren nächsten Ereignissen.

## Datenschutz

- Der Exportlink wird von Gladys als geheimes Feld gespeichert und nie in die Protokolle geschrieben.
- Die Integration kontaktiert nur die Adresse Ihres Links, über HTTPS (`http://`-Links werden abgelehnt).

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/issues).
