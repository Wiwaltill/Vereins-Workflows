# vereinswerk

Planungswerkzeug für das Organisationsteam eines Musikvereins. Die Oberfläche basiert auf dem ausgewählten ersten Bootstrap-Entwurf: Seitennavigation, Planungsübersicht, Veranstaltungstabelle und Checklisten.

## Starten

Voraussetzung: Node.js 20 oder neuer. Keine Installation oder Build-Schritte erforderlich.

```sh
node server.mjs
```

Anschließend http://localhost:5173 öffnen. Alternativ: `npm run dev`, sofern npm installiert ist.
Mit `PORT=8080 node server.mjs` lässt sich ein anderer Port verwenden.

Die Bibliothek Bootstrap 5.3.8 liegt unter `vendor/` inklusive MIT-Lizenz. Es gibt keine externen Schriftarten oder CDN-Abhängigkeiten zur Laufzeit. Frühere Links mit `ui`-Parameter öffnen ebenfalls die Bootstrap-Oberfläche; der alte Parameter wird entfernt. Direkte Links zur ausgewählten Ansicht und Veranstaltung bleiben möglich.

## Funktionen

- Planungsübersicht mit offenen Aufgaben und Fortschritt der Veranstaltungen.
- Sommerfest und Jahreskonzert mit jeweils neun realistischen Aufgaben und vier beispielhaften Verantwortlichen.
- Aufgaben abhaken und Zuständigkeiten direkt in den Listen ändern.
- Aufgaben nach Titel, Verantwortlichen und Status filtern.
- Veranstaltungsdatum ändern: Fristen folgen automatisch dem neuen Termin.
- Aus Vorlagen weitere Veranstaltungen mit zunächst offenen Aufgaben anlegen.
- Eigene Aufgaben ergänzen und Notizen für das nächste Jahr festhalten.
- Responsive Darstellung; breite Tabellen sind auf kleinen Geräten horizontal scrollbar.

Vorhandene Daten bleiben unter dem bisherigen Local-Storage-Schlüssel `vereinscockpit-v1` erhalten. Die Demo zeigt Anna als beispielhafte Nutzerin; es gibt noch keine Anmeldung. Alle Änderungen werden ausschließlich im jeweiligen Browser gespeichert. Es gibt noch keinen gemeinsamen Datenbestand und keine Synchronisierung zwischen Geräten. Browserdaten löschen setzt die Demo zurück. Die dargestellten Termine sind Beispieldaten für 2027.

## Prüfung

```sh
node --check src/app.js
node --check src/data.js
node --check server.mjs
node --test
```

Alternativ: `npm run check` und `npm test`.

Für eine produktive Team-Version folgen Anmeldung, Rollen, gemeinsame Datenbank und Backups. Der lokale Entwicklungsserver ist ausschließlich an `127.0.0.1` gebunden.

## Aufbau

- `src/data.js`: Vorlagen, Veranstaltungsinstanzen, relative Fristen und Fortschrittsberechnung.
- `src/app.js`: Ansichten, Browser-Speicherung und Bedienung.
- `src/styles.css`: Layoutanpassungen für die Bootstrap-Oberfläche.
- `server.mjs`: lokaler Entwicklungsserver.

Ein späterer UI-Wechsel kann auf den vorhandenen Datenfunktionen und Veranstaltungsdaten aufbauen.
