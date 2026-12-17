import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ensure, text, date } from './security.mjs';
export function openStore(path) {
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const db=new DatabaseSync(path);
  if(path!==':memory:')chmodSync(path,0o600);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE UNIQUE,email TEXT NOT NULL COLLATE NOCASE UNIQUE,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','member')),created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,csrf TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS invitations(hash TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE UNIQUE,expires INTEGER NOT NULL,created_by TEXT NOT NULL REFERENCES users(id));
    CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,title TEXT NOT NULL,date TEXT NOT NULL,time TEXT NOT NULL,place TEXT NOT NULL,type TEXT NOT NULL,subtitle TEXT NOT NULL,color TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',revision INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,title TEXT NOT NULL,category TEXT NOT NULL,person TEXT NOT NULL,offset INTEGER NOT NULL,done INTEGER NOT NULL DEFAULT 0,revision INTEGER NOT NULL DEFAULT 1);
    CREATE INDEX IF NOT EXISTS tasks_event ON tasks(event_id);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value INTEGER NOT NULL);
    INSERT OR IGNORE INTO meta VALUES('revision',1);
    PRAGMA user_version=1;`);
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  function transaction(fn) { db.exec('BEGIN IMMEDIATE');try { const result=fn();db.exec('COMMIT');return result; }catch(e){db.exec('ROLLBACK');throw e;} }
  function bump() { run("UPDATE meta SET value=value+1 WHERE key='revision'"); }
  function addEvent(event) {
    run('INSERT INTO events(id,title,date,time,place,type,subtitle,color,notes) VALUES(?,?,?,?,?,?,?,?,?)',event.id,event.title,event.date,event.time,event.place,event.type,event.subtitle,event.color,event.notes||'');
    for(const t of event.tasks)run('INSERT INTO tasks(id,event_id,title,category,person,offset,done) VALUES(?,?,?,?,?,?,?)',t.id,event.id,t.title,t.category,t.person,t.offset,Number(t.done));
  }
  function snapshot() {
    const events=all('SELECT * FROM events ORDER BY date,id').map(e=>({...e,tasks:all('SELECT id,title,category,person,offset,done,revision FROM tasks WHERE event_id=? ORDER BY offset,id',e.id).map(t=>({...t,done:!!t.done}))}));
    return {events,users:all('SELECT id,name,email,role FROM users ORDER BY name'),revision:get("SELECT value FROM meta WHERE key='revision'").value};
  }
  return {db,get,all,run,transaction,bump,addEvent,snapshot};
}
export const categories=['Organisation','Musik','Bewirtung','Technik','Öffentlichkeitsarbeit'];
export function validateImportedEvent(e) {
  ensure(e&&typeof e==='object',400,'Ungültige Veranstaltung.');
  const id=randomUUID();
  ensure(typeof e.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time),400,'Ungültige Uhrzeit.');
  ensure(Array.isArray(e.tasks)&&e.tasks.length<=500,400,'Maximal 500 Aufgaben pro Veranstaltung.');
  ensure(typeof e.notes==='string'&&e.notes.length<=20000,400,'Notizen sind zu lang.');
  return {id,title:text(e.title,'Name',80),date:date(e.date),time:e.time,place:text(e.place,'Ort',200),type:text(e.type,'Art',80),subtitle:text(e.subtitle||'','Beschreibung',500,0),color:['summer','concert'].includes(e.color)?e.color:'summer',notes:e.notes,tasks:e.tasks.map(t=>{
    ensure(t&&categories.includes(t.category),400,'Unbekannter Aufgabenbereich.');
    ensure(Number.isInteger(t.offset)&&t.offset>=-730&&t.offset<=0,400,'Ungültige Aufgabenfrist.');
    ensure(typeof t.done==='boolean',400,'Ungültiger Aufgabenstatus.');
    return {id:randomUUID(),title:text(t.title,'Aufgabe',160),category:t.category,person:text(t.person,'Verantwortlich',80),offset:t.offset,done:t.done};
  })};
}
