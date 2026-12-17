<?php
declare(strict_types=1);
if (!defined('VW_APP')) { http_response_code(404); exit; }
require_once __DIR__ . '/schema.php';
function install_checks(): array {
    $host = strtolower((string)parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'), PHP_URL_HOST));
    return [
        ['PHP 8.3 oder neuer', PHP_VERSION_ID >= 80300, PHP_VERSION],
        ['MySQL-Anbindung (PDO MySQL)', extension_loaded('pdo_mysql'), extension_loaded('pdo_mysql') ? 'Verfügbar' : 'Bitte beim Hoster aktivieren'],
        ['PHP-Sitzungen', extension_loaded('session'), extension_loaded('session') ? 'Verfügbar' : 'Bitte beim Hoster aktivieren'],
        ['Konfiguration speicherbar', is_dir(VW_STORAGE) && is_writable(VW_STORAGE), 'Ordner storage/ muss für PHP beschreibbar sein'],
        ['Verschlüsselte Verbindung', secure_request() || in_array($host, ['localhost','127.0.0.1','[::1]'], true), secure_request() ? 'HTTPS aktiv' : 'Lokal erlaubt; auf dem Webhosting HTTPS verwenden'],
    ];
}
function db_config(array $post): array {
    $host = strval_checked($post['host'] ?? null, 'Datenbank-Server', 253);
    demand(preg_match('/^[a-zA-Z0-9.\-_:]+$/D', $host) === 1, 400, 'Ungültiger Datenbank-Server.');
    $port = filter_var($post['port'] ?? 3306, FILTER_VALIDATE_INT); demand($port !== false && $port >= 1 && $port <= 65535, 400, 'Ungültiger Datenbank-Port.');
    $name = strval_checked($post['database'] ?? null, 'Datenbankname', 64); demand(preg_match('/^[a-zA-Z0-9_$-]+$/D', $name) === 1, 400, 'Ungültiger Datenbankname.');
    $prefix = strval_checked($post['prefix'] ?? 'vw_', 'Tabellenpräfix', 20); demand(preg_match('/^[a-z][a-z0-9_]*$/D', $prefix) === 1, 400, 'Das Tabellenpräfix darf nur mit einem Kleinbuchstaben beginnen und Kleinbuchstaben, Zahlen und Unterstriche enthalten.');
    demand(is_string($post['db_password'] ?? null) && strlen($post['db_password']) <= 1024, 400, 'Datenbank-Passwort fehlt.');
    return ['host' => $host, 'port' => $port, 'database' => $name, 'user' => strval_checked($post['db_user'] ?? null, 'Datenbank-Benutzer', 128), 'password' => $post['db_password'], 'prefix' => $prefix];
}
function check_database(array $config): Store {
    try { $s = new Store(connect_database($config), $config['prefix']); }
    catch (PDOException) { throw new WebError(400, 'Die Datenbankverbindung ist fehlgeschlagen. Bitte Server, Datenbankname, Benutzer und Passwort prüfen.'); }
    $version = $s->one('SELECT VERSION() AS version')['version'];
    $maria = stripos($version, 'MariaDB') !== false;
    preg_match('/(\d+\.\d+\.\d+)/', $version, $match);
    demand(isset($match[1]) && version_compare($match[1], $maria ? '10.3.0' : '5.7.0', '>='), 400, 'MySQL ab 5.7 oder MariaDB ab 10.3 erforderlich.');
    $tables = $s->all('SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()');
    foreach ($tables as $table) demand(!str_starts_with($table['table_name'], $config['prefix']), 409, 'Unter diesem Tabellenpräfix existieren bereits Daten. Bitte ein anderes Präfix verwenden. Vorhandene Tabellen werden nicht verändert.');
    return $s;
}
function perform_install(array $config, array $account): void {
    foreach (install_checks() as $check) demand($check[1], 400, 'Voraussetzung nicht erfüllt: ' . $check[0]);
    $name = strval_checked($account['name'] ?? null, 'Dein Name', 80);
    $email = valid_email($account['email'] ?? null);
    $team = strval_checked($account['team'] ?? null, 'Vereinsname', 120);
    $password = valid_password($account['password'] ?? null);
    demand($password === ($account['password_repeat'] ?? ''), 400, 'Die Passwörter stimmen nicht überein.');
    $hash = password_make($password);
    $guard = fopen(VW_STORAGE . '/install-guard.php', 'c+'); demand($guard !== false && flock($guard, LOCK_EX), 503, 'Die Einrichtung konnte nicht gesperrt werden. Bitte erneut versuchen.');
    $s = null; $created = []; $mysqlLock = false; $tmp = VW_STORAGE . '/config-' . new_id() . '.php';
    try {
        demand(!installed(), 409, 'Die Einrichtung ist bereits abgeschlossen.');
        $s = check_database($config);
        $lockName = 'vw_install_' . substr(hash('sha256', $config['database'] . $config['prefix']), 0, 40);
        $mysqlLock = (int)$s->one('SELECT GET_LOCK(?,10) AS acquired', [$lockName])['acquired'] === 1;
        demand($mysqlLock, 409, 'Eine andere Einrichtung läuft bereits. Bitte erneut versuchen.');
        // Recheck under the database lock; DDL commits implicitly in MySQL.
        check_database($config);
        foreach (schema_statements($s) as $table => $sql) { $s->query($sql); $created[] = $table; }
        $contents = "<?php\n// Automatisch im Installationsassistenten angelegt.\nreturn " . var_export($config + ['installed_at' => time()], true) . ";\n";
        demand(file_put_contents($tmp, $contents, LOCK_EX) !== false, 500, 'Konfiguration konnte nicht gespeichert werden.'); chmod($tmp, 0600);
        $s->db->beginTransaction();
        try {
            $s->query('INSERT INTO ' . $s->t('settings') . ' (id,team_name,installed) VALUES(1,?,1)', [$team]);
            $s->query('INSERT INTO ' . $s->t('users') . ' (id,name,email,password_hash,role,created_at) VALUES(?,?,?,?,?,?)', [new_id(), $name, $email, $hash, 'admin', time()]);
            $s->db->commit();
        } catch (Throwable $e) { if ($s->db->inTransaction()) $s->db->rollBack(); throw $e; }
        // Publishing config closes the installer; the second marker also survives accidental config removal.
        demand(rename($tmp, VW_CONFIG), 500, 'Konfiguration konnte nicht aktiviert werden. Bitte den Ordner storage/ prüfen.');
        file_put_contents(VW_LOCK, "<?php http_response_code(404); exit;\n", LOCK_EX); @chmod(VW_LOCK, 0600);
    } catch (Throwable $e) {
        if (!is_file(VW_CONFIG) && $s) {
            // Only tables created by this invocation are removed; existing data is never touched.
            foreach (array_reverse($created) as $table) { try { $s->query('DROP TABLE ' . $s->t($table)); } catch (Throwable) {} }
        }
        if (is_file($tmp)) unlink($tmp);
        throw $e;
    } finally {
        if ($mysqlLock && $s) $s->query('SELECT RELEASE_LOCK(?)', [$lockName]);
        flock($guard, LOCK_UN); fclose($guard);
    }
}
