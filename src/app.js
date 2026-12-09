import { templates, people, instantiate, dueDate, progress } from './data.js';

const params = new URLSearchParams(location.search);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (date, options = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('de-DE', options).format(new Date(`${date}T12:00:00`));
let state;
try { state = JSON.parse(localStorage.getItem('vereinscockpit-v1')); } catch {}
if (!state || !Array.isArray(state.events) || !state.events.length) state = { events: templates.map(t => instantiate(t)) };
let selected = state.events.some(e => e.id === params.get('event')) ? params.get('event') : state.events[0].id;
let view = ['overview', 'events', 'tasks', 'templates', 'detail'].includes(params.get('view')) ? params.get('view') : 'overview';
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


function save() {
  try { localStorage.setItem('vereinscockpit-v1', JSON.stringify(state)); }
  catch { toast('Browser-Speicher nicht verfügbar. Änderungen bleiben in dieser Sitzung erhalten.'); }
}

function toast(message) {
  const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}

function rememberView() {
  const url = new URL(location.href);
  url.searchParams.delete('ui');
  url.searchParams.set('view', view);
  url.searchParams.set('event', selected);
  history.replaceState(null, '', url);
}

function navigation() {
  const links = [['overview', 'Übersicht'], ['events', 'Veranstaltungen'], ['tasks', 'Alle Aufgaben'], ['templates', 'Vorlagen']];
  return links.map(([id,label]) => {
    const active = view === id || (view === 'detail' && id === 'events');
    const cls = `nav-link ${active ? 'active' : ''}`;
    return `<button type="button" class="${cls}" data-view="${id}" ${active ? 'aria-current="page"' : ''}>${label}</button>`;
  }).join('');
}

function render() {
  rememberView();
  document.documentElement.dataset.ui = 'bootstrap';
  const content = view === 'overview' ? overview() : view === 'events' ? eventsView() : view === 'tasks' ? tasksView() : view === 'templates' ? templatesView() : detail(current());
    root.innerHTML = `<div class="admin-layout"><aside class="admin-sidebar"><a class="wordmark" href="/">vereinswerk<span>Organisation & Abläufe</span></a><div class="workspace-label">MUSIKVEREIN</div><nav class="nav nav-pills flex-column" aria-label="Hauptnavigation">${navigation()}</nav><div class="sidebar-event-list"><div class="workspace-label">IN PLANUNG</div>${state.events.map(e => `<button type="button" data-open="${esc(e.id)}">${esc(e.title)}<small>${fmt(e.date, {month:'short',year:'numeric'})}</small></button>`).join('')}</div><div class="admin-person"><span class="initial">A</span><div>Anna<small>Organisationsteam</small></div></div></aside><div class="admin-body"><header class="admin-top"><span>Unser Musikverein <span class="text-secondary mx-2">/</span> Organisationsteam</span><span class="badge text-bg-light border">Beispieldaten</span></header><main id="main-content">${content}</main><footer class="app-footer">vereinswerk <span>Organisationsteam · lokal gespeichert</span></footer></div></div>`;
  bind();
}

function heading(title, description, create = true, label = 'Organisationsteam') {
  return `<div class="page-heading"><div><p class="section-label">${label}</p><h1 class="h3">${title}</h1><p class="text-secondary mb-0">${description}</p></div>${create ? button('Veranstaltung anlegen', 'data-create') : ''}</div>`;
}
function meter(event) {
  return `<div class="progress" role="progressbar" aria-label="Fortschritt ${esc(event.title)}" aria-valuenow="${progress(event)}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar bg-success" style="width:${progress(event)}%"></div></div>`;
}

function overview() {
  const all=state.events.flatMap(e=>e.tasks), open=all.filter(t=>!t.done).length;
  return `${heading('Planungsübersicht', 'Termine, Zuständigkeiten und der aktuelle Stand eurer Veranstaltungen.')}<div class="admin-metrics"><div><span>Veranstaltungen</span><strong>${state.events.length}</strong><small>in Planung</small></div><div><span>Offene Aufgaben</span><strong>${open}</strong><small>im gesamten Team</small></div><div><span>Abgeschlossen</span><strong>${all.length-open}<em> / ${all.length}</em></strong><small>Aufgaben erledigt</small></div><div><span>Organisationsteam</span><strong>4</strong><small>Verantwortliche</small></div></div><section class="card admin-section"><div class="card-header"><h2 class="h6 mb-0">Veranstaltungen</h2><span class="badge text-bg-light border">${state.events.length} Einträge</span></div>${eventTable()}</section><div class="admin-bottom"><section class="card"><div class="card-header"><h2 class="h6 mb-0">Nächste offene Aufgaben</h2><button class="btn btn-sm btn-link" data-view="tasks">Alle Aufgaben</button></div><div class="list-group list-group-flush">${upcoming(5).map(({e,t})=>`<div class="list-group-item upcoming-row"><input class="form-check-input" type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt"><div><strong>${esc(t.title)}</strong><small>${esc(e.title)} · ${esc(t.person)}</small></div><time datetime="${dueDate(e.date,t.offset)}">${fmt(dueDate(e.date,t.offset))}</time></div>`).join('')}</div></section><section class="card template-shortcut"><div class="card-body"><p class="section-label">Wiederkehrende Abläufe</p><h2 class="h5">Nicht jedes Jahr bei null anfangen.</h2><p class="text-secondary">Sommerfest und Jahreskonzert sind als Vorlagen hinterlegt. Termine und Aufgabenfristen werden beim Anlegen berechnet.</p>${button('Vorlagen öffnen','data-view="templates"',true)}</div></section></div>`;
}

function eventTable() {
 return `<div class="table-responsive"><table class="table align-middle mb-0"><thead class="table-light"><tr><th>Veranstaltung</th><th>Termin</th><th>Ort</th><th>Aufgaben</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>${state.events.map(e=>`<tr><td><button class="table-title" data-open="${esc(e.id)}">${esc(e.title)}</button><small class="table-subtitle">${esc(e.type)}</small></td><td class="no-wrap">${fmt(e.date,{day:'2-digit',month:'2-digit',year:'numeric'})}<small class="table-subtitle">${esc(e.time)} Uhr</small></td><td>${esc(e.place)}</td><td class="progress-cell"><div class="progress-caption"><span>${doneCount(e)} von ${e.tasks.length}</span><strong>${progress(e)}%</strong></div>${meter(e)}</td><td>${button('Öffnen',`data-open="${esc(e.id)}"`,true)}</td></tr>`).join('')}</tbody></table></div>`;
}

function upcoming(n=4) {
 return state.events.flatMap(e=>e.tasks.filter(t=>!t.done).map(t=>({e,t}))).sort((a,b)=>dueDate(a.e.date,a.t.offset).localeCompare(dueDate(b.e.date,b.t.offset))).slice(0,n);
}

function eventsView() {
  return `${heading('Veranstaltungen','Alle Termine und Planungsstände an einem Ort.')}<section class="card">${eventTable()}</section>`;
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
 return `${heading(esc(event.title),esc(event.place)+' · '+esc(event.time)+' Uhr',false,'Veranstaltung / Ablaufplan')}<div class="event-settings"><label for="event-date">Veranstaltungsdatum</label><input class="${classes.input}" id="event-date" type="date" value="${event.date}" min="2000-01-01" max="2100-12-31"><span>Fristen passen sich automatisch an.</span></div><div class="detail-columns"><section class="card"><header class="checklist-header"><h2 class="h5">Checkliste</h2><span>${doneCount(event)} / ${event.tasks.length} erledigt</span></header><div class="checklist-progress">${meter(event)}</div>${controls()}<div id="task-list">${taskList(event)}</div><div class="add-task-area">${button('Aufgabe ergänzen','id="add-task"',true)}</div></section><aside class="notes-aside"><h2 class="h5">Notizen für das nächste Jahr</h2><p>Erfahrungen, Mengen und Dinge, die ihr beim nächsten Mal anders machen möchtet.</p><label class="sr-only" for="notes">Notizen für das nächste Jahr</label><textarea class="form-control" id="notes" rows="8" placeholder="Was sollten wir uns merken?">${esc(event.notes)}</textarea><small>Automatisch in diesem Browser gespeichert.</small></aside></div>`;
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
 d.querySelector('form').onsubmit=e=>{e.preventDefault();onsubmit(new FormData(e.target),d);};d.showModal();
}

function field(label, control) { return `<label class="dialog-field">${label}${control}</label>`; }

function selectField(name, options, value) { return `<select name="${name}" class="${classes.select}">${options.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('')}</select>`; }

function createDialog(templateId=templates[0].id) {
 dialog('Veranstaltung anlegen','Die Vorlage liefert Aufgaben, Verantwortliche und Fristen.',
 field('Vorlage',selectField('template',templates.map(t=>[t.id,t.title]),templateId))+
 field('Name',`<input class="${classes.input}" name="title" placeholder="Name aus der Vorlage verwenden" maxlength="80">`)+
 field('Veranstaltungsdatum',`<input class="${classes.input}" name="date" type="date" value="2028-07-15" min="2000-01-01" max="2100-12-31" required>`),
 'Veranstaltung anlegen',(f,d)=>{const template=templates.find(t=>t.id===f.get('template'));const event=instantiate(template,String(f.get('date')),crypto.randomUUID(),false);event.title=String(f.get('title')).trim()||template.title;state.events.push(event);selected=event.id;view='detail';filter='Alle';query='';person='Alle';save();d.close();render();toast('Veranstaltung mit offenen Aufgaben angelegt.');});
}

function addTask(category='Organisation') {
 dialog('Aufgabe ergänzen','Die Frist wird aus dem Veranstaltungsdatum berechnet.',
 field('Aufgabe',`<input class="${classes.input}" name="title" required maxlength="160" placeholder="Was ist zu tun?">`)+
 field('Bereich',selectField('category',['Organisation','Musik','Bewirtung','Technik','Öffentlichkeitsarbeit'].map(x=>[x,x]),category))+
 field('Verantwortlich',selectField('person',people.map(x=>[x,x]),'Anna'))+
 field('Tage vor der Veranstaltung',`<input class="${classes.input}" name="days" type="number" value="14" min="0" max="730" required>`),
 'Aufgabe hinzufügen',(f,d)=>{const title=String(f.get('title')).trim();if(!title)return;current().tasks.push({id:crypto.randomUUID(),title,category:f.get('category'),person:f.get('person'),offset:-Number(f.get('days')),done:false});save();d.close();render();toast('Aufgabe hinzugefügt.');});
}

function bindTaskEvents() {
 root.querySelectorAll('[data-task]').forEach(el=>el.onchange=()=>{state.events.find(e=>e.id===el.dataset.event).tasks.find(t=>t.id===el.dataset.task).done=el.checked;save();render();});
 root.querySelectorAll('[data-person]').forEach(el=>el.onchange=()=>{state.events.find(e=>e.id===el.dataset.event).tasks.find(t=>t.id===el.dataset.person).person=el.value;save();toast('Zuständigkeit gespeichert.');});
}

function resetFilters() { filter='Alle';query='';person='Alle'; }

function bind() {
 root.querySelectorAll('[data-view]').forEach(el=>el.onclick=e=>{e.preventDefault();view=el.dataset.view;resetFilters();render();});
 root.querySelectorAll('[data-open]').forEach(el=>el.onclick=e=>{e.preventDefault();selected=el.dataset.open;view='detail';resetFilters();render();window.scrollTo(0,0);});
 root.querySelectorAll('[data-create]').forEach(el=>el.onclick=()=>createDialog());
 root.querySelectorAll('[data-template]').forEach(el=>el.onclick=()=>createDialog(el.dataset.template));
 root.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{filter=el.dataset.filter;render();});
 const updateList=()=>{root.querySelector('#task-list').innerHTML=taskList(view==='detail'?current():undefined);bindTaskEvents();};
 const search=root.querySelector('#search');if(search)search.oninput=()=>{query=search.value;updateList();};
 const pf=root.querySelector('#person-filter');if(pf)pf.onchange=()=>{person=pf.value;updateList();};
 bindTaskEvents();
 const date=root.querySelector('#event-date');if(date)date.onchange=()=>{if(!date.value||!date.validity.valid)return;current().date=date.value;save();render();toast('Termin und Aufgabenfristen aktualisiert.');};
 const notes=root.querySelector('#notes');if(notes)notes.oninput=()=>{current().notes=notes.value;save();};
 const add=root.querySelector('#add-task');if(add)add.onclick=()=>addTask();
}

render();
