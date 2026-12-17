import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { openStore, categories, validateImportedEvent } from './lib/store.mjs';
import { token, digest, equal, hashPassword, verifyPassword, ensure, text, password, email, date, revision, fields } from './lib/security.mjs';
import { templates, instantiate } from './src/data.js';
const files = {'/':['index.html','text/html'],'/src/app.js':['src/app.js','text/javascript'],'/src/api.js':['src/api.js','text/javascript'],'/src/data.js':['src/data.js','text/javascript'],'/src/styles.css':['src/styles.css','text/css'],'/vendor/bootstrap-5.3.8.min.css':['vendor/bootstrap-5.3.8.min.css','text/css']};
const DAY=86400000;
export function createApplication(options={}) {
  const store=openStore(options.dbPath||resolve('.data/vereinswerk.sqlite'));
  const {db,get,all,run,transaction,bump,addEvent,snapshot}=store;
  const setupToken=options.setupToken||token();
  const publicUrl=options.publicUrl ? new URL(options.publicUrl).origin : null;
  const secureCookies=options.secureCookies ?? publicUrl?.startsWith('https:') ?? false;
  const now=options.now||Date.now;
  const limits=new Map();let authBusy=0;
  const needsSetup=()=>get('SELECT count(*) AS n FROM users').n===0;
  const userInfo=id=>get('SELECT id,name,email,role FROM users WHERE id=?',id);
  function limit(key,max=15) {
    const time=now();
    if(limits.size>10000)for(const [k,v]of limits)if(v.until<time)limits.delete(k);
    ensure(limits.size<20000||limits.has(key),429,'Zu viele Anfragen. Bitte später erneut versuchen.');
    const entry=limits.get(key);if(!entry||entry.until<time){limits.set(key,{n:1,until:time+15*60000});return;}
    ensure(entry.n++<max,429,'Zu viele Versuche. Bitte in 15 Minuten erneut versuchen.');
  }
  async function passwordWork(fn) { ensure(authBusy<4,503,'Anmeldung ausgelastet. Bitte kurz warten.');authBusy++;try{return await fn();}finally{authBusy--;} }
  function session(req) {
    const value=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('vereinswerk_session='))?.slice('vereinswerk_session='.length);
    if(!value||value.length>100)return null;
    return get('SELECT sessions.*,users.role FROM sessions JOIN users ON users.id=sessions.user_id WHERE hash=? AND expires>?',digest(value),now())||null;
  }
  function setCookie(res,value,maxAge=7*86400) { res.setHeader('Set-Cookie',`vereinswerk_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureCookies?'; Secure':''}`); }
  function signIn(res,id) {
    run('DELETE FROM sessions WHERE expires<=?',now());
    const raw=token(), csrf=token();run('INSERT INTO sessions(hash,user_id,csrf,expires) VALUES(?,?,?,?)',digest(raw),id,csrf,now()+7*DAY);setCookie(res,raw);return {user:userInfo(id),csrf};
  }
  function json(res,status,body) { res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body)); }
  async function body(req) {
    ensure((req.headers['content-type']||'').split(';')[0]==='application/json',415,'JSON-Eingabe erforderlich.');
    let size=0;const chunks=[];
    for await(const chunk of req){size+=chunk.length;ensure(size<=1024*1024,413,'Die Eingabe ist zu groß.');chunks.push(chunk);}
    try{const b=JSON.parse(Buffer.concat(chunks).toString());ensure(b&&typeof b==='object'&&!Array.isArray(b),400,'Ungültige Eingabe.');return b;}catch(e){if(e.status)throw e;ensure(false,400,'Ungültiges JSON.');}
  }
  function origin(req) {
    const actual=req.headers.origin;
    const expected=publicUrl||`http://${req.headers.host}`;
    ensure(!req.headers['sec-fetch-site']||req.headers['sec-fetch-site']!=='cross-site',403,'Anfrage von einer anderen Website abgelehnt.');
    ensure(actual===expected,403,'Ungültiger Ursprung der Anfrage.');
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      const url=new URL(req.url,'http://localhost'), path=url.pathname, method=req.method;
      if(!path.startsWith('/api/')){
        ensure(method==='GET'||method==='HEAD',405,'Methode nicht erlaubt.');const file=files[path];ensure(file,404,'Nicht gefunden.');
        const bytes=await readFile(new URL(file[0],import.meta.url));res.writeHead(200,{'Content-Type':`${file[1]}; charset=utf-8`});res.end(method==='HEAD'?undefined:bytes);return;
      }
      if(method!=='GET')origin(req);
      if(path==='/api/session'&&method==='GET'){
        const s=session(req);json(res,200,s?{user:userInfo(s.user_id),csrf:s.csrf,setupRequired:false}:{user:null,setupRequired:needsSetup()});return;
      }
      if(path==='/api/setup'&&method==='POST'){
        limit(`setup:${req.socket.remoteAddress}`,8);ensure(needsSetup(),409,'Die Einrichtung ist bereits abgeschlossen.');
        const b=await body(req);fields(b,['token','name','email','password']);
        ensure(typeof b.token==='string'&&b.token.length<=200&&equal(digest(b.token),digest(setupToken)),403,'Einrichtungscode ungültig.');
        const name=text(b.name,'Name',80),mail=email(b.email),secret=password(b.password);
        const hash=await passwordWork(()=>hashPassword(secret)),id=randomUUID();
        transaction(()=>{ensure(needsSetup(),409,'Die Einrichtung ist bereits abgeschlossen.');run('INSERT INTO users VALUES(?,?,?,?,?,?)',id,name,mail,hash,'admin',now());bump();});
        json(res,201,signIn(res,id));return;
      }
      if(path==='/api/login'&&method==='POST'){
        limit(`login-ip:${req.socket.remoteAddress}`,40);const b=await body(req);fields(b,['email','password']);const mail=email(b.email);
        limit(`login-email:${mail}`);ensure(typeof b.password==='string'&&b.password.length<=128,400,'Passwort fehlt.');
        const user=get('SELECT * FROM users WHERE email=?',mail);
        const dummy='00112233445566778899aabbccddeeff:'+ '0'.repeat(128);
        const valid=await passwordWork(()=>verifyPassword(b.password,user?.password_hash||dummy));
        ensure(user&&valid,401,'E-Mail-Adresse oder Passwort ist falsch.');json(res,200,signIn(res,user.id));return;
      }
      if(path==='/api/register'&&method==='POST'){
        limit(`register:${req.socket.remoteAddress}`,15);const b=await body(req);fields(b,['token','name','password']);
        ensure(typeof b.token==='string'&&b.token.length<=100,400,'Einladung fehlt.');
        const invitation=get('SELECT * FROM invitations WHERE hash=? AND expires>?',digest(b.token),now());ensure(invitation,400,'Die Einladung ist ungültig oder abgelaufen.');
        const name=text(b.name,'Name',80),secret=password(b.password),hash=await passwordWork(()=>hashPassword(secret)),id=randomUUID();
        transaction(()=>{ensure(get('SELECT hash FROM invitations WHERE hash=? AND expires>?',invitation.hash,now()),400,'Einladung bereits verwendet.');ensure(!get('SELECT id FROM users WHERE email=? OR name=?',invitation.email,name),409,'E-Mail-Adresse oder Name bereits vergeben.');run('INSERT INTO users VALUES(?,?,?,?,?,?)',id,name,invitation.email,hash,'member',now());run('DELETE FROM invitations WHERE hash=?',invitation.hash);bump();});
        json(res,201,signIn(res,id));return;
      }
      const s=session(req);ensure(s,401,'Bitte erneut anmelden.');
      if(method!=='GET')ensure(equal(req.headers['x-csrf-token'],s.csrf),403,'Ungültige Sitzung. Bitte neu laden.');
      const admin=()=>ensure(s.role==='admin',403,'Nur die Teamverwaltung darf diese Aktion ausführen.');
      if(path==='/api/logout'&&method==='POST'){run('DELETE FROM sessions WHERE hash=?',s.hash);setCookie(res,'',0);json(res,200,{ok:true});return;}
      if(path==='/api/password'&&method==='POST'){
        limit(`password:${s.user_id}`,10);const b=await body(req);fields(b,['currentPassword','newPassword']);const secret=password(b.newPassword);ensure(typeof b.currentPassword==='string'&&b.currentPassword.length<=128,400,'Bisheriges Passwort fehlt.');
        const user=get('SELECT * FROM users WHERE id=?',s.user_id);ensure(await passwordWork(()=>verifyPassword(b.currentPassword,user.password_hash)),400,'Bisheriges Passwort ist falsch.');
        const hash=await passwordWork(()=>hashPassword(secret));transaction(()=>{run('UPDATE users SET password_hash=? WHERE id=?',hash,s.user_id);run('DELETE FROM sessions WHERE user_id=? AND hash<>?',s.user_id,s.hash);});json(res,200,{ok:true});return;
      }
      if(path==='/api/state'&&method==='GET'){json(res,200,snapshot());return;}
      if(path==='/api/invitations'&&method==='POST'){
        admin();limit(`invite:${s.user_id}`,40);const b=await body(req);fields(b,['email']);const mail=email(b.email);ensure(!get('SELECT id FROM users WHERE email=?',mail),409,'Diese Person hat bereits einen Zugang.');
        const raw=token(),expires=now()+7*DAY;
        run('INSERT INTO invitations(hash,email,expires,created_by) VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash,expires=excluded.expires,created_by=excluded.created_by',digest(raw),mail,expires,s.user_id);
        json(res,201,{token:raw,email:mail,expires});return;
      }
      if(path==='/api/examples'&&method==='POST'){
        admin();await body(req);transaction(()=>{ensure(get('SELECT count(*) AS n FROM events').n===0,409,'Beispiele können nur in eine leere Datenbank geladen werden.');for(const t of templates)addEvent(instantiate(t,t.date,randomUUID()));bump();});json(res,201,{ok:true});return;
      }
      if(path==='/api/import'&&method==='POST'){
        admin();const b=await body(req);fields(b,['events']);ensure(Array.isArray(b.events)&&b.events.length>0&&b.events.length<=100,400,'Bitte 1 bis 100 Veranstaltungen importieren.');const events=b.events.map(validateImportedEvent);
        transaction(()=>{ensure(get('SELECT count(*) AS n FROM events').n===0,409,'Import nur in eine leere Datenbank möglich.');for(const event of events)addEvent(event);bump();});json(res,201,{ok:true,count:events.length});return;
      }
      if(path==='/api/events'&&method==='POST'){
        const b=await body(req);fields(b,['template','title','date']);const template=templates.find(t=>t.id===b.template);ensure(template,400,'Unbekannte Vorlage.');
        const event=instantiate(template,date(b.date),randomUUID(),false);event.title=text(b.title||template.title,'Name',80);
        const creator=userInfo(s.user_id).name;for(const task of event.tasks)if(!get('SELECT id FROM users WHERE name=?',task.person))task.person=creator;
        transaction(()=>{addEvent(event);bump();});json(res,201,{id:event.id});return;
      }
      let match=path.match(/^\/api\/events\/([^/]+)$/);
      if(match&&method==='PATCH'){
        const b=await body(req);fields(b,['revision','date','notes']);revision(b.revision);ensure(Object.keys(b).length>1,400,'Keine Änderung angegeben.');
        const nextDate=b.date===undefined?undefined:date(b.date);if(b.notes!==undefined)ensure(typeof b.notes==='string'&&b.notes.length<=20000,400,'Notizen dürfen höchstens 20000 Zeichen enthalten.');
        transaction(()=>{const e=get('SELECT * FROM events WHERE id=?',match[1]);ensure(e,404,'Veranstaltung nicht gefunden.');ensure(e.revision===b.revision,409,'Die Veranstaltung wurde inzwischen geändert. Der aktuelle Stand wurde geladen. Bitte deine Eingabe prüfen und erneut speichern.');run('UPDATE events SET date=?,notes=?,revision=revision+1 WHERE id=?',nextDate??e.date,b.notes??e.notes,e.id);bump();});json(res,200,{ok:true});return;
      }
      match=path.match(/^\/api\/events\/([^/]+)\/tasks$/);
      if(match&&method==='POST'){
        const b=await body(req);fields(b,['title','category','person','offset']);const title=text(b.title,'Aufgabe',160),person=text(b.person,'Verantwortlich',80);
        ensure(categories.includes(b.category),400,'Unbekannter Aufgabenbereich.');ensure(Number.isInteger(b.offset)&&b.offset>=-730&&b.offset<=0,400,'Ungültige Aufgabenfrist.');
        transaction(()=>{ensure(get('SELECT id FROM events WHERE id=?',match[1]),404,'Veranstaltung nicht gefunden.');ensure(all('SELECT name FROM users UNION SELECT person AS name FROM tasks').some(u=>u.name===person),400,'Unbekannte zuständige Person.');run('INSERT INTO tasks(id,event_id,title,category,person,offset) VALUES(?,?,?,?,?,?)',randomUUID(),match[1],title,b.category,person,b.offset);bump();});json(res,201,{ok:true});return;
      }
      match=path.match(/^\/api\/tasks\/([^/]+)$/);
      if(match&&method==='PATCH'){
        const b=await body(req);fields(b,['revision','done','person']);revision(b.revision);ensure(Object.keys(b).length>1,400,'Keine Änderung angegeben.');if(b.done!==undefined)ensure(typeof b.done==='boolean',400,'Ungültiger Aufgabenstatus.');if(b.person!==undefined)text(b.person,'Verantwortlich',80);
        transaction(()=>{const task=get('SELECT * FROM tasks WHERE id=?',match[1]);ensure(task,404,'Aufgabe nicht gefunden.');ensure(task.revision===b.revision,409,'Die Aufgabe wurde inzwischen geändert. Der aktuelle Stand wurde geladen. Bitte erneut prüfen.');if(b.person!==undefined)ensure(all('SELECT name FROM users UNION SELECT person AS name FROM tasks').some(u=>u.name===b.person),400,'Unbekannte zuständige Person.');run('UPDATE tasks SET done=?,person=?,revision=revision+1 WHERE id=?',b.done===undefined?task.done:Number(b.done),b.person??task.person,task.id);bump();});json(res,200,{ok:true});return;
      }
      ensure(false,404,'Nicht gefunden.');
    } catch(e) { if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Serverfehler. Bitte später erneut versuchen.'});else res.end();if(!e.status)console.error('Request failed:',e.message); }
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  return {server,store,setupToken,needsSetup,close:()=>new Promise(resolve=>server.close(()=>{db.close();resolve();}))};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const production=process.env.NODE_ENV==='production';
  if(production&&!process.env.PUBLIC_URL?.startsWith('https://'))throw new Error('Im Produktivbetrieb ist PUBLIC_URL mit https:// erforderlich.');
  const app=createApplication({dbPath:process.env.DATABASE_PATH||resolve('.data/vereinswerk.sqlite'),setupToken:process.env.SETUP_TOKEN,publicUrl:process.env.PUBLIC_URL,secureCookies:production||process.env.PUBLIC_URL?.startsWith('https://')});
  app.server.listen(Number(process.env.PORT||5173),process.env.HOST||'127.0.0.1',()=>{
    console.log(`vereinswerk: http://${process.env.HOST||'127.0.0.1'}:${app.server.address().port}`);
    if(app.needsSetup())console.log(`Einrichtungscode für das erste Administratorkonto: ${app.setupToken}`);
  });
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>app.close().then(()=>process.exit(0)));
}
