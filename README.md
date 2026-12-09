# vereinswerk – UI-Vergleich

Interaktiver Prototyp für das Organisationsteam eines Musikvereins. Vier tatsächlich eingebundene CSS-Frameworks mit unterschiedlichen Seitenstrukturen und Bedienkonzepten, keine Farbvarianten desselben Layouts.

| Variante | Framework | Gestaltung und Arbeitsweise |
| --- | --- | --- |
| Flow | Framework7 9.0.2 (iOS-CSS) | Kompakte Listenoberfläche mit schmale Icon-Leiste, sortierbare Tabellen, direkte Filter und Hell-/Dunkel-Umschaltung |
| Verwaltung | Bootstrap 5.3.8 | Seitennavigation, Kennzahlen, Veranstaltungstabelle, kompakte Aufgabenlisten |
| Aufgabenboard | Bulma 1.0.4 | Horizontale Navigation, Veranstaltungsauswahl, Aufgabenkarten in fünf Bereichsspalten |
| Planungsbuch | Pico CSS 2.1.1 | Typografische Dokumentansicht, chronologische Termine, aufklappbare nächste Schritte und Randnotizen |

Die Bibliotheken liegen versioniert unter `vendor/`; jeweils nur die gewählte CSS-Datei wird eingebunden. Frameworkeigene Komponenten und Klassen werden in der jeweiligen Variante verwendet. Es gibt keine CDN-Laufzeitabhängigkeit, keine externen Schriftarten und keinen Build-Schritt. Alle vier Bibliotheken stehen unter der MIT-Lizenz, siehe Lizenzdateien im gleichen Verzeichnis.

## Starten

Voraussetzung: Node.js 20 oder neuer. Keine Installation erforderlich.

```sh
node server.mjs
```

Alternativ: `npm run dev`, sofern npm installiert ist.

- Flow: http://localhost:5173/?ui=flow
- Verwaltung: http://localhost:5173/?ui=bootstrap
- Aufgabenboard: http://localhost:5173/?ui=bulma
- Planungsbuch: http://localhost:5173/?ui=pico

Oben lässt sich das Framework wechseln. Die aktive Ansicht und Veranstaltung bleiben beim Wechsel erhalten. Mit `PORT=8080 node server.mjs` lässt sich ein anderer Port verwenden.

## Funktionen

- Sommerfest und Jahreskonzert mit jeweils neun realistischen Aufgaben und vier beispielhaften Verantwortlichen.
- Aufgaben abhaken und Zuständigkeiten ändern – in Bulma direkt auf den Boardkarten.
- Veranstaltungsdatum ändern: Fristen folgen automatisch dem neuen Termin.
- Aufgaben nach Titel, Verantwortlichen und Status filtern.
- Aus Vorlagen weitere Veranstaltungen mit zunächst offenen Aufgaben anlegen.
- Eigene Aufgaben ergänzen und Erfahrungen für das nächste Jahr notieren.
- Responsive Darstellung; die Tabelle bzw. das Board ist auf kleinen Geräten horizontal scrollbar.

Alle Varianten teilen den Local-Storage-Schlüssel `vereinscockpit-v1`. Vorhandene Daten des ersten Prototyps bleiben erhalten. Die Demo zeigt Anna als beispielhafte Nutzerin; es gibt noch keine Anmeldung. Alle Änderungen werden ausschließlich im jeweiligen Browser gespeichert. Es gibt noch keinen gemeinsamen Datenbestand und keine Synchronisierung zwischen Geräten. Browserdaten löschen setzt die Demo zurück. Die dargestellten Termine sind Beispieldaten für 2027.

## Prüfung

```sh
node --check src/app.js
node --check src/flow.js
node --check src/data.js
node --check server.mjs
node --test
```

Alternativ: `npm run check` und `npm test`.

Für eine produktive Team-Version folgen Anmeldung, Rollen, gemeinsame Datenbank, Benachrichtigungen und Backups. Der lokale Entwicklungsserver ist ausschließlich an `127.0.0.1` gebunden.

## Framework-Dokumentation

- [Framework7](https://framework7.io/docs/)
- [Bootstrap](https://getbootstrap.com/docs/5.3/getting-started/introduction/)
- [Bulma](https://bulma.io/documentation/start/installation/)
- [Pico CSS](https://picocss.com/docs)

Die Flow-Variante verwendet die iOS-CSS-Komponenten von Framework7 ohne dessen JavaScript-Router. Der gemeinsame Anwendungszustand, die Navigation und die Formulare werden weiterhin vom eigenen JavaScript verwaltet. Der gewählte Hell-/Dunkelmodus wird lokal gespeichert. Die Oberfläche verwendet eigene Gestaltungselemente.


## Flow: Listenoberfläche

Veranstaltungen und Aufgaben werden als sortierbare Tabellen mit direkten Filtern dargestellt. Zuständigkeiten lassen sich in der Zeile bearbeiten. Veranstaltungsdetails und Notizen erscheinen neben der Aufgabenliste, auf schmaleren Bildschirmen darunter. Breite Tabellen bleiben horizontal scrollbar.
