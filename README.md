# vereinswerk

Gemeinsames Planungswerkzeug für das Organisationsteam eines Musikvereins, mit Bootstrap-Oberfläche, Anmeldung und zentraler SQLite-Datenbank. Alle angemeldeten Teammitglieder sehen und bearbeiten dieselben Veranstaltungen und Aufgaben.

## Lokal starten und ersten Zugang einrichten

Voraussetzung: **Node.js 24 oder neuer**. Es werden keine npm-Pakete benötigt. SQLite ist über `node:sqlite` eingebunden.

```sh
node server.mjs
```

1. http://localhost:5173 öffnen.
2. Beim ersten Start erscheint im **Server-Terminal** ein zufälliger Einrichtungscode. Er ist nicht im Repository gespeichert und kann alternativ über die Umgebungsvariable `SETUP_TOKEN` vorgegeben werden.
3. Diesen Code im Einrichtungsformular eingeben und das erste Konto mit Name, E-Mail und einem Passwort mit mindestens 12 Zeichen anlegen. Dieses Konto erhält die Teamverwaltung. Sobald ein Konto existiert, ist die Einrichtung gesperrt.
4. Eine Veranstaltung aus einer Vorlage anlegen. Die Vorlagen enthalten Sommerfest und Jahreskonzert, jeweils mit neun Aufgaben. Wahlweise lassen sich über die leere Planungsübersicht die Beispielveranstaltungen laden.
5. Unter **Team & Konto** für weitere Mitglieder einen Einladungslink erzeugen und persönlich weitergeben. Der Link ist an die eingetragene E-Mail gebunden, 7 Tage gültig und einmal verwendbar. Das neue Mitglied legt seinen eigenen Namen und sein Passwort fest. Es wird keine E-Mail automatisch versendet. Eine neue Einladung für dieselbe Adresse ersetzt den bisherigen Link.

Alternativ: `npm run dev`, sofern npm installiert ist.

Die Datenbank wird unter `.data/vereinswerk.sqlite` angelegt. Datenbank, Sitzungen, Konten, Passworthashes und Umgebungsdateien sind durch `.gitignore` vom Repository ausgeschlossen. Es gibt keine Demo-Passwörter oder vorgegebenen Benutzerkonten. Anzeigenamen sind eindeutig, damit Zuständigkeiten klar zugeordnet werden können.

## Bestehende Browserdaten übernehmen

Nach der Einrichtung kann die Teamverwaltung in der **noch leeren** Übersicht „Bisherige Browserdaten übernehmen“ wählen. Dabei werden die Veranstaltungen aus dem bisherigen Local-Storage-Schlüssel `vereinscockpit-v1` nach Bestätigung atomar in die zentrale Datenbank importiert, einschließlich Aufgabenstatus und Notizen. Neue interne IDs verhindern Kollisionen.

Der Import funktioniert nur in dem Browser und unter derselben Adresse (inklusive Port), unter der der Prototyp genutzt wurde. Die alten Browserdaten bleiben als Sicherung erhalten. Ein Import oder das Laden von Beispielen in eine bereits gefüllte Datenbank wird abgelehnt; bestehende Teamdaten werden dabei nicht überschrieben.

## Zusammenarbeit

- Alle Teammitglieder können Veranstaltungen aus Vorlagen anlegen, Aufgaben ergänzen, Aufgaben abhaken, Zuständigkeiten ändern, Veranstaltungstermine anpassen und gemeinsame Notizen speichern.
- Änderungen werden sofort an den Server geschickt. Erst nach Bestätigung gelten sie als gespeichert.
- Die Oberfläche prüft alle 8 Sekunden auf Änderungen anderer Mitglieder. Während einer Formulareingabe, bei offenen Dialogen oder ungespeicherten Notizen wird die Anzeige nicht automatisch ersetzt. „Aktualisieren“ lädt den Stand manuell.
- Aufgabe und Veranstaltung haben jeweils eigene Versionsnummern. Verschiedene Aufgaben können parallel bearbeitet werden. Bei konkurrierenden Änderungen derselben Aufgabe oder Veranstaltung wird die veraltete Änderung mit HTTP 409 abgelehnt und der aktuelle Stand geladen. Ungespeicherte Notizentwürfe bleiben im offenen Browserfenster erhalten, bis sie ausdrücklich gespeichert oder verworfen werden.
- Notizen werden über **Notizen speichern** gespeichert, nicht beim Tippen.
- Anmeldung und Sitzungen werden serverseitig geprüft; ein Browserwechsel lädt dieselben Teamdaten. Die Daten bleiben auch nach Serverneustart erhalten.

Einladung und Browserdatenimport sind auf die Teamverwaltung beschränkt. Mitglieder haben die gleichen Bearbeitungsrechte für die gemeinsame Planung, können aber keine Zugänge anlegen.

## Auf einem gemeinsamen Server betreiben

Der lokale Start allein stellt die Anwendung noch nicht im Internet bereit. Das Team benötigt eine gemeinsame Server-Adresse. Für einen eigenen Server sind Docker Compose und ein HTTPS-Proxy vorbereitet:

1. Eine Domain auf die öffentliche IP des Servers zeigen lassen. Ports 80 und 443 müssen erreichbar sein.
2. Repository auf dem Server auschecken, `.env.example` nach `.env` kopieren und `APP_DOMAIN` auf die eigene Domain setzen (ohne Protokoll und Pfad).
3. Starten:

```sh
docker compose up -d --build
docker compose logs app
```

