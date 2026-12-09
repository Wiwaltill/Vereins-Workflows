import { createFlowUI } from './flow.js';
import { templates, people, instantiate, dueDate, progress } from './data.js';

const frameworks = {
  flow: { name: 'Flow', version: '9.0.2', concept: 'iOS / Listen', css: '/vendor/framework7-9.0.2.min.css' },
  bootstrap: { name: 'Bootstrap', version: '5.3.8', concept: 'Verwaltung', css: '/vendor/bootstrap-5.3.8.min.css' },
  bulma: { name: 'Bulma', version: '1.0.4', concept: 'Aufgabenboard', css: '/vendor/bulma-1.0.4.min.css' },
  pico: { name: 'Pico CSS', version: '2.1.1', concept: 'Planungsbuch', css: '/vendor/pico-2.1.1.min.css' },
};
const params = new URLSearchParams(location.search);
const framework = Object.hasOwn(frameworks, params.get('ui')) ? params.get('ui') : 'bootstrap';
const is = name => framework === name;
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
  primary: is('bootstrap') ? 'btn btn-primary' : is('bulma') ? 'button is-dark' : is('flow') ? 'button button-fill' : '',
  secondary: is('bootstrap') ? 'btn btn-outline-secondary' : is('bulma') ? 'button is-light' : is('flow') ? 'button button-tonal' : 'secondary outline',
  input: is('bootstrap') ? 'form-control' : is('bulma') ? 'input' : '',
  select: is('bootstrap') ? 'form-select' : '',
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
  const url = new URL(location.href); url.searchParams.set('ui', framework); url.searchParams.set('view', view); url.searchParams.set('event', selected);
  history.replaceState(null, '', url);
}
function switcher() {
  return `<div class="comparison"><div class="comparison-title"><strong>UI-Vergleich</strong><span>Gleiche Daten · vier Varianten</span></div><nav aria-label="UI-Framework auswählen">${Object.entries(frameworks).map(([id,f]) => `<a href="?ui=${id}&view=${view}&event=${encodeURIComponent(selected)}" ${is(id) ? 'aria-current="page"' : ''}><strong>${f.name}</strong><span>${f.concept}</span></a>`).join('')}</nav><span class="prototype-label">Lokaler Prototyp</span></div>`;
}
function navigation() {
  const links = [['overview', is('bulma') ? 'Board' : is('pico') ? 'Planungsbuch' : 'Übersicht'], ['events', 'Veranstaltungen'], ['tasks', 'Alle Aufgaben'], ['templates', 'Vorlagen']];
  return links.map(([id,label]) => {
    const active = view === id || (view === 'detail' && id === 'events');
    const cls = is('bootstrap') ? `nav-link ${active ? 'active' : ''}` : is('bulma') ? `button ${active ? 'is-dark' : 'is-ghost'}` : active ? 'current' : 'secondary';
    return `<button type="button" class="${cls}" data-view="${id}" ${active ? 'aria-current="page"' : ''}>${label}</button>`;
  }).join('');
}
function render() {
  rememberView(); document.documentElement.dataset.ui = framework; document.documentElement.dataset.theme = 'light';
  document.documentElement.classList.toggle('ios', is('flow'));
  document.documentElement.classList.toggle('dark', is('flow') && !!state.flowDark);
  document.querySelector('#framework-css').href = frameworks[framework].css;
  const content = view === 'overview' ? overview() : view === 'events' ? eventsView() : view === 'tasks' ? tasksView() : view === 'templates' ? templatesView() : detail(current());
  if (is('flow')) {
    root.innerHTML = `${switcher()}${flow.shell(content)}`;
  } else if (is('bootstrap')) {
    root.innerHTML = `${switcher()}<div class="admin-layout"><aside class="admin-sidebar"><a class="wordmark" href="?ui=bootstrap">vereinswerk<span>Organisation & Abläufe</span></a><div class="workspace-label">MUSIKVEREIN</div><nav class="nav nav-pills flex-column" aria-label="Hauptnavigation">${navigation()}</nav><div class="sidebar-event-list"><div class="workspace-label">IN PLANUNG</div>${state.events.map(e => `<button type="button" data-open="${esc(e.id)}">${esc(e.title)}<small>${fmt(e.date, {month:'short',year:'numeric'})}</small></button>`).join('')}</div><div class="admin-person"><span class="initial">A</span><div>Anna<small>Organisationsteam</small></div></div></aside><div class="admin-body"><header class="admin-top"><span>Unser Musikverein <span class="text-secondary mx-2">/</span> Organisationsteam</span><span class="badge text-bg-light border">Beispieldaten</span></header><main id="main-content">${content}</main><footer class="app-footer">vereinswerk <span>Bootstrap ${frameworks.bootstrap.version} · Verwaltung</span></footer></div></div>`;
  } else if (is('bulma')) {
    root.innerHTML = `${switcher()}<header class="board-header"><a class="wordmark" href="?ui=bulma">vereinswerk<span>Teamboard</span></a><nav aria-label="Hauptnavigation">${navigation()}</nav><div class="board-team"><span class="initial">A</span><span class="initial">M</span><span class="initial">J</span><span class="initial">T</span></div></header><main id="main-content" class="board-main">${content}</main><footer class="app-footer">Organisationsteam · Beispieldaten<span>Bulma ${frameworks.bulma.version} · Aufgabenboard</span></footer>`;
  } else {
    root.innerHTML = `${switcher()}<div class="notebook"><header class="notebook-header"><div><a class="wordmark" href="?ui=pico">vereinswerk</a><p>Das Planungsbuch unseres Musikvereins.</p></div><span class="notebook-stamp">ORGANISATIONSTEAM<br>SAISON 2027 / 28</span></header><nav class="notebook-nav" aria-label="Hauptnavigation">${navigation()}</nav><main id="main-content">${content}</main><footer class="app-footer">Beispieldaten · lokal gespeichert<span>Pico CSS ${frameworks.pico.version} · Planungsbuch</span></footer></div>`;
  }
  bind();
}
function heading(title, description, create = true, label = 'Organisationsteam') {
  if (is('flow')) return flow.heading(title, description, create);
  if (is('bootstrap')) return `<div class="page-heading"><div><p class="section-label">${label}</p><h1 class="h3">${title}</h1><p class="text-secondary mb-0">${description}</p></div>${create ? button('Veranstaltung anlegen', 'data-create') : ''}</div>`;
  if (is('bulma')) return `<div class="page-heading"><div><p class="section-label">${label}</p><h1 class="title is-3">${title}</h1><p class="subtitle is-6">${description}</p></div>${create ? button('+ Veranstaltung', 'data-create') : ''}</div>`;
  return `<hgroup class="notebook-heading"><p>${label}</p><h1>${title}</h1><p>${description}</p></hgroup>${create ? `<div class="notebook-actions">${button('Veranstaltung anlegen', 'data-create', true)}</div>` : ''}`;
}
function meter(event) {
  if (is('bootstrap')) return `<div class="progress" role="progressbar" aria-label="Fortschritt ${esc(event.title)}" aria-valuenow="${progress(event)}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar bg-success" style="width:${progress(event)}%"></div></div>`;
  return `<progress ${is('bulma') ? 'class="progress is-success is-small"' : ''} value="${progress(event)}" max="100" aria-label="Fortschritt ${esc(event.title)}">${progress(event)}%</progress>`;
}
function overview() { if (is('flow')) return flow.overview(controls()); return is('bootstrap') ? adminOverview() : is('bulma') ? boardOverview() : notebookOverview(); }
function adminOverview() {
  const all=state.events.flatMap(e=>e.tasks), open=all.filter(t=>!t.done).length;
  return `${heading('Planungsübersicht', 'Termine, Zuständigkeiten und der aktuelle Stand eurer Veranstaltungen.')}<div class="admin-metrics"><div><span>Veranstaltungen</span><strong>${state.events.length}</strong><small>in Planung</small></div><div><span>Offene Aufgaben</span><strong>${open}</strong><small>im gesamten Team</small></div><div><span>Abgeschlossen</span><strong>${all.length-open}<em> / ${all.length}</em></strong><small>Aufgaben erledigt</small></div><div><span>Organisationsteam</span><strong>4</strong><small>Verantwortliche</small></div></div><section class="card admin-section"><div class="card-header"><h2 class="h6 mb-0">Veranstaltungen</h2><span class="badge text-bg-light border">${state.events.length} Einträge</span></div>${eventTable()}</section><div class="admin-bottom"><section class="card"><div class="card-header"><h2 class="h6 mb-0">Nächste offene Aufgaben</h2><button class="btn btn-sm btn-link" data-view="tasks">Alle Aufgaben</button></div><div class="list-group list-group-flush">${upcoming(5).map(({e,t})=>`<div class="list-group-item upcoming-row"><input class="form-check-input" type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt"><div><strong>${esc(t.title)}</strong><small>${esc(e.title)} · ${esc(t.person)}</small></div><time datetime="${dueDate(e.date,t.offset)}">${fmt(dueDate(e.date,t.offset))}</time></div>`).join('')}</div></section><section class="card template-shortcut"><div class="card-body"><p class="section-label">Wiederkehrende Abläufe</p><h2 class="h5">Nicht jedes Jahr bei null anfangen.</h2><p class="text-secondary">Sommerfest und Jahreskonzert sind als Vorlagen hinterlegt. Termine und Aufgabenfristen werden beim Anlegen berechnet.</p>${button('Vorlagen öffnen','data-view="templates"',true)}</div></section></div>`;
}
function eventTable() {
 return `<div class="table-responsive"><table class="table align-middle mb-0"><thead class="table-light"><tr><th>Veranstaltung</th><th>Termin</th><th>Ort</th><th>Aufgaben</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>${state.events.map(e=>`<tr><td><button class="table-title" data-open="${esc(e.id)}">${esc(e.title)}</button><small class="table-subtitle">${esc(e.type)}</small></td><td class="no-wrap">${fmt(e.date,{day:'2-digit',month:'2-digit',year:'numeric'})}<small class="table-subtitle">${esc(e.time)} Uhr</small></td><td>${esc(e.place)}</td><td class="progress-cell"><div class="progress-caption"><span>${doneCount(e)} von ${e.tasks.length}</span><strong>${progress(e)}%</strong></div>${meter(e)}</td><td>${button('Öffnen',`data-open="${esc(e.id)}"`,true)}</td></tr>`).join('')}</tbody></table></div>`;
}
function upcoming(n=4) {
 return state.events.flatMap(e=>e.tasks.filter(t=>!t.done).map(t=>({e,t}))).sort((a,b)=>dueDate(a.e.date,a.t.offset).localeCompare(dueDate(b.e.date,b.t.offset))).slice(0,n);
}
function eventPicker() {
 return `<div class="event-picker">${state.events.map(e=>`<button type="button" class="button ${e.id===selected?'is-dark':'is-white'}" data-pick="${esc(e.id)}" aria-pressed="${e.id===selected}">${esc(e.title)} <span class="picker-year">${e.date.slice(0,4)}</span></button>`).join('')}</div>`;
}
function boardOverview() {
 const event=current();
 return `${heading('Was steht als Nächstes an?', 'Verteilt die Arbeit und behaltet gemeinsam den Überblick.')} ${eventPicker()}<section class="board-summary"><div><h2 class="title is-4">${esc(event.title)}</h2><p>${fmt(event.date,{day:'numeric',month:'long',year:'numeric'})} · ${esc(event.place)}</p></div><div class="board-summary-progress"><span>${doneCount(event)} von ${event.tasks.length} erledigt</span>${meter(event)}</div>${button('Termin & Checkliste',`data-open="${esc(event.id)}"`,true)}</section><div class="kanban">${['Organisation','Musik','Bewirtung','Technik','Öffentlichkeitsarbeit'].map((category,index)=>{
 const tasks=event.tasks.filter(t=>t.category===category);return `<section class="kanban-lane lane-${index}"><header><h3>${category}</h3><span class="tag is-white">${tasks.length}</span></header><div class="lane-tasks">${tasks.map(t=>boardTask(t,event)).join('')}</div><button class="lane-add" data-add-category="${category}">+ Aufgabe</button></section>`;
 }).join('')}</div><p class="board-help">Häkchen setzen, um Aufgaben abzuschließen. Zuständigkeiten lassen sich direkt auf den Karten ändern.</p>`;
}
function boardTask(t,e) {
 return `<article class="card board-task ${t.done?'is-done':''}"><div class="card-content"><label class="board-task-title checkbox"><input type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" ${t.done?'checked':''} aria-label="${esc(t.title)} erledigt"><strong>${esc(t.title)}</strong></label><div class="board-task-meta"><span class="tag ${t.done?'is-success is-light':'is-light'}">${t.done?'Erledigt':fmt(dueDate(e.date,t.offset))}</span>${assignee(t,e)}</div></div></article>`;
}
function notebookOverview() {
 return `${heading('Das Vereinsjahr im Blick.', 'Zwei feste Termine. Viele helfende Hände. Hier halten wir fest, was bis wann zu tun ist.',true,'Planungsbuch / Veranstaltungen')}<div class="notebook-columns"><div class="notebook-timeline">${[...state.events].sort((a,b)=>a.date.localeCompare(b.date)).map(e=>`<section class="notebook-event"><div class="date-leaf"><strong>${fmt(e.date,{day:'2-digit'})}</strong><span>${fmt(e.date,{month:'short'})}</span><small>${e.date.slice(0,4)}</small></div><div class="notebook-event-content"><p class="section-label">${esc(e.type)} · ${esc(e.time)} Uhr</p><h2><a href="#" data-open="${esc(e.id)}">${esc(e.title)}</a></h2><p>${esc(e.place)}</p><div class="notebook-progress">${meter(e)}<small>${doneCount(e)} von ${e.tasks.length} Aufgaben erledigt</small></div><details><summary>Die nächsten Schritte</summary><div>${e.tasks.filter(t=>!t.done).slice(0,3).map(t=>`<label class="notebook-check"><input type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt"><span>${esc(t.title)}<small>${esc(t.person)} · bis ${fmt(dueDate(e.date,t.offset))}</small></span></label>`).join('') || '<p>Alle Aufgaben erledigt.</p>'}</div></details><button class="outline secondary notebook-open" data-open="${esc(e.id)}">Gesamten Ablauf öffnen</button></div></section>`).join('')}</div><aside class="notebook-margin"><h2>Am Rand notiert</h2><p>Die Veranstaltungstermine bestimmen die Fristen. Wird ein Termin verschoben, passt sich der Ablauf an.</p><hr><h3>Unser Team</h3>${people.map((p,i)=>`<p><strong>${p}</strong><br><small>${['Organisation','Technik & Aufbau','Musik & Programm','Bewirtung'][i]}</small></p>`).join('')}<hr><a href="#" data-view="templates">Wiederverwendbare Vorlagen</a></aside></div>`;
}
function eventsView() {
 if (is('flow')) return flow.events();
 if (is('bootstrap')) return `${heading('Veranstaltungen','Alle Termine und Planungsstände an einem Ort.')}<section class="card">${eventTable()}</section>`;
 if (is('pico')) return notebookOverview();
 return `${heading('Eure Veranstaltungen','Ein eigenes Board für jeden Termin.')}<div class="columns is-multiline">${state.events.map(e=>`<div class="column is-half"><article class="card event-tile"><header class="event-tile-header"><span class="tag is-light">${esc(e.type)}</span><time>${fmt(e.date,{day:'numeric',month:'long',year:'numeric'})}</time></header><div class="card-content"><h2 class="title is-4">${esc(e.title)}</h2><p class="subtitle is-6">${esc(e.place)} · ${esc(e.time)} Uhr</p><div class="progress-caption"><span>Aufgaben erledigt</span><strong>${doneCount(e)} / ${e.tasks.length}</strong></div>${meter(e)}<div class="buttons">${button('Board öffnen',`data-board="${esc(e.id)}"`)}${button('Checkliste',`data-open="${esc(e.id)}"`,true)}</div></div></article></div>`).join('')}</div>`;
}
function assignee(t,e) {
 const select=`<select class="${classes.select}" data-person="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="Verantwortlich für ${esc(t.title)}">${people.map(p=>`<option ${p===t.person?'selected':''}>${p}</option>`).join('')}</select>`;
 return is('bulma') ? `<div class="select is-small">${select}</div>` : select;
}
function controls() {
 const tabs=['Alle','Offen','Erledigt'].map(f=>`<button type="button" data-filter="${f}" aria-pressed="${filter===f}" class="${is('bootstrap')?`btn ${f===filter?'btn-dark':'btn-outline-secondary'}`:is('bulma')?`button ${f===filter?'is-dark':''}`:f===filter?'':'secondary outline'}">${f}</button>`).join('');
 return `<div class="task-controls"><div class="${is('bootstrap')?'btn-group':is('bulma')?'buttons has-addons':'filter-buttons'}" role="group" aria-label="Aufgabenstatus">${tabs}</div><div class="task-filters"><label class="sr-only" for="person-filter">Verantwortliche filtern</label><div class="${is('bulma')?'select':''}"><select id="person-filter" class="${classes.select}"><option value="Alle">Alle im Team</option>${people.map(p=>`<option ${p===person?'selected':''}>${p}</option>`).join('')}</select></div><input class="${classes.input}" id="search" type="search" placeholder="Aufgaben suchen" aria-label="Aufgaben suchen" value="${esc(query)}"></div></div>`;
}
function visible(t) { return (filter==='Alle'||(filter==='Offen'?!t.done:t.done))&&(person==='Alle'||t.person===person)&&t.title.toLocaleLowerCase('de').includes(query.toLocaleLowerCase('de')); }
function taskList(event) {
 if (is('flow')) return flow.tasks(event);
 const items=(event?[event]:state.events).flatMap(e=>e.tasks.filter(visible).map(t=>({e,t})));
 if (!items.length) return '<p class="empty">Keine Aufgaben für diese Auswahl.</p>';
 if (is('bootstrap')) return `<div class="table-responsive"><table class="table align-middle mb-0"><thead class="table-light"><tr><th><span class="sr-only">Erledigt</span></th><th>Aufgabe</th><th>Verantwortlich</th><th>Frist</th></tr></thead><tbody>${items.map(({e,t})=>`<tr class="${t.done?'task-done':''}"><td class="check-cell"><input class="form-check-input" type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt" ${t.done?'checked':''}></td><td><span class="task-title">${esc(t.title)}</span><small class="table-subtitle">${event?'':esc(e.title)+' · '}${esc(t.category)}</small></td><td>${assignee(t,e)}</td><td class="no-wrap"><time datetime="${dueDate(e.date,t.offset)}">${fmt(dueDate(e.date,t.offset),{day:'2-digit',month:'2-digit',year:'numeric'})}</time></td></tr>`).join('')}</tbody></table></div>`;
 if (is('bulma')) return `<div class="task-card-list">${items.map(({e,t})=>boardTask(t,e)).join('')}</div>`;
 return `<div class="notebook-tasks">${items.map(({e,t})=>`<div class="notebook-task ${t.done?'task-done':''}"><label><input type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt" ${t.done?'checked':''}><span class="task-title">${esc(t.title)}</span></label><div><small>${event?'':esc(e.title)+' · '}${esc(t.category)} · bis ${fmt(dueDate(e.date,t.offset))}</small>${assignee(t,e)}</div></div>`).join('')}</div>`;
}
function tasksView() { if (is('flow')) return flow.tasksPage(controls()); return `${heading('Alle Aufgaben','Über Veranstaltungsgrenzen hinweg suchen, verteilen und abschließen.',false)}<section class="${is('bootstrap')?'card':is('bulma')?'box':''}">${controls()}<div id="task-list">${taskList()}</div></section>`; }
function detail(event) {
 if (is('flow')) return flow.detail(event,controls());
 return `${heading(esc(event.title),esc(event.place)+' · '+esc(event.time)+' Uhr',false,'Veranstaltung / Ablaufplan')}<div class="event-settings"><label for="event-date">Veranstaltungsdatum</label><input class="${classes.input}" id="event-date" type="date" value="${event.date}" min="2000-01-01" max="2100-12-31"><span>Fristen passen sich automatisch an.</span></div><div class="detail-columns"><section class="${is('bootstrap')?'card':is('bulma')?'box':''}"><header class="checklist-header"><h2 class="${is('bootstrap')?'h5':is('bulma')?'title is-5':''}">Checkliste</h2><span>${doneCount(event)} / ${event.tasks.length} erledigt</span></header><div class="checklist-progress">${meter(event)}</div>${controls()}<div id="task-list">${taskList(event)}</div><div class="add-task-area">${button('Aufgabe ergänzen','id="add-task"',true)}</div></section><aside class="notes-aside"><h2 class="${is('bootstrap')?'h5':is('bulma')?'title is-5':''}">Notizen für das nächste Jahr</h2><p>Erfahrungen, Mengen und Dinge, die ihr beim nächsten Mal anders machen möchtet.</p><label class="sr-only" for="notes">Notizen für das nächste Jahr</label><textarea class="${is('bootstrap')?'form-control':is('bulma')?'textarea':''}" id="notes" rows="8" placeholder="Was sollten wir uns merken?">${esc(event.notes)}</textarea><small>Automatisch in diesem Browser gespeichert.</small>${is('bulma')?button('Zum Board',`data-board="${esc(event.id)}"`,true):''}</aside></div>`;
}
function templatesView() {
 if (is('flow')) return flow.templates();
 return `${heading('Vorlagen','Wiederkehrende Veranstaltungen mit bewährten Aufgaben und relativen Fristen.',false)}<div class="template-list">${templates.map(t=>`<article class="${is('bootstrap')?'card':is('bulma')?'box':''} template-item"><div class="${is('bootstrap')?'card-body':''}"><p class="section-label">${t.type} · ${t.tasks.length} Aufgaben</p><h2 class="${is('bootstrap')?'h4':is('bulma')?'title is-4':''}">${t.title}</h2><p>Organisation, Musik, Bewirtung, Technik und Öffentlichkeitsarbeit.</p><details><summary>Aufgaben und Fristen ansehen</summary><ul class="template-tasks">${t.tasks.map(task=>`<li><span>${esc(task[0])}</span><small>${Math.abs(task[3])} Tage vorher</small></li>`).join('')}</ul></details>${button('Veranstaltung aus Vorlage anlegen',`data-template="${t.id}"`)}</div></article>`).join('')}</div>`;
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
 'Veranstaltung anlegen',(f,d)=>{const template=templates.find(t=>t.id===f.get('template'));const event=instantiate(template,String(f.get('date')),crypto.randomUUID(),false);event.title=String(f.get('title')).trim()||template.title;state.events.push(event);selected=event.id;view=is('bulma')?'overview':'detail';filter='Alle';query='';person='Alle';save();d.close();render();toast('Veranstaltung mit offenen Aufgaben angelegt.');});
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
 if(is('flow'))flow.bind();
 const appearance=root.querySelector('[data-appearance]');if(appearance)appearance.onclick=()=>{state.flowDark=!state.flowDark;save();render();};
 root.querySelectorAll('[data-view]').forEach(el=>el.onclick=e=>{e.preventDefault();view=el.dataset.view;resetFilters();render();});
 root.querySelectorAll('[data-open]').forEach(el=>el.onclick=e=>{e.preventDefault();selected=el.dataset.open;view='detail';resetFilters();render();window.scrollTo(0,0);});
 root.querySelectorAll('[data-board],[data-pick]').forEach(el=>el.onclick=()=>{selected=el.dataset.board||el.dataset.pick;view='overview';render();});
 root.querySelectorAll('[data-create]').forEach(el=>el.onclick=()=>createDialog());
 root.querySelectorAll('[data-template]').forEach(el=>el.onclick=()=>createDialog(el.dataset.template));
 root.querySelectorAll('[data-add-category]').forEach(el=>el.onclick=()=>addTask(el.dataset.addCategory));
 root.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{filter=el.dataset.filter;render();});
 const updateList=()=>{root.querySelector('#task-list').innerHTML=taskList(view==='detail'?current():undefined);if(is('flow'))bind();else bindTaskEvents();};
 const search=root.querySelector('#search');if(search)search.oninput=()=>{query=search.value;updateList();};
 const pf=root.querySelector('#person-filter');if(pf)pf.onchange=()=>{person=pf.value;updateList();};
 bindTaskEvents();
 const date=root.querySelector('#event-date');if(date)date.onchange=()=>{if(!date.value||!date.validity.valid)return;current().date=date.value;save();render();toast('Termin und Aufgabenfristen aktualisiert.');};
 const notes=root.querySelector('#notes');if(notes)notes.oninput=()=>{current().notes=notes.value;save();};
 const add=root.querySelector('#add-task');if(add)add.onclick=()=>addTask();
}
const flow = createFlowUI({ state, current, get view() { return view; }, esc, fmt, button, visible, rebind: bind });
render();
