import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { createApplication } from '../server.mjs';
import { templates, instantiate } from '../src/data.js';
const secret='correct horse battery music';
async function fixture(t,opts={}) {
  const dir=await mkdtemp(join(tmpdir(),'vereinswerk-test-'));
  const dbPath=join(dir,'team.sqlite');
  let app=createApplication({dbPath,setupToken:'test-setup-code',...opts});
  async function listen(){await new Promise(r=>app.server.listen(0,'127.0.0.1',r));}
  await listen();
  t.after(async()=>{await app.close();await rm(dir,{recursive:true,force:true});});
  function client(){
    let cookie='',csrf='';
    return {get cookie(){return cookie;}, async request(path,body,method,headers={}) {
      const origin=`http://127.0.0.1:${app.server.address().port}`;
      const response=await fetch(origin+path,{method:method||(body===undefined?'GET':'POST'),headers:{Origin:origin,...(body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf}),Cookie:cookie,...headers},body:body===undefined?undefined:JSON.stringify(body)});
      if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
      const result=await response.json();if(result.csrf)csrf=result.csrf;
      return {status:response.status,body:result,cookie:response.headers.get('set-cookie')};
    }};
  }
  const admin=client();
  async function setup(){const r=await admin.request('/api/setup',{token:'test-setup-code',name:'Anna',email:'anna@example.org',password:secret});assert.equal(r.status,201);return admin;}
  async function member(){const invite=await admin.request('/api/invitations',{email:'max@example.org'});assert.equal(invite.status,201);const user=client();const signup=await user.request('/api/register',{token:invite.body.token,name:'Max',password:secret});assert.equal(signup.status,201);return {user,invite:invite.body.token};}
  return {client,admin,setup,member,dbPath,get app(){return app;},async restart(){await app.close();app=createApplication({dbPath,setupToken:'replacement-code',...opts});await listen();}};
}
test('Geschützter Teamzugang: Einrichtung, Cookie, Einmal-Einladung und Rollen',async t=>{
  const f=await fixture(t);const anonymous=f.client();
  assert.equal((await anonymous.request('/api/state')).status,401);
  assert.equal((await anonymous.request('/api/session')).body.setupRequired,true);
  assert.equal((await anonymous.request('/api/setup',{token:'wrong',name:'Anna',email:'anna@example.org',password:secret})).status,403);
  const setup=await f.admin.request('/api/setup',{token:'test-setup-code',name:'Anna',email:'anna@example.org',password:secret});assert.equal(setup.status,201);assert.match(setup.cookie,/HttpOnly/);assert.match(setup.cookie,/SameSite=Lax/);
  assert.equal((await anonymous.request('/api/setup',{})).status,409);
  const {user,invite}=await f.member();
  assert.equal((await user.request('/api/invitations',{email:'other@example.org'})).status,403);
  assert.equal((await anonymous.request('/api/register',{token:invite,name:'Other',password:secret})).status,400);
  assert.equal((await anonymous.request('/api/register',{token:'guessed',name:'Other',password:secret})).status,400);
  const state=(await user.request('/api/state')).body;assert.equal(state.users.length,2);assert.equal(state.events.length,0);assert.ok(state.users.every(u=>!u.password_hash));
  const session=f.app.store.get('SELECT * FROM sessions LIMIT 1');assert.notEqual(session.hash,f.admin.cookie.split('=')[1]);
  assert.notEqual(f.app.store.get('SELECT password_hash FROM users LIMIT 1').password_hash,secret);
  assert.equal((await user.request('/api/examples',{})).status,403);
});
test('Zwei Benutzer teilen Daten; verschiedene Aufgaben bleiben erhalten, veraltete Änderungen werden abgelehnt',async t=>{
  const f=await fixture(t);await f.setup();const {user}=await f.member();
  const created=await f.admin.request('/api/events',{template:'sommer',title:'Sommerfest im Team',date:'2027-07-17'});assert.equal(created.status,201);
  const a=(await f.admin.request('/api/state')).body.events[0];const b=(await user.request('/api/state')).body.events[0];assert.equal(a.id,b.id);assert.ok(a.tasks.every(t=>!t.done));
  const first=a.tasks[0],second=a.tasks[1];
  assert.equal((await f.admin.request(`/api/tasks/${first.id}`,{revision:first.revision,done:true},'PATCH')).status,200);
  assert.equal((await user.request(`/api/tasks/${second.id}`,{revision:second.revision,person:'Max'},'PATCH')).status,200);
  assert.equal((await user.request(`/api/tasks/${first.id}`,{revision:first.revision,done:false},'PATCH')).status,409);
  const latest=(await user.request('/api/state')).body.events[0];assert.equal(latest.tasks.find(t=>t.id===first.id).done,true);assert.equal(latest.tasks.find(t=>t.id===second.id).person,'Max');
  assert.equal((await user.request(`/api/events/${a.id}`,{revision:a.revision,date:'2027-07-24'},'PATCH')).status,200);
  assert.equal((await f.admin.request(`/api/events/${a.id}`,{revision:a.revision,notes:'Alter Stand'},'PATCH')).status,409);
  await f.restart();const reconnected=f.client();assert.equal((await reconnected.request('/api/login',{email:'max@example.org',password:secret})).status,200);
  const persisted=(await reconnected.request('/api/state')).body.events[0];assert.equal(persisted.date,'2027-07-24');assert.equal(persisted.tasks.find(t=>t.id===first.id).done,true);
});
test('CSRF, ungültige Daten und Massenzuweisung werden abgewehrt',async t=>{
  const f=await fixture(t);await f.setup();
  assert.equal((await f.admin.request('/api/events',{template:'sommer',date:'2027-07-17'},undefined,{'X-CSRF-Token':'wrong'})).status,403);
  assert.equal((await f.admin.request('/api/events',{template:'sommer',date:'2027-07-17'},undefined,{Origin:'https://other.example'})).status,403);
  assert.equal((await f.admin.request('/api/events',{template:'sommer',date:'2027-02-30'})).status,400);
  assert.equal((await f.admin.request('/api/events',{template:'sommer',date:'2027-07-17',role:'admin'})).status,400);
  assert.equal((await f.admin.request('/api/events',{template:'unknown',date:'2027-07-17'})).status,400);
  await f.admin.request('/api/events',{template:'sommer',date:'2027-07-17'});
  const e=(await f.admin.request('/api/state')).body.events[0];const task=e.tasks[0];
  assert.equal((await f.admin.request(`/api/tasks/${task.id}`,{revision:task.revision,done:'false'},'PATCH')).status,400);
  assert.equal((await f.admin.request(`/api/tasks/${task.id}`,{revision:task.revision,person:'Unknown'},'PATCH')).status,400);
  assert.equal((await f.admin.request(`/api/events/${e.id}/tasks`,{title:'New',category:'Technik',person:'Anna',offset:-14})).status,201);
  assert.equal((await f.admin.request('/api/tasks/not-found',{revision:1,done:true},'PATCH')).status,404);
});
test('Browserdatenimport ist atomar, adminbeschränkt und überschreibt keine vorhandenen Veranstaltungen',async t=>{
  const f=await fixture(t);await f.setup();const {user}=await f.member();
  const old=instantiate(templates[0]);old.notes='Erfahrungen';
  assert.equal((await user.request('/api/import',{events:[old]})).status,403);
  assert.equal((await f.admin.request('/api/import',{events:[old,{...old,date:'bad'}]})).status,400);
  assert.equal((await f.admin.request('/api/state')).body.events.length,0);
  assert.equal((await f.admin.request('/api/import',{events:[old]})).status,201);
  const imported=(await user.request('/api/state')).body.events[0];assert.notEqual(imported.id,old.id);assert.equal(imported.notes,'Erfahrungen');assert.equal(imported.tasks.filter(t=>t.done).length,3);
  assert.equal((await f.admin.request('/api/import',{events:[old]})).status,409);
  assert.equal((await f.admin.request('/api/examples',{})).status,409);
  assert.equal((await f.admin.request('/api/state')).body.events.length,1);
});
test('Passwortwechsel widerruft andere Sitzungen; Abmeldung und Ablauf sperren API-Zugriff',async t=>{
  let clock=Date.now();const f=await fixture(t,{now:()=>clock});await f.setup();const second=f.client();
  assert.equal((await second.request('/api/login',{email:'anna@example.org',password:secret})).status,200);
  assert.equal((await f.admin.request('/api/password',{currentPassword:secret,newPassword:'another long music password'})).status,200);
  assert.equal((await second.request('/api/state')).status,401);
  assert.equal((await second.request('/api/login',{email:'anna@example.org',password:secret})).status,401);
  assert.equal((await second.request('/api/login',{email:'anna@example.org',password:'another long music password'})).status,200);
  assert.equal((await second.request('/api/logout',{})).status,200);assert.equal((await second.request('/api/state')).status,401);
  clock+=8*86400000;assert.equal((await f.admin.request('/api/state')).status,401);
});
test('Einladungen laufen ab; neue Einladung widerruft den vorigen Link; Login wird begrenzt',async t=>{
  let clock=Date.now();const f=await fixture(t,{now:()=>clock});await f.setup();
  const a=(await f.admin.request('/api/invitations',{email:'new@example.org'})).body;
  const b=(await f.admin.request('/api/invitations',{email:'new@example.org'})).body;const user=f.client();
  assert.equal((await user.request('/api/register',{token:a.token,name:'New',password:secret})).status,400);
  clock+=8*86400000;assert.equal((await user.request('/api/register',{token:b.token,name:'New',password:secret})).status,400);
  for(let i=0;i<15;i++)assert.equal((await user.request('/api/login',{email:'missing@example.org',password:'wrong'})).status,401);
  assert.equal((await user.request('/api/login',{email:'missing@example.org',password:'wrong'})).status,429);
});
test('HTTPS-Konfiguration setzt Secure-Cookie und lehnt andere Ursprünge ab',async t=>{
  const f=await fixture(t,{publicUrl:'https://verein.example',secureCookies:true});
  const r=await f.admin.request('/api/setup',{token:'test-setup-code',name:'Anna',email:'anna@example.org',password:secret},undefined,{Origin:'https://verein.example'});assert.equal(r.status,201);assert.match(r.cookie,/; Secure/);
  assert.equal((await f.admin.request('/api/logout',{})).status,403);
});