Caddy stellt HTTPS bereit und leitet an die App weiter. Den Einrichtungscode aus dem App-Protokoll nur für die Einrichtung verwenden. Anschließend die gewählte HTTPS-Adresse öffnen und die Teamverwaltung anlegen. Die Named Volumes `team-data`, `proxy-data` und `proxy-config` bleiben beim Neuaufbau erhalten. `docker compose down -v` würde die Daten löschen und gehört nicht zu einem normalen Update.

Die App läuft als unprivilegierter Benutzer und wird nicht direkt über einen öffentlichen Port veröffentlicht. Der Proxy und alle App-Instanzen müssen auf **denselben einzelnen App-Server mit persistentem Datenträger** zeigen. Das Setup ist für ein kleines Organisationsteam ausgelegt, nicht für mehrere unabhängig replizierte App-Instanzen.

Ohne Docker können ein Node-Prozess und ein bestehender HTTPS-Reverse-Proxy eingesetzt werden:

```sh
NODE_ENV=production PUBLIC_URL=https://planung.dein-verein.de node server.mjs
```

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind-Adresse. Im Container `0.0.0.0`. |
| `PORT` | `5173` | HTTP-Port hinter dem Proxy. |
| `DATABASE_PATH` | `.data/vereinswerk.sqlite` | Absoluter oder relativer Pfad auf persistentem Speicher. |
| `PUBLIC_URL` | nicht gesetzt | Öffentliche Origin. Muss im Produktivbetrieb mit `https://` beginnen und mit der im Browser verwendeten Adresse übereinstimmen. |
| `NODE_ENV` | nicht gesetzt | `production` erzwingt HTTPS-Konfiguration und Secure-Cookies. |
| `SETUP_TOKEN` | zufällig pro Start | Optionaler Einrichtungscode; nur solange noch kein Konto existiert. |

## Konten und Sicherheit

Passwörter werden mit scrypt und individuellen zufälligen Salts gehasht (N=32768, r=8, p=3). Sitzungen verwenden zufällige Tokens, deren Hashes in SQLite liegen. Cookies sind HttpOnly und SameSite=Lax, im Produktivbetrieb zusätzlich Secure; Sitzungen laufen nach sieben Tagen ab. Schreibende API-Anfragen benötigen eine passende Origin und einen CSRF-Token. Anmeldung, Einrichtung und Einladungsannahme sind gegen schnelle Wiederholungen begrenzt. Server-Eingaben und Rollen werden unabhängig von der Oberfläche geprüft.

Unter **Team & Konto** können Mitglieder ihr eigenes Passwort ändern. Dabei werden ihre anderen Anmeldungen beendet. Bei einem vergessenen Passwort kann der Serverbetreiber das Konto über das Terminal zurücksetzen; das neue Passwort wird verdeckt eingelesen und nicht als Kommandozeilenargument übergeben:

```sh
node scripts/reset-password.mjs anna@verein.de
```

Für Docker: `docker compose exec app node scripts/reset-password.mjs anna@verein.de`. Der Aufruf meldet alle bestehenden Sitzungen des betroffenen Kontos ab. Es gibt noch keinen E-Mail-Versand, keine automatische Passwortwiederherstellung und keine Kontenverwaltung zum Entfernen von Mitgliedern.

## Sicherung und Wiederherstellung

Das Sicherungsskript nutzt die SQLite-Backup-API und kann auch bei laufendem Server verwendet werden:

```sh
node scripts/backup.mjs /sicherer/pfad/vereinswerk-backup.sqlite
```

Im Container: `docker compose exec app node scripts/backup.mjs /app/.data/backup.sqlite`, danach mit `docker compose cp app:/app/.data/backup.sqlite ./vereinswerk-backup.sqlite` auf einen getrennten sicheren Speicher kopieren. Die Sicherung enthält auch Konten und Sitzungen; sie gehört nicht ins Repository. Regelmäßige externe Sicherungen müssen vom Betreiber eingerichtet werden.

Zum Wiederherstellen den App-Prozess stoppen, die aktuelle Datenbank samt vorhandenen `-wal`- und `-shm`-Dateien separat sichern und dann die Backup-Datei als `DATABASE_PATH` einsetzen. Alte Journaldateien dürfen nicht mit einer wiederhergestellten Datenbank vermischt werden. Rechte müssen zum App-Benutzer passen. Danach den Server starten und die Anmeldung sowie Veranstaltungen prüfen.

## Prüfen

```sh
npm run check
node --test --test-timeout=20000
```

Ohne npm können die in `package.json` aufgeführten `node --check`-Aufrufe direkt verwendet werden. Die HTTP-Integrationstests nutzen temporäre Ports und separate Datenbanken. Sie prüfen insbesondere zwei getrennte Benutzer, Einmal-Einladungen, Rollen, konkurrierende Änderungen, Persistenz nach Neustart, CSRF, Validierung, Import, Passwortwechsel, Sitzungslaufzeit und Login-Begrenzung.

## Aufbau

- `server.mjs`: HTTP-API, serverseitige Autorisierung und statische Dateien.
- `lib/store.mjs`: SQLite-Schema, Transaktionen, gemeinsame Daten und Importvalidierung.
- `lib/security.mjs`: Passwort- und Tokenfunktionen sowie Eingabevalidierung.
- `src/api.js`: Client für die geschützte API.
- `src/app.js`: Bootstrap-Ansichten, Anmeldung und Zusammenarbeit.
- `src/data.js`: Vorlagen, relative Fristen und Fortschrittsberechnung.
- `src/styles.css`: Layoutanpassungen für die Bootstrap-Oberfläche.

Bootstrap 5.3.8 liegt lokal unter `vendor/` inklusive MIT-Lizenz. Zur Laufzeit werden keine externen Schriftarten oder CDNs benötigt.
