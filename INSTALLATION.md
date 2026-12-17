# Installation auf normalem Webhosting

Benötigt werden PHP 8.3 oder neuer mit PDO MySQL und Sessions, MySQL ab 5.7 oder MariaDB ab 10.3, HTTPS und ein Apache-kompatibler Webserver mit aktiven .htaccess-Regeln. Der Ordner storage/ muss für PHP beschreibbar sein. Bei nginx muss der Hoster den Zugriff auf app/ und storage/ sowie versteckte Dateien sperren und index.php als Startdatei verwenden.

1. Im Kundenbereich des Hosters eine MySQL-Datenbank mit Benutzer anlegen, sofern noch keine bereitsteht. Servername, Datenbankname, Benutzer und Passwort bereithalten.
2. Upload-ZIP auf dem eigenen Rechner entpacken. Den Inhalt mit allen Unterordnern und .htaccess-Dateien in das gewünschte Webverzeichnis hochladen. Es kann auch ein Unterordner sein. Eine alte index.html im Zielverzeichnis entfernen.
3. Die HTTPS-Adresse aufrufen. Der Assistent öffnet sich automatisch. Voraussetzungen prüfen, Datenbank-Zugangsdaten eingeben, danach Vereinsname und Administratorkonto festlegen. Es ist kein Einrichtungscode erforderlich.
4. Anmelden, Beispielveranstaltungen laden oder eine Veranstaltung anlegen und unter „Team & Konto“ weitere Mitglieder einladen.

Der Assistent legt die Tabellen und die Konfiguration selbst an. Bei bestehenden Tabellen mit gleichem Präfix verlangt er ein anderes Präfix; vorhandene Tabellen werden nicht überschrieben. Nach erfolgreicher Einrichtung ist er gesperrt. Die Konfiguration in storage/ enthält die Datenbank-Zugangsdaten und gehört nicht in ein öffentliches Repository. Fehlende Konfiguration bei vorhandener Installationssperre öffnet die Einrichtung nicht erneut.

Falls die Voraussetzungen rot erscheinen: PHP-Version und Erweiterungen beim Hoster wählen, HTTPS aktivieren oder Schreibrechte für storage/ passend zum Hosting setzen. Keine pauschalen Schreibrechte für alle vergeben. Bei Verbindungsfehlern die Angaben im Hoster-Kundenbereich prüfen; der Datenbank-Server ist nicht bei jedem Hoster localhost.

Vor Updates Datenbank und storage/ sichern. Neue Programmdateien hochladen, den bestehenden Ordner storage/ dabei erhalten. Ein automatischer Mailversand und eine „Passwort vergessen“-Funktion sind derzeit nicht enthalten; Zugangsdaten sicher aufbewahren. Das eigene Passwort lässt sich im angemeldeten Konto ändern.