test('Online-Sicherung enthält konsistente Teamdaten und der Server liefert keine Datenbankdateien aus',async t=>{
  const f=await fixture(t);await f.setup();await f.admin.request('/api/examples',{});
  const target=f.dbPath+'.backup';
  await promisify(execFile)(process.execPath,['scripts/backup.mjs',target],{env:{...process.env,DATABASE_PATH:f.dbPath}});
  const backup=new DatabaseSync(target,{readOnly:true});
  try {assert.equal(backup.prepare('SELECT count(*) AS n FROM users').get().n,1);assert.equal(backup.prepare('SELECT count(*) AS n FROM events').get().n,2);assert.equal(backup.prepare('SELECT count(*) AS n FROM tasks').get().n,18);}finally{backup.close();}
  const origin=`http://127.0.0.1:${f.app.server.address().port}`;
  for(const path of ['/.data/vereinswerk.sqlite','/.git/config','/server.mjs','/lib/store.mjs'])assert.equal((await fetch(origin+path)).status,404);
  const js=await fetch(origin+'/src/api.js');assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/javascript/);assert.equal(js.headers.get('x-frame-options'),'DENY');
});
test('Parallele Ersteinrichtung erzeugt genau eine Teamverwaltung',async t=>{
  const f=await fixture(t);const clients=[f.client(),f.client()];
  const outcomes=await Promise.all(clients.map((c,i)=>c.request('/api/setup',{token:'test-setup-code',name:'Admin '+i,email:`admin${i}@example.org`,password:secret})));
  assert.deepEqual(outcomes.map(r=>r.status).sort(),[201,409]);assert.equal(f.app.store.get('SELECT count(*) AS n FROM users').n,1);
});
