<?php
declare(strict_types=1);
if (PHP_VERSION_ID < 80300) { http_response_code(503); exit('vereinswerk benötigt PHP 8.3 oder neuer. Bitte die PHP-Version beim Hoster umstellen.'); }
define('VW_APP', true);
require __DIR__ . '/app/bootstrap.php';
require __DIR__ . '/app/Store.php';
require __DIR__ . '/app/installer.php';
headers_common();
if (installed()) { http_response_code(409); $locked = true; }
else { $locked = false; }
$checks = install_checks(); $ready = !in_array(false, array_column($checks, 1), true);
if (extension_loaded('session')) {
    ini_set('session.use_strict_mode', '1'); ini_set('session.use_only_cookies', '1');
    session_name('vw_installer'); session_set_cookie_params(['lifetime'=>0,'path'=>app_base(),'secure'=>secure_request(),'httponly'=>true,'samesite'=>'Strict']);
    session_start();
    $_SESSION['csrf'] ??= random_token();
    if (isset($_SESSION['db_at']) && $_SESSION['db_at'] < time()-1800) unset($_SESSION['database'], $_SESSION['db_at']);
}
$step = isset($_SESSION['database']) ? 3 : 1; $error = ''; $success = false;
if (!$locked && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    try {
        demand($ready, 400, 'Bitte zuerst die Voraussetzungen erfüllen.'); origin_check();
        demand(is_string($_POST['csrf'] ?? null) && hash_equals($_SESSION['csrf'], $_POST['csrf']), 403, 'Die Seite ist abgelaufen. Bitte neu laden.');
        $action = $_POST['action'] ?? '';
        if ($action === 'requirements') $step = 2;
        elseif ($action === 'database') {
            $step = 2; $config = db_config($_POST); check_database($config);
            $_SESSION['database'] = $config; $_SESSION['db_at'] = time(); $step = 3;
        } elseif ($action === 'back') { unset($_SESSION['database'], $_SESSION['db_at']); $step = 2; }
        elseif ($action === 'install') {
            $step = 3; demand(isset($_SESSION['database']), 400, 'Bitte die Datenbankverbindung erneut prüfen.');
            perform_install($_SESSION['database'], $_POST); unset($_SESSION['database'], $_SESSION['db_at']);
            $_SESSION = []; session_destroy(); $success = true;
        } else throw new WebError(400, 'Ungültiger Installationsschritt.');
    } catch (WebError $e) { $error = $e->getMessage(); http_response_code($e->status); }
    catch (Throwable $e) { $error = 'Die Einrichtung konnte nicht abgeschlossen werden. Bitte Datenbankrechte und Schreibrechte des Ordners storage/ prüfen. Vorhandene Daten bleiben erhalten.'; error_log('vereinswerk installation failed: ' . get_class($e)); http_response_code(500); }
}
$csrf = $_SESSION['csrf'] ?? '';
?>
<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>vereinswerk einrichten</title><link rel="stylesheet" href="vendor/bootstrap-5.3.8.min.css"><link rel="stylesheet" href="src/styles.css"></head><body data-page="installer"><main class="installer-shell"><section class="card installer-card"><div class="card-body"><a class="wordmark" href="./">vereinswerk<span>Installationsassistent</span></a>
<?php if ($success): ?>
<h1 class="h4 mt-4">Die Einrichtung ist abgeschlossen.</h1><p>Die Datenbank ist eingerichtet. Du kannst dich jetzt mit deinem Administratorkonto anmelden und dein Organisationsteam einladen.</p><a class="btn btn-primary" href="./">Zur Anmeldung</a>
<?php elseif ($locked): ?>
<h1 class="h4 mt-4">vereinswerk ist bereits eingerichtet.</h1><p>Der Installationsassistent ist gesperrt. Vorhandene Konten und Veranstaltungen werden nicht verändert.</p><a class="btn btn-primary" href="./">Zur Anwendung</a>
<?php else: ?>
<ol class="installer-steps" aria-label="Installationsschritte"><?php foreach ([1=>'Voraussetzungen',2=>'Datenbank',3=>'Administratorkonto'] as $n=>$label): ?><li <?= $step===$n?'aria-current="step"':'' ?>><?= h($label) ?></li><?php endforeach ?></ol>
<?php if ($error): ?><div class="alert alert-danger" role="alert"><?= h($error) ?></div><?php endif ?>
<?php if ($step === 1): ?>
<h1 class="h4">Willkommen bei vereinswerk.</h1><p>Der Assistent richtet den gemeinsamen Planungsbereich für euren Musikverein ein.</p><table class="table"><tbody><?php foreach ($checks as [$label,$ok,$detail]): ?><tr><th><?= h($label) ?></th><td><strong class="<?= $ok?'text-success':'text-danger' ?>"><?= $ok?'Erfüllt':'Bitte prüfen' ?></strong><small class="d-block text-secondary"><?= h($detail) ?></small></td></tr><?php endforeach ?></tbody></table><form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="requirements"><button class="btn btn-primary" <?= $ready?'':'disabled' ?>>Weiter zur Datenbank</button></form>
<?php elseif ($step === 2): ?>
<h1 class="h4">Datenbank verbinden</h1><p>Diese Zugangsdaten findest du im Kundenbereich deines Webhosters. Die Datenbank muss dort bereits angelegt sein; alle Tabellen erstellt der Assistent.</p><form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="database">
<label class="dialog-field">Datenbank-Server<input class="form-control" name="host" value="<?= h($_POST['host']??'localhost') ?>" required maxlength="253"></label>
<label class="dialog-field">Datenbankname<input class="form-control" name="database" value="<?= h($_POST['database']??'') ?>" required maxlength="64"></label>
<label class="dialog-field">Datenbank-Benutzer<input class="form-control" name="db_user" value="<?= h($_POST['db_user']??'') ?>" required maxlength="128" autocomplete="off"></label>
<label class="dialog-field">Datenbank-Passwort<input class="form-control" name="db_password" type="password" required maxlength="1024" autocomplete="new-password"></label>
<details class="mb-4"><summary>Erweiterte Einstellungen</summary><label class="dialog-field">Port<input class="form-control" name="port" type="number" min="1" max="65535" value="<?= h($_POST['port']??3306) ?>" required></label><label class="dialog-field">Tabellenpräfix<input class="form-control" name="prefix" pattern="[a-z][a-z0-9_]*" value="<?= h($_POST['prefix']??'vw_') ?>" required maxlength="20"></label></details><button class="btn btn-primary">Verbindung prüfen und weiter</button></form>
<?php else: ?>
<h1 class="h4">Verein und Administratorkonto</h1><p class="text-success">Die Datenbankverbindung wurde erfolgreich geprüft.</p><form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="install">
<label class="dialog-field">Name eures Vereins<input class="form-control" name="team" value="<?= h($_POST['team']??'') ?>" required maxlength="120" autocomplete="organization"></label>
<label class="dialog-field">Dein Name<input class="form-control" name="name" value="<?= h($_POST['name']??'') ?>" required maxlength="80" autocomplete="name"></label>
<label class="dialog-field">E-Mail-Adresse<input class="form-control" name="email" type="email" value="<?= h($_POST['email']??'') ?>" required maxlength="190" autocomplete="username"></label>
<label class="dialog-field">Passwort (mindestens 12 Zeichen)<input class="form-control" name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
<label class="dialog-field">Passwort wiederholen<input class="form-control" name="password_repeat" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
<p class="text-secondary">Es werden ausschließlich neue Anwendungstabellen angelegt. Vorhandene Tabellen werden nicht überschrieben.</p><button class="btn btn-primary">Installation abschließen</button></form><form method="post" class="mt-3"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="back"><button class="btn btn-link px-0">Datenbankeinstellungen ändern</button></form>
<?php endif; endif ?>
</div></section></main></body></html>
