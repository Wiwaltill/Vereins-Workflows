<?php
declare(strict_types=1);
if (PHP_VERSION_ID < 80300) { http_response_code(503); exit('vereinswerk benötigt PHP 8.3 oder neuer. Bitte die PHP-Version beim Hoster umstellen.'); }
define('VW_APP', true);
require __DIR__ . '/app/bootstrap.php';
headers_common();
if (!installed()) { header('Location: install.php', true, 302); exit; }
?>
<!doctype html>
<html lang="de" data-theme="light"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>vereinswerk · Organisationsteam</title><link rel="stylesheet" href="vendor/bootstrap-5.3.8.min.css"><link rel="stylesheet" href="src/styles.css"></head><body><div id="app"></div><div id="toast" role="status" aria-live="polite"></div><script type="module" src="src/app.js"></script></body></html>
