import { templates, dueDate, progress } from './data.js';
import { api, setCsrf } from './api.js';

const params = new URLSearchParams(location.search);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (date, options = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('de-DE', options).format(new Date(`${date}T12:00:00`));
let state={events:[],users:[],revision:0}, people=[], session=null, setupRequired=false;
let selected=params.get('event')||'';
let inviteToken=new URLSearchParams(location.hash.slice(1)).get('invite')||'';
if(inviteToken)history.replaceState(null,'',location.pathname+location.search);
let authMode=inviteToken?'register':'login';
let busy=false, loading=false, needsRefresh=false;
const noteDrafts=new Map();
let view = ['overview', 'events', 'tasks', 'templates', 'detail', 'team'].includes(params.get('view')) ? params.get('view') : 'overview';
let filter = 'Alle', person = 'Alle', query = '';
let focusReturn;
const root = document.querySelector('#app');
const current = () => state.events.find(e => e.id === selected) || state.events[0];
const classes = {
  primary: 'btn btn-primary', secondary: 'btn btn-outline-secondary',
  input: 'form-control', select: 'form-select',
};
const button = (text, attrs = '', secondary = false) => `<button type="button" class="${classes[secondary ? 'secondary' : 'primary']}" ${attrs}>${text}</button>`;
const doneCount = event => event.tasks.filter(t => t.done).length;


async function loadState() {
  const active=session?.user.id;
  const next=await api('/api/state');if(!session||session.user.id!==active)return;state=next;
  people=[...new Set([...state.users.map(u=>u.name),...state.events.flatMap(e=>e.tasks.map(t=>t.person))])].sort((a,b)=>a.localeCompare(b,'de'));
  if(!state.events.some(e=>e.id===selected))selected=state.events[0]?.id||'';
  if(view==='detail'&&!selected)view='events';
}
async function mutate(path,method,body,onSuccess) {
  if(busy)return false;
  if(needsRefresh){toast('Bitte zuerst den aktuellen Datenstand über Aktualisieren laden.');return false;}
  busy=true;render();
  try {
    const result=await api(path,method,body);
    if(onSuccess)onSuccess(result);
    try {await loadState();}
    catch(error) {
      needsRefresh=true;
      if(view==='detail'&&!state.events.some(e=>e.id===selected))view='events';
      toast('Gespeichert. Die aktualisierte Ansicht konnte noch nicht geladen werden. Bitte Aktualisieren verwenden.');
    }
    return true;
  } catch(error) {
    if(error.status===401){session=null;renderAuth();}
    else if(error.status===409){try{await loadState();}catch{needsRefresh=true;}}
    else if(!error.status)needsRefresh=true;
    toast(error.message);return false;
  } finally {busy=false;if(session)render();}
}

function toast(message) {
  const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

function rememberView() {
  const url = new URL(location.href);
  url.searchParams.delete('ui');
  url.searchParams.set('view', view);
  if(selected)url.searchParams.set('event', selected);else url.searchParams.delete('event');
  history.replaceState(null, '', url);
}

function navigation() {
  const links = [['overview', 'Übersicht'], ['events', 'Veranstaltungen'], ['tasks', 'Alle Aufgaben'], ['templates', 'Vorlagen'], ['team','Team & Konto']];
  return links.map(([id,label]) => {
    const active = view === id || (view === 'detail' && id === 'events');
    const cls = `nav-link ${active ? 'active' : ''}`;
    return `<button type="button" class="${cls}" data-view="${id}" ${active ? 'aria-current="page"' : ''}>${label}</button>`;
  }).join('');
}

function render() {
  if(!session){renderAuth();return;}
  rememberView();
  document.documentElement.dataset.ui = 'bootstrap';
  const content = view === 'overview' ? overview() : view === 'events' ? eventsView() : view === 'tasks' ? tasksView() : view === 'templates' ? templatesView() : view === 'team' ? teamView() : detail(current());
    root.innerHTML = `<div class="admin-layout"><aside class="admin-sidebar"><a class="wordmark" href="./">vereinswerk<span>Organisation & Abläufe</span></a><div class="workspace-label">MUSIKVEREIN</div><nav class="nav nav-pills flex-column" aria-label="Hauptnavigation">${navigation()}</nav><div class="sidebar-event-list"><div class="workspace-label">IN PLANUNG</div>${state.events.map(e => `<button type="button" data-open="${esc(e.id)}">${esc(e.title)}<small>${fmt(e.date, {month:'short',year:'numeric'})}</small></button>`).join('')}</div><div class="admin-person"><span class="initial">${esc(session.user.name[0])}</span><div>${esc(session.user.name)}<small>${session.user.role==='admin'?'Teamverwaltung':'Organisationsteam'}</small></div></div></aside><div class="admin-body"><header class="admin-top"><span>${esc(state.teamName||'Unser Musikverein')} <span class="text-secondary mx-2">/</span> Organisationsteam</span><div class="account-actions"><span id="sync-status" role="status">${busy?'Wird gespeichert …':needsRefresh?'Aktualisierung erforderlich':'Gemeinsamer Datenstand'}</span><button class="btn btn-sm btn-outline-secondary" id="refresh">Aktualisieren</button><button class="btn btn-sm btn-outline-secondary" id="logout">Abmelden</button></div></header><main id="main-content">${content}</main><footer class="app-footer">vereinswerk <span>Organisationsteam · zentral gespeichert</span></footer></div></div>`;
  bind();
  if(busy)root.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
}

function heading(title, description, create = true, label = 'Organisationsteam') {
  return `<div class="page-heading"><div><p class="section-label">${label}</p><h1 class="h3">${title}</h1><p class="text-secondary mb-0">${description}</p></div>${create ? button('Veranstaltung anlegen', 'data-create') : ''}</div>`;
}
function meter(event) {
  return `<div class="progress" role="progressbar" aria-label="Fortschritt ${esc(event.title)}" aria-valuenow="${progress(event)}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar bg-success" style="width:${progress(event)}%"></div></div>`;
}

function overview() {
  const all=state.events.flatMap(e=>e.tasks), open=all.filter(t=>!t.done).length;
  return `${heading('Planungsübersicht', 'Termine, Zuständigkeiten und der aktuelle Stand eurer Veranstaltungen.')}<div class="admin-metrics"><div><span>Veranstaltungen</span><strong>${state.events.length}</strong><small>in Planung</small></div><div><span>Offene Aufgaben</span><strong>${open}</strong><small>im gesamten Team</small></div><div><span>Abgeschlossen</span><strong>${all.length-open}<em> / ${all.length}</em></strong><small>Aufgaben erledigt</small></div><div><span>Organisationsteam</span><strong>${state.users.length}</strong><small>Mitglieder mit Zugang</small></div></div><section class="card admin-section"><div class="card-header"><h2 class="h6 mb-0">Veranstaltungen</h2><span class="badge text-bg-light border">${state.events.length} Einträge</span></div>${state.events.length?eventTable():emptyEvents()}</section><div class="admin-bottom"><section class="card"><div class="card-header"><h2 class="h6 mb-0">Nächste offene Aufgaben</h2><button class="btn btn-sm btn-link" data-view="tasks">Alle Aufgaben</button></div><div class="list-group list-group-flush">${upcoming(5).map(({e,t})=>`<div class="list-group-item upcoming-row"><input class="form-check-input" type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt"><div><strong>${esc(t.title)}</strong><small>${esc(e.title)} · ${esc(t.person)}</small></div><time datetime="${dueDate(e.date,t.offset)}">${fmt(dueDate(e.date,t.offset))}</time></div>`).join('')}</div></section><section class="card template-shortcut"><div class="card-body"><p class="section-label">Wiederkehrende Abläufe</p><h2 class="h5">Nicht jedes Jahr bei null anfangen.</h2><p class="text-secondary">Sommerfest und Jahreskonzert sind als Vorlagen hinterlegt. Termine und Aufgabenfristen werden beim Anlegen berechnet.</p>${button('Vorlagen öffnen','data-view="templates"',true)}</div></section></div>`;
}

function eventTable() {
 return `<div class="table-responsive"><table class="table align-middle mb-0"><thead class="table-light"><tr><th>Veranstaltung</th><th>Termin</th><th>Ort</th><th>Aufgaben</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>${state.events.map(e=>`<tr><td><button class="table-title" data-open="${esc(e.id)}">${esc(e.title)}</button><small class="table-subtitle">${esc(e.type)}</small></td><td class="no-wrap">${fmt(e.date,{day:'2-digit',month:'2-digit',year:'numeric'})}<small class="table-subtitle">${esc(e.time)} Uhr</small></td><td>${esc(e.place)}</td><td class="progress-cell"><div class="progress-caption"><span>${doneCount(e)} von ${e.tasks.length}</span><strong>${progress(e)}%</strong></div>${meter(e)}</td><td>${button('Öffnen',`data-open="${esc(e.id)}"`,true)}</td></tr>`).join('')}</tbody></table></div>`;
}

function upcoming(n=4) {
 return state.events.flatMap(e=>e.tasks.filter(t=>!t.done).map(t=>({e,t}))).sort((a,b)=>dueDate(a.e.date,a.t.offset).localeCompare(dueDate(b.e.date,b.t.offset))).slice(0,n);
}

function eventsView() {
  return `${heading('Veranstaltungen','Alle Termine und Planungsstände an einem Ort.')}<section class="card">${state.events.length?eventTable():emptyEvents()}</section>`;
}

function assignee(t,e) {
 return `<select class="${classes.select}" data-person="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="Verantwortlich für ${esc(t.title)}">${people.map(p=>`<option ${p===t.person?'selected':''}>${p}</option>`).join('')}</select>`;
}

function controls() {
  const tabs = ['Alle','Offen','Erledigt'].map(f => `<button type="button" data-filter="${f}" aria-pressed="${filter===f}" class="btn ${f===filter?'btn-dark':'btn-outline-secondary'}">${f}</button>`).join('');
  return `<div class="task-controls"><div class="btn-group" role="group" aria-label="Aufgabenstatus">${tabs}</div><div class="task-filters"><label class="sr-only" for="person-filter">Verantwortliche filtern</label><select id="person-filter" class="form-select"><option value="Alle">Alle im Team</option>${people.map(p=>`<option ${p===person?'selected':''}>${p}</option>`).join('')}</select><input class="form-control" id="search" type="search" placeholder="Aufgaben suchen" aria-label="Aufgaben suchen" value="${esc(query)}"></div></div>`;
}

function visible(t) { return (filter==='Alle'||(filter==='Offen'?!t.done:t.done))&&(person==='Alle'||t.person===person)&&t.title.toLocaleLowerCase('de').includes(query.toLocaleLowerCase('de')); }

function taskList(event) {
 const items=(event?[event]:state.events).flatMap(e=>e.tasks.filter(visible).map(t=>({e,t})));
 if (!items.length) return '<p class="empty">Keine Aufgaben für diese Auswahl.</p>';
 return `<div class="table-responsive"><table class="table align-middle mb-0"><thead class="table-light"><tr><th><span class="sr-only">Erledigt</span></th><th>Aufgabe</th><th>Verantwortlich</th><th>Frist</th></tr></thead><tbody>${items.map(({e,t})=>`<tr class="${t.done?'task-done':''}"><td class="check-cell"><input class="form-check-input" type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt" ${t.done?'checked':''}></td><td><span class="task-title">${esc(t.title)}</span><small class="table-subtitle">${event?'':esc(e.title)+' · '}${esc(t.category)}</small></td><td>${assignee(t,e)}</td><td class="no-wrap"><time datetime="${dueDate(e.date,t.offset)}">${fmt(dueDate(e.date,t.offset),{day:'2-digit',month:'2-digit',year:'numeric'})}</time></td></tr>`).join('')}</tbody></table></div>`;
}

function tasksView() {
  return `${heading('Alle Aufgaben','Über Veranstaltungsgrenzen hinweg suchen, verteilen und abschließen.',false)}<section class="card">${controls()}<div id="task-list">${taskList()}</div></section>`;
}

function detail(event) {
 return `${heading(esc(event.title),esc(event.place)+' · '+esc(event.time)+' Uhr',false,'Veranstaltung / Ablaufplan')}<div class="event-settings"><label for="event-date">Veranstaltungsdatum</label><input class="${classes.input}" id="event-date" type="date" value="${event.date}" min="2000-01-01" max="2099-12-31"><span>Fristen passen sich automatisch an.</span></div><div class="detail-columns"><section class="card"><header class="checklist-header"><h2 class="h5">Checkliste</h2><span>${doneCount(event)} / ${event.tasks.length} erledigt</span></header><div class="checklist-progress">${meter(event)}</div>${controls()}<div id="task-list">${taskList(event)}</div><div class="add-task-area">${button('Aufgabe ergänzen','id="add-task"',true)}</div></section><aside class="notes-aside"><h2 class="h5">Notizen für das nächste Jahr</h2><p>Erfahrungen, Mengen und Dinge, die ihr beim nächsten Mal anders machen möchtet.</p><label class="sr-only" for="notes">Notizen für das nächste Jahr</label><textarea class="form-control" id="notes" rows="8" placeholder="Was sollten wir uns merken?">${esc(noteDrafts.get(event.id)??event.notes)}</textarea><small>Gemeinsame Notizen des Organisationsteams.</small><button class="btn btn-primary mt-3" id="save-notes">Notizen speichern</button></aside></div>`;
}

function templatesView() {
 return `${heading('Vorlagen','Wiederkehrende Veranstaltungen mit bewährten Aufgaben und relativen Fristen.',false)}<div class="template-list">${templates.map(t=>`<article class="card template-item"><div class="card-body"><p class="section-label">${t.type} · ${t.tasks.length} Aufgaben</p><h2 class="h4">${t.title}</h2><p>Organisation, Musik, Bewirtung, Technik und Öffentlichkeitsarbeit.</p><details><summary>Aufgaben und Fristen ansehen</summary><ul class="template-tasks">${t.tasks.map(task=>`<li><span>${esc(task[0])}</span><small>${Math.abs(task[3])} Tage vorher</small></li>`).join('')}</ul></details>${button('Veranstaltung aus Vorlage anlegen',`data-template="${t.id}"`)}</div></article>`).join('')}</div>`;
}

function dialog(title, intro, fields, submitLabel, onsubmit) {
 focusReturn=document.activeElement;
 const d=document.createElement('dialog'); d.className='app-dialog'; d.setAttribute('aria-labelledby','dialog-title');
 d.innerHTML=`<div class="dialog-heading"><h2 id="dialog-title">${title}</h2><button class="dialog-close" type="button" aria-label="Schließen">×</button></div><p>${intro}</p><form id="dialog-form">${fields}<div class="dialog-actions">${button('Abbrechen','data-cancel',true)}<button class="${classes.primary}" type="submit">${submitLabel}</button></div></form>`;
 document.body.append(d);
 const close=()=>d.close();d.querySelector('.dialog-close').onclick=close;d.querySelector('[data-cancel]').onclick=close;
 d.addEventListener('close',()=>{d.remove();focusReturn?.focus();});
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();if(busy)return;const submit=d.querySelector('[type=submit]');submit.disabled=true;try{await onsubmit(new FormData(e.target),d);}finally{if(d.isConnected)submit.disabled=false;}};d.showModal();
}

function field(label, control) { return `<label class="dialog-field">${label}${control}</label>`; }

function selectField(name, options, value) { return `<select name="${name}" class="${classes.select}">${options.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('')}</select>`; }

function createDialog(templateId=templates[0].id) {
 dialog('Veranstaltung anlegen','Die Vorlage liefert Aufgaben, Verantwortliche und Fristen.',
 field('Vorlage',selectField('template',templates.map(t=>[t.id,t.title]),templateId))+
 field('Name',`<input class="${classes.input}" name="title" placeholder="Name aus der Vorlage verwenden" maxlength="80">`)+
 field('Veranstaltungsdatum',`<input class="${classes.input}" name="date" type="date" value="2028-07-15" min="2000-01-01" max="2099-12-31" required>`),
 'Veranstaltung anlegen',async(f,d)=>{
   const ok=await mutate('/api/events','POST',{template:f.get('template'),title:String(f.get('title')).trim(),date:f.get('date')},result=>{selected=result.id;view='detail';resetFilters();});
   if(ok){d.close();toast('Veranstaltung im gemeinsamen Datenbestand angelegt.');}
 });
}

function addTask(category='Organisation') {
 dialog('Aufgabe ergänzen','Die Frist wird aus dem Veranstaltungsdatum berechnet.',
 field('Aufgabe',`<input class="${classes.input}" name="title" required maxlength="160" placeholder="Was ist zu tun?">`)+
 field('Bereich',selectField('category',['Organisation','Musik','Bewirtung','Technik','Öffentlichkeitsarbeit'].map(x=>[x,x]),category))+
 field('Verantwortlich',selectField('person',people.map(x=>[x,x]),session.user.name))+
 field('Tage vor der Veranstaltung',`<input class="${classes.input}" name="days" type="number" value="14" min="0" max="730" required>`),
 'Aufgabe hinzufügen',async(f,d)=>{
   const title=String(f.get('title')).trim();if(!title)return;
   const ok=await mutate(`/api/events/${selected}/tasks`,'POST',{title,category:f.get('category'),person:f.get('person'),offset:-Number(f.get('days'))});
   if(ok){d.close();toast('Aufgabe zentral hinzugefügt.');}
 });
}

function bindTaskEvents() {
 root.querySelectorAll('[data-task]').forEach(el=>el.onchange=async()=>{
   const task=state.events.find(e=>e.id===el.dataset.event).tasks.find(t=>t.id===el.dataset.task);
   await mutate(`/api/tasks/${task.id}`,'PATCH',{revision:task.revision,done:el.checked});
 });
 root.querySelectorAll('[data-person]').forEach(el=>el.onchange=async()=>{
   const task=state.events.find(e=>e.id===el.dataset.event).tasks.find(t=>t.id===el.dataset.person);
   await mutate(`/api/tasks/${task.id}`,'PATCH',{revision:task.revision,person:el.value});
 });
}

function resetFilters() { filter='Alle';query='';person='Alle'; }

function bind() {
 const logout=root.querySelector('#logout');if(logout)logout.onclick=async()=>{if(noteDrafts.size&&!confirm('Ungespeicherte Notizen verwerfen und abmelden?'))return;try{await api('/api/logout','POST',{});noteDrafts.clear();session=null;state={events:[],users:[],revision:0};setCsrf('');renderAuth();}catch(e){toast(e.message);}};
 const refresh=root.querySelector('#refresh');if(refresh)refresh.onclick=async()=>{try{await loadState();needsRefresh=false;render();toast('Daten aktualisiert.');}catch(e){if(e.status===401){session=null;renderAuth();}toast(e.message);}};
 root.querySelectorAll('[data-examples]').forEach(el=>el.onclick=()=>mutate('/api/examples','POST',{}));
 root.querySelectorAll('[data-import]').forEach(el=>el.onclick=importBrowserData);
 bindAccount();
 root.querySelectorAll('[data-view]').forEach(el=>el.onclick=e=>{e.preventDefault();view=el.dataset.view;resetFilters();render();});
 root.querySelectorAll('[data-open]').forEach(el=>el.onclick=e=>{e.preventDefault();selected=el.dataset.open;view='detail';resetFilters();render();window.scrollTo(0,0);});
 root.querySelectorAll('[data-create]').forEach(el=>el.onclick=()=>createDialog());
 root.querySelectorAll('[data-template]').forEach(el=>el.onclick=()=>createDialog(el.dataset.template));
 root.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{filter=el.dataset.filter;render();});
 const updateList=()=>{root.querySelector('#task-list').innerHTML=taskList(view==='detail'?current():undefined);bindTaskEvents();};
 const search=root.querySelector('#search');if(search)search.oninput=()=>{query=search.value;updateList();};
 const pf=root.querySelector('#person-filter');if(pf)pf.onchange=()=>{person=pf.value;updateList();};
 bindTaskEvents();
 const date=root.querySelector('#event-date');if(date)date.onchange=async()=>{if(!date.value||!date.validity.valid)return;await mutate(`/api/events/${selected}`,'PATCH',{revision:current().revision,date:date.value});};
 const notes=root.querySelector('#notes');if(notes)notes.oninput=()=>noteDrafts.set(selected,notes.value);
 const saveNotes=root.querySelector('#save-notes');if(saveNotes)saveNotes.onclick=async()=>{const id=selected;const ok=await mutate(`/api/events/${id}`,'PATCH',{revision:current().revision,notes:notes.value},()=>noteDrafts.delete(id));if(ok)toast('Notizen zentral gespeichert.');};
 const add=root.querySelector('#add-task');if(add)add.onclick=()=>addTask();
}

