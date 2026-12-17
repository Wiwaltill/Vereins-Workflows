<?php
declare(strict_types=1);
if (!defined('VW_APP')) { http_response_code(404); exit; }
final class Store {
    public function __construct(public PDO $db, public string $prefix) { demand(preg_match('/^[a-z][a-z0-9_]{0,19}$/D', $prefix) === 1, 500, 'Ungültiges Tabellenpräfix.'); }
    public function t(string $name): string { return '`' . $this->prefix . $name . '`'; }
    public function query(string $sql, array $args = []): PDOStatement { $stmt = $this->db->prepare($sql); $stmt->execute($args); return $stmt; }
    public function one(string $sql, array $args = []): array|false { return $this->query($sql, $args)->fetch(); }
    public function all(string $sql, array $args = []): array { return $this->query($sql, $args)->fetchAll(); }
    public function tx(callable $fn): mixed {
        $this->db->beginTransaction();
        try { $this->query('SELECT revision FROM ' . $this->t('settings') . ' WHERE id=1 FOR UPDATE'); $result = $fn(); $this->db->commit(); return $result; }
        catch (Throwable $e) { if ($this->db->inTransaction()) $this->db->rollBack(); throw $e; }
    }
    public function bump(): void { $this->query('UPDATE ' . $this->t('settings') . ' SET revision=revision+1 WHERE id=1'); }
    public function user(string $id): array|false { return $this->one('SELECT id,name,email,role FROM ' . $this->t('users') . ' WHERE id=?', [$id]); }
    public function snapshot(): array {
        $this->db->beginTransaction();
        try {
            $events = $this->all('SELECT * FROM ' . $this->t('events') . ' ORDER BY date,id');
            foreach ($events as &$e) {
                $e['revision'] = (int)$e['revision'];
                $e['tasks'] = $this->all('SELECT id,title,category,person,day_offset AS `offset`,done,revision FROM ' . $this->t('tasks') . ' WHERE event_id=? ORDER BY day_offset,id', [$e['id']]);
                foreach ($e['tasks'] as &$task) { $task['offset'] = (int)$task['offset']; $task['done'] = (bool)$task['done']; $task['revision'] = (int)$task['revision']; } unset($task);
            } unset($e);
            $settings = $this->one('SELECT * FROM ' . $this->t('settings') . ' WHERE id=1');
            $result = ['events' => $events, 'users' => $this->all('SELECT id,name,email,role FROM ' . $this->t('users') . ' ORDER BY name'), 'revision' => (int)$settings['revision'], 'teamName' => $settings['team_name']];
            $this->db->commit(); return $result;
        } catch (Throwable $e) { $this->db->rollBack(); throw $e; }
    }
    public function addEvent(array $event): void {
        $this->query('INSERT INTO ' . $this->t('events') . ' (id,title,date,time,place,type,subtitle,color,notes) VALUES(?,?,?,?,?,?,?,?,?)', [$event['id'], $event['title'], $event['date'], $event['time'], $event['place'], $event['type'], $event['subtitle'], $event['color'], $event['notes']]);
        foreach ($event['tasks'] as $task) $this->query('INSERT INTO ' . $this->t('tasks') . ' (id,event_id,title,category,person,day_offset,done) VALUES(?,?,?,?,?,?,?)', [$task['id'], $event['id'], $task['title'], $task['category'], $task['person'], $task['offset'], (int)$task['done']]);
    }
    public function knownPerson(string $name): bool { return (bool)$this->one('SELECT name FROM ' . $this->t('users') . ' WHERE name=? UNION SELECT person FROM ' . $this->t('tasks') . ' WHERE person=? LIMIT 1', [$name, $name]); }
    public function rate(string $key, int $max = 15): void {
        $key = hash('sha256', $key); $now = time(); $cutoff = $now - 900;
        $this->query('DELETE FROM ' . $this->t('attempts') . ' WHERE started<?', [$cutoff]);
        $this->query('INSERT INTO ' . $this->t('attempts') . ' (id,attempts,started) VALUES(?,1,?) ON DUPLICATE KEY UPDATE attempts=IF(started<?,1,attempts+1),started=IF(started<?,VALUES(started),started)', [$key, $now, $cutoff, $cutoff]);
        demand((int)$this->one('SELECT attempts FROM ' . $this->t('attempts') . ' WHERE id=?', [$key])['attempts'] <= $max, 429, 'Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.');
    }
}
function app_templates(): array { return json_decode(file_get_contents(__DIR__ . '/templates.json'), true, 64, JSON_THROW_ON_ERROR); }
function make_event(array $template, string $date, string $title, bool $demo = false): array {
    $event = $template; $event['id'] = new_id(); $event['date'] = $date; $event['title'] = $title; $event['notes'] = '';
    $event['tasks'] = array_map(fn($t) => ['id' => new_id(), 'title' => $t[0], 'category' => $t[1], 'person' => $t[2], 'offset' => $t[3], 'done' => $demo && $t[4]], $template['tasks']); return $event;
}
function import_event(mixed $raw): array {
    $e = is_object($raw) ? get_object_vars($raw) : $raw; demand(is_array($e), 400, 'Ungültige Veranstaltung.');
    demand(is_string($e['time'] ?? null) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $e['time']) === 1, 400, 'Ungültige Uhrzeit.');
    demand(is_array($e['tasks'] ?? null) && count($e['tasks']) <= 500, 400, 'Maximal 500 Aufgaben pro Veranstaltung.');
    demand(is_string($e['notes'] ?? null) && strlen($e['notes']) <= 80000, 400, 'Ungültige oder zu lange Notizen.');
    return ['id' => new_id(), 'title' => strval_checked($e['title'] ?? null, 'Name', 80), 'date' => valid_date($e['date'] ?? null), 'time' => $e['time'], 'place' => strval_checked($e['place'] ?? null, 'Ort', 200), 'type' => strval_checked($e['type'] ?? null, 'Art', 80), 'subtitle' => strval_checked($e['subtitle'] ?? '', 'Beschreibung', 500, 0), 'color' => in_array($e['color'] ?? '', ['summer', 'concert'], true) ? $e['color'] : 'summer', 'notes' => $e['notes'], 'tasks' => array_map(function ($raw) {
        $t = is_object($raw) ? get_object_vars($raw) : $raw; demand(is_array($t) && in_array($t['category'] ?? '', VW_CATEGORIES, true), 400, 'Unbekannter Aufgabenbereich.');
        demand(is_int($t['offset'] ?? null) && $t['offset'] >= -730 && $t['offset'] <= 0, 400, 'Ungültige Aufgabenfrist.'); demand(is_bool($t['done'] ?? null), 400, 'Ungültiger Aufgabenstatus.');
        return ['id' => new_id(), 'title' => strval_checked($t['title'] ?? null, 'Aufgabe', 160), 'category' => $t['category'], 'person' => strval_checked($t['person'] ?? null, 'Verantwortlich', 80), 'offset' => $t['offset'], 'done' => $t['done']];
    }, $e['tasks'])];
}
