# VereinsCockpit

Interaktiver UI-Prototyp für das Organisationsteam eines Musikvereins. Ohne Build-Schritt und ohne npm-Abhängigkeiten.

## Lokal starten

Voraussetzung: Node.js 20 oder neuer.

```sh
npm run dev
```

Alternativ ohne npm: `node server.mjs`.

Anschließend http://localhost:5173 öffnen. Mit `PORT=8080 npm run dev` lässt sich ein anderer Port verwenden.

## Ausprobieren

- Drei Looks im Design-Studio vergleichen: **Studio** (Violett), **Vereinshaus** (Grün mit Serifenschrift) und **Backstage** (Dunkel).
- Sommerfest und Jahreskonzert mit jeweils neun realistischen Aufgaben öffnen.
- Aufgaben abhaken, Zuständigkeiten ändern, nach Person, Status oder Titel filtern.
- Veranstaltungsdatum ändern: Fristen folgen automatisch dem neuen Termin.
- Aus Vorlagen neue Veranstaltungen anlegen; sie starten mit offenen Aufgaben.
- Eigene Aufgaben ergänzen und Erfahrungen für das nächste Jahr notieren.
- Mobile und Desktop-Ansichten verwenden.

Die Demo zeigt Anna als beispielhafte Nutzerin; es gibt noch keine Anmeldung. Alle Änderungen und der gewählte Look werden ausschließlich im Local Storage des jeweiligen Browsers gespeichert. Kein gemeinsamer Datenbestand, keine Server-Datenbank und keine Synchronisierung zwischen Geräten. Browserdaten löschen setzt die Demo zurück. Die dargestellten Termine sind Beispieldaten für 2027. Schriftarten werden optional von Google Fonts geladen; bei fehlender Verbindung greifen Systemschriften.

## Prüfen

```sh
npm run check
npm test
```

Für eine produktive Team-Version folgen Anmeldung, Rollen, gemeinsame Datenbank, Benachrichtigungen und Backups. Der lokale Entwicklungsserver ist ausschließlich an `127.0.0.1` gebunden.