boot();


function emptyEvents() {
  return `<div class="empty-events"><h2 class="h5">Euer gemeinsamer Planungsbereich ist bereit.</h2><p>Noch sind keine Veranstaltungen angelegt. Ihr könnt direkt mit einer Vorlage starten.</p>${button('Vorlage auswählen','data-view="templates"')}${session.user.role==='admin'?`<div class="mt-4"><p>Für den Start:</p>${button('Beispielveranstaltungen laden','data-examples',true)} ${button('Bisherige Browserdaten übernehmen','data-import',true)}</div>`:''}</div>`;
}
function renderAuth() {
  document.querySelectorAll('dialog').forEach(d=>d.close());
  document.documentElement.dataset.ui='bootstrap';
  if(setupRequired){location.replace(new URL('install.php',document.baseURI));return;}
  const mode=authMode;
  root.innerHTML=`<main class="auth-shell"><section class="card auth-card"><div class="card-body"><a class="wordmark" href="./">vereinswerk<span>Organisation & Abläufe</span></a><h1 class="h4 mt-4">${mode==='register'?'Einladung annehmen':'Anmelden'}</h1><p class="text-secondary">${mode==='register'?'Deine Einladung legt fest, welchem Team du beitrittst.':'Mit deinem Zugang auf Veranstaltungen und Aufgaben im Team zugreifen.'}</p><div id="auth-error" class="alert alert-danger d-none" role="alert"></div><form id="auth-form">${mode==='register'?field('Einladungscode',`<input class="form-control" name="token" type="password" value="${esc(inviteToken)}" required autocomplete="off">`):''}${mode!=='login'?field('Dein Name','<input class="form-control" name="name" required maxlength="80" autocomplete="name">'):''}${mode!=='register'?field('E-Mail-Adresse','<input class="form-control" name="email" type="email" required maxlength="254" autocomplete="username">'):''}${field(mode==='login'?'Passwort':'Passwort (mindestens 12 Zeichen)',`<input class="form-control" name="password" type="password" ${mode==='login'?'':'minlength="12"'} maxlength="128" required autocomplete="${mode==='login'?'current-password':'new-password'}">`)}<button class="btn btn-primary w-100" type="submit">${mode==='register'?'Zugang anlegen':'Anmelden'}</button></form>${mode!=='setup'?`<button class="btn btn-link px-0 mt-3" id="auth-switch">${mode==='login'?'Ich habe eine Einladung':'Zur Anmeldung'}</button>`:''}</div></section><p class="auth-footnote">Zugang nur für das Organisationsteam.</p></main>`;
  const change=root.querySelector('#auth-switch');if(change)change.onclick=()=>{authMode=mode==='login'?'register':'login';renderAuth();};
  root.querySelector('#auth-form').onsubmit=async e=>{
    e.preventDefault();const f=new FormData(e.target);const body=Object.fromEntries(f);
    const submit=e.target.querySelector('[type=submit]');submit.disabled=true;
    try {
      session=await api(mode==='register'?'/api/register':'/api/login','POST',body);
      setCsrf(session.csrf);needsRefresh=false;setupRequired=false;inviteToken='';authMode='login';await loadState();render();
    } catch(error) { const el=root.querySelector('#auth-error');if(el){el.textContent=error.message;el.classList.remove('d-none');}else toast(error.message); }
    finally {submit.disabled=false;}
  };
}
function teamView() {
  return `${heading('Team & Konto','Zugänge zum gemeinsamen Planungsbereich.',false)}<section class="card mb-4"><div class="card-header"><h2 class="h6 mb-0">Organisationsteam</h2></div><div class="table-responsive"><table class="table mb-0"><thead class="table-light"><tr><th>Name</th><th>E-Mail-Adresse</th><th>Rolle</th></tr></thead><tbody>${state.users.map(u=>`<tr><td>${esc(u.name)}${u.id===session.user.id?' (du)':''}</td><td>${esc(u.email)}</td><td>${u.role==='admin'?'Teamverwaltung':'Mitglied'}</td></tr>`).join('')}</tbody></table></div></section>${session.user.role==='admin'?`<section class="card mb-4"><div class="card-body"><h2 class="h5">Mitglied einladen</h2><p class="text-secondary">Der Link ist 7 Tage gültig und kann einmal verwendet werden. Bitte persönlich weitergeben.</p><form id="invite-form" class="invite-form"><label for="invite-email" class="sr-only">E-Mail-Adresse</label><input id="invite-email" class="form-control" name="email" type="email" required placeholder="E-Mail-Adresse"><button class="btn btn-primary">Einladungslink erstellen</button></form><div id="invite-result" class="mt-3" role="status"></div></div></section>`:''}${session.user.role==='admin'?`<section class="card mb-4"><div class="card-body"><h2 class="h5">Veranstaltungsdaten sichern</h2><p class="text-secondary">Veranstaltungen und Aufgaben als Datei herunterladen. Eine Sicherung lässt sich in einen leeren Planungsbereich importieren.</p><button class="btn btn-outline-secondary" id="download-backup">Sicherung herunterladen</button><label class="d-block mt-3" for="import-file">Sicherung importieren (nur in einen leeren Datenbestand)</label><input id="import-file" class="form-control mt-2" type="file" accept="application/json,.json"></div></section>`:''}<section class="card"><div class="card-body"><h2 class="h5">Eigenes Passwort ändern</h2><form id="password-form" class="password-form">${field('Bisheriges Passwort','<input class="form-control" name="currentPassword" type="password" required maxlength="128" autocomplete="current-password">')}${field('Neues Passwort (mindestens 12 Zeichen)','<input class="form-control" name="newPassword" type="password" required minlength="12" maxlength="128" autocomplete="new-password">')}<button class="btn btn-outline-secondary">Passwort ändern</button></form><small class="text-secondary">Andere bestehende Anmeldungen werden dabei beendet.</small></div></section>`;
}
function bindAccount() {
  const backup=root.querySelector('#download-backup');if(backup)backup.onclick=async()=>{backup.disabled=true;try{const data=await api('/api/backup');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`vereinswerk-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(error){toast(error.message);}finally{backup.disabled=false;}};
  const file=root.querySelector('#import-file');if(file)file.onchange=async()=>{const selectedFile=file.files[0];if(!selectedFile)return;if(selectedFile.size>1024*1024){toast('Die Sicherung darf höchstens 1 MB groß sein.');return;}try{const data=JSON.parse(await selectedFile.text());if(!Array.isArray(data.events))throw new Error('Keine gültige Veranstaltungssicherung.');if(!confirm(`${data.events.length} Veranstaltungen in den leeren Planungsbereich importieren?`))return;await mutate('/api/import','POST',{events:data.events});}catch(error){toast(error.message);}};
  const invitations=root.querySelector('#invite-form');if(invitations)invitations.onsubmit=async e=>{
    e.preventDefault();const submit=e.target.querySelector('button');submit.disabled=true;
    try {const result=await api('/api/invitations','POST',{email:new FormData(e.target).get('email')});const link=new URL('./',document.baseURI);link.hash=new URLSearchParams({invite:result.token}).toString();
      const output=root.querySelector('#invite-result');output.innerHTML='<label for="invite-link">Einladungslink zum Kopieren</label><input id="invite-link" class="form-control" readonly><small>Dieser Link wird hier einmal angezeigt. Eine neue Einladung für dieselbe E-Mail ersetzt die bisherige.</small>';output.querySelector('input').value=link.href;output.querySelector('input').onclick=e=>e.target.select();
    }catch(error){toast(error.message);}finally{submit.disabled=false;}
  };
  const form=root.querySelector('#password-form');if(form)form.onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('button');submit.disabled=true;try{await api('/api/password','POST',Object.fromEntries(new FormData(e.target)));e.target.reset();toast('Passwort geändert. Andere Anmeldungen wurden beendet.');}catch(error){toast(error.message);}finally{submit.disabled=false;}};
}
async function importBrowserData() {
  let old;
  try {old=JSON.parse(localStorage.getItem('vereinscockpit-v1'));}catch{}
  if(!old||!Array.isArray(old.events)||!old.events.length){toast('In diesem Browser wurden keine bisherigen Veranstaltungen gefunden.');return;}
  if(!confirm(`${old.events.length} Veranstaltungen aus diesem Browser in den gemeinsamen Datenbestand übernehmen? Die Browserdaten bleiben als Sicherung erhalten.`))return;
  await mutate('/api/import','POST',{events:old.events});
}
async function boot() {
  root.innerHTML='<main class="auth-shell"><p role="status">Verbindung zum Team-Server wird hergestellt …</p></main>';
  try {const result=await api('/api/session');setupRequired=result.setupRequired;if(result.setupRequired){location.replace(new URL('install.php',document.baseURI));return;}if(result.user){session=result;setCsrf(result.csrf);await loadState();render();}else renderAuth();}
  catch(error){root.innerHTML='<main class="auth-shell"><div class="alert alert-danger" role="alert"></div><button class="btn btn-primary" id="retry">Erneut versuchen</button></main>';root.querySelector('[role=alert]').textContent=error.message;root.querySelector('#retry').onclick=boot;}
}
function editing() {
  return !!document.querySelector('dialog[open]')||noteDrafts.size>0||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName);
}
setInterval(async()=>{
  if(!session||busy||loading||document.hidden||editing())return;
  loading=true;const active=session.user.id;
  try {
    const next=await api('/api/state');
    if(!session||session.user.id!==active||busy||editing())return;
    if(next.revision!==state.revision||needsRefresh){
      state=next;
      people=[...new Set([...state.users.map(u=>u.name),...state.events.flatMap(e=>e.tasks.map(t=>t.person))])].sort((a,b)=>a.localeCompare(b,'de'));
      needsRefresh=false;render();
    }
  } catch(error){if(error.status===401){session=null;renderAuth();}else{const status=root.querySelector('#sync-status');if(status)status.textContent='Verbindung unterbrochen';}}
  finally{loading=false;}
},8000);
window.addEventListener('beforeunload',event=>{if(noteDrafts.size){event.preventDefault();event.returnValue='';}});
