<?php
declare(strict_types=1);
if (!defined('VW_APP')) { http_response_code(404); exit; }
function schema_statements(Store $s): array {
    $users=$s->t('users'); $events=$s->t('events');
    $end=' ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    return [
        'settings' => 'CREATE TABLE '.$s->t('settings').' (id TINYINT PRIMARY KEY,team_name VARCHAR(120) NOT NULL,revision BIGINT UNSIGNED NOT NULL DEFAULT 1,schema_version INT NOT NULL DEFAULT 1,installed TINYINT NOT NULL DEFAULT 0)'.$end,
        'users' => "CREATE TABLE $users (id CHAR(32) PRIMARY KEY,name VARCHAR(80) NOT NULL UNIQUE,email VARCHAR(190) NOT NULL UNIQUE,password_hash VARCHAR(255) NOT NULL,role VARCHAR(10) NOT NULL,created_at BIGINT NOT NULL)".$end,
        'sessions' => 'CREATE TABLE '.$s->t('sessions')." (token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,user_id CHAR(32) NOT NULL,csrf CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,expires BIGINT NOT NULL,INDEX(user_id),FOREIGN KEY(user_id) REFERENCES $users(id) ON DELETE CASCADE)".$end,
        'invitations' => 'CREATE TABLE '.$s->t('invitations')." (token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,email VARCHAR(190) NOT NULL UNIQUE,expires BIGINT NOT NULL,created_by CHAR(32) NOT NULL,FOREIGN KEY(created_by) REFERENCES $users(id))".$end,
        'events' => "CREATE TABLE $events (id CHAR(32) PRIMARY KEY,title VARCHAR(80) NOT NULL,date DATE NOT NULL,time CHAR(5) NOT NULL,place VARCHAR(200) NOT NULL,type VARCHAR(80) NOT NULL,subtitle VARCHAR(500) NOT NULL,color VARCHAR(20) NOT NULL,notes MEDIUMTEXT NOT NULL,revision BIGINT UNSIGNED NOT NULL DEFAULT 1)".$end,
        'tasks' => 'CREATE TABLE '.$s->t('tasks')." (id CHAR(32) PRIMARY KEY,event_id CHAR(32) NOT NULL,title VARCHAR(160) NOT NULL,category VARCHAR(40) NOT NULL,person VARCHAR(80) NOT NULL,day_offset INT NOT NULL,done TINYINT NOT NULL DEFAULT 0,revision BIGINT UNSIGNED NOT NULL DEFAULT 1,INDEX(event_id),FOREIGN KEY(event_id) REFERENCES $events(id) ON DELETE CASCADE)".$end,
        'attempts' => 'CREATE TABLE '.$s->t('attempts').' (id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,attempts INT NOT NULL,started BIGINT NOT NULL,INDEX(started))'.$end,
    ];
}
