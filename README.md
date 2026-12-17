# vereinswerk

Gemeinsames Planungswerkzeug für das Organisationsteam eines Musikvereins. Bootstrap-Oberfläche, Anmeldung und zentrale MySQL-Datenbank. Vorlagen für Sommerfest und Jahreskonzert sind enthalten.

## Auf dem Webhosting installieren

1. Das Upload-Paket `dist/vereinswerk-webhosting.zip` lokal entpacken und den **Inhalt einschließlich .htaccess-Dateien** per FTP oder Dateimanager hochladen.
2. Die Adresse im Browser öffnen. Der Installationsassistent prüft die Voraussetzungen und fragt die Datenbank-Zugangsdaten deines Hosters ab.
3. Vereinsname und eigenes Administratorkonto anlegen. Fertig. Der Assistent sperrt sich automatisch.

Es gibt keinen Einrichtungscode und keine einzutragenden Sicherheitskeys. Auf dem Webhosting werden weder Node.js noch Composer, Terminalbefehle oder ein Build benötigt. Betrieb im Unterordner ist möglich. Details: [INSTALLATION.md](INSTALLATION.md).

## Im Team arbeiten

Unter **Team & Konto** Einladungslinks erstellen und persönlich weitergeben. Sie sind an die angegebene E-Mail gebunden, einmal verwendbar und sieben Tage gültig. Es werden keine E-Mails versendet. Mitglieder können Veranstaltungen und Aufgaben gemeinsam bearbeiten; die Oberfläche aktualisiert den gemeinsamen Stand regelmäßig. Versionsprüfungen verhindern das Überschreiben gleichzeitig geänderter Aufgaben oder Notizen. Notizen ausdrücklich speichern.

Die leere Übersicht bietet Beispielveranstaltungen für Sommerfest und Jahreskonzert. Neue Veranstaltungen aus Vorlagen erhalten offene Aufgaben und Zuständigkeiten aus dem tatsächlichen Team. Bestehende Browserdaten des Prototyps lassen sich unter derselben Browseradresse in einen leeren Datenbestand importieren.

## Sicherung

Unter **Team & Konto** können Administratoren Veranstaltungsdaten als JSON herunterladen und in einen leeren Planungsbereich importieren. Diese Datei enthält keine Konten oder Passwörter. Für eine vollständige Sicherung die MySQL-Datenbank über den Hoster exportieren und den Ordner `storage/` sichern. Beim Wiederherstellen zusammengehörige Datenbank und Konfiguration verwenden; den Assistenten nicht erneut ausführen.

## Entwicklung

Produktiv werden nur PHP und MySQL benötigt. `python3 tools/package.py` erstellt das Upload-ZIP mit einer Positivliste; lokale Konfiguration, Git, Tests und Entwicklungsdateien werden ausgeschlossen. JavaScript-Domänentests: `node --test tests/data.test.js`. PHP-/MySQL-Integrationstest: `PHP_BIN=/pfad/php MYSQL_TEST_PORT=33077 node --test tests/php.test.mjs` gegen eine eigens angelegte leere Testdatenbank `vereinswerk_test` auf localhost (Benutzer standardmäßig root; `MYSQL_TEST_USER`, `MYSQL_TEST_PASSWORD` und `MYSQL_TEST_DATABASE` überschreiben dies). Niemals eine produktive Datenbank für Tests verwenden.
