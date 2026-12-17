<?php
declare(strict_types=1);
if (!defined('VW_APP')) { http_response_code(404); exit; }
ini_set('display_errors', '0');
const VW_ROOT = __DIR__ . '/..';
const VW_STORAGE = VW_ROOT . '/storage';
const VW_CONFIG = VW_STORAGE . '/config.php';
const VW_LOCK = VW_STORAGE . '/installed.php';
const VW_CATEGORIES = ['Organisation', 'Musik', 'Bewirtung', 'Technik', 'Öffentlichkeitsarbeit'];
class WebError extends RuntimeException {
    public function __construct(public int $status, string $message) { parent::__construct($message); }
}
function demand(bool $ok, int $status, string $message): void { if (!$ok) throw new WebError($status, $message); }
function h(mixed $value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function secure_request(): bool { return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int)($_SERVER['SERVER_PORT'] ?? 0) === 443; }
function app_base(): string { $path = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')); return rtrim($path, '/') . '/'; }
function headers_common(): void {
    header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff'); header('X-Frame-Options: DENY'); header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
}
function origin_check(): void {
    $origin = parse_url($_SERVER['HTTP_ORIGIN'] ?? '');
    $expected = parse_url((secure_request() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? ''));
    demand(is_array($origin) && is_array($expected) && isset($origin['scheme'], $origin['host']) && strtolower($origin['host']) === strtolower($expected['host'] ?? '') && $origin['scheme'] === $expected['scheme'] && ($origin['port'] ?? ($origin['scheme'] === 'https' ? 443 : 80)) === ($expected['port'] ?? (secure_request() ? 443 : 80)), 403, 'Anfrage von einer anderen Website abgelehnt.');
    demand(($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') !== 'cross-site', 403, 'Anfrage von einer anderen Website abgelehnt.');
}
function json_out(array $data, int $status = 200): never { http_response_code($status); header('Content-Type: application/json; charset=utf-8'); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR); exit; }
function input(): array {
    demand(strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) === 'application/json', 415, 'JSON-Eingabe erforderlich.');
    $raw = file_get_contents('php://input', false, null, 0, 1048577); demand($raw !== false && strlen($raw) <= 1048576, 413, 'Die Eingabe ist zu groß.');
    try { $object = json_decode($raw, false, 64, JSON_THROW_ON_ERROR); } catch (JsonException) { throw new WebError(400, 'Ungültiges JSON.'); }
    demand(is_object($object), 400, 'Ungültige Eingabe.'); return get_object_vars($object);
}
function fields(array $b, array $allowed): void { demand(!array_diff(array_keys($b), $allowed), 400, 'Unbekanntes Eingabefeld.'); }
function strval_checked(mixed $value, string $label, int $max = 160, int $min = 1): string {
    demand(is_string($value), 400, $label . ' fehlt.'); $value = trim($value);
    demand(preg_match('//u', $value) === 1, 400, 'Ungültige Zeichen in ' . $label . '.');
    $length = preg_match_all('/./us', $value);
    demand($length >= $min && $length <= $max, 400, "$label: $min bis $max Zeichen erforderlich."); return $value;
}
function valid_email(mixed $value): string { $value = strtolower(strval_checked($value, 'E-Mail-Adresse', 190)); demand(filter_var($value, FILTER_VALIDATE_EMAIL) !== false, 400, 'Bitte eine gültige E-Mail-Adresse eingeben.'); return $value; }
function valid_password(mixed $value): string { demand(is_string($value) && preg_match('//u', $value) === 1 && preg_match_all('/./us', $value) >= 12 && strlen($value) <= 128, 400, 'Das Passwort muss mindestens 12 Zeichen und höchstens 128 Bytes lang sein.'); return $value; }
function password_make(string $password): string { return 'sha384:' . password_hash(base64_encode(hash('sha384', $password, true)), PASSWORD_BCRYPT, ['cost' => 12]); }
function password_matches(string $password, string $stored): bool { return str_starts_with($stored, 'sha384:') && password_verify(base64_encode(hash('sha384', $password, true)), substr($stored, 7)); }
function random_token(): string { return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '='); }
function new_id(): string { return bin2hex(random_bytes(16)); }
function valid_date(mixed $value): string {
    demand(is_string($value) && preg_match('/^20\d\d-\d\d-\d\d$/D', $value) === 1, 400, 'Ungültiges Datum.');
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value); demand($date !== false && $date->format('Y-m-d') === $value, 400, 'Ungültiges Datum.'); return $value;
}
function valid_revision(mixed $value): int { demand(is_int($value) && $value > 0, 400, 'Versionsnummer fehlt.'); return $value; }
function installed(): bool { return is_file(VW_CONFIG) || is_file(VW_LOCK); }
function load_config(): array {
    demand(is_file(VW_CONFIG), 503, 'Die Installation ist gesperrt, aber die Konfiguration fehlt. Bitte die Konfigurationsdatei aus der Sicherung wiederherstellen.');
    $config = require VW_CONFIG; demand(is_array($config), 503, 'Konfiguration nicht lesbar.'); return $config;
}
function connect_database(array $c): PDO {
    demand(extension_loaded('pdo_mysql'), 503, 'Die PHP-Erweiterung PDO MySQL fehlt.');
    return new PDO('mysql:host=' . $c['host'] . ';port=' . $c['port'] . ';dbname=' . $c['database'] . ';charset=utf8mb4', $c['user'], $c['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT => 8]);
}
