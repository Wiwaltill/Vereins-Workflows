import { templates, people, dueDate, progress } from './data.js';

export function createFlowUI(ctx) {
  const { state, current, esc, fmt, button, visible } = ctx;
  let eventSort = 'date', eventAscending = true;
  let taskSort = 'due', taskAscending = true;
  const paths = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/>',
    tasks: '<path d="m4 7 2 2 4-4M13 7h7M4 16l2 2 4-4m3 2h7"/>',
    templates: '<rect x="6" y="3" width="15" height="17" rx="1"/><path d="M3 7v13a3 3 0 0 0 3 3m4-15h7m-7 4h7m-7 4h4"/>',
    music: '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    moon: '<path d="M20.5 13A9 9 0 0 1 11 3a9 9 0 1 0 9.5 10Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.events}</svg>`;
  const count = e => e.tasks.filter(t => t.done).length;
  const compare = (a,b) => typeof a === 'number' ? a-b : String(a).localeCompare(String(b),'de');
  const fullDate = date => fmt(date,{day:'2-digit',month:'2-digit',year:'numeric'});
  function sortHeading(label, key, kind) {
    const active = (kind==='event' ? eventSort : taskSort) === key;
    const asc = kind==='event' ? eventAscending : taskAscending;
    return `<th scope="col" ${active?`aria-sort="${asc?'ascending':'descending'}"`:''}><button type="button" data-sort="${key}" data-sort-kind="${kind}">${label}<span aria-hidden="true">${active?(asc?'⌃':'⌄'):'⌄'}</span></button></th>`;
  }
  function heading(title, description, create = true) {
    return `<div class="flow-heading"><div><h1>${title}</h1>${description?`<span>${description}</span>`:''}</div>${create ? button(`${icon('plus')} Veranstaltung anlegen`, 'data-create') : ''}</div>`;
  }
  function shell(content) {
    const active = ctx.view === 'detail' ? 'events' : ctx.view;
    return `<div class="flow-shell"><header class="flow-top"><a class="flow-logo" href="?ui=flow" aria-label="vereinswerk Übersicht"><span>${icon('music')}</span><strong>vereinswerk</strong></a><span class="flow-site">Unser Musikverein <span>/</span> Organisationsteam</span><div class="flow-top-right"><span class="flow-local">Lokale Demo</span><button class="flow-icon-button" data-appearance aria-label="${state.flowDark?'Helle':'Dunkle'} Darstellung aktivieren" aria-pressed="${!!state.flowDark}" title="Darstellung wechseln">${icon(state.flowDark?'sun':'moon')}</button><span class="flow-user" title="Anna · Organisationsteam">A</span></div></header><nav class="flow-rail" aria-label="Hauptnavigation">${[['overview','Übersicht'],['events','Veranstaltungen'],['tasks','Aufgaben'],['templates','Vorlagen']].map(([id,label])=>`<button type="button" data-view="${id}" title="${label}" aria-label="${label}" ${active===id?'aria-current="page"':''}>${icon(id)}<span>${label}</span></button>`).join('')}</nav><div class="flow-workspace"><main id="main-content" class="flow-main">${content}</main><footer class="flow-footer"><span>Beispieldaten · Änderungen werden in diesem Browser gespeichert</span><span>Flow</span></footer></div></div>`;
  }
  function eventTable() {
    const sorted=[...state.events].sort((a,b)=>compare(eventSort==='progress'?progress(a):a[eventSort],eventSort==='progress'?progress(b):b[eventSort])*(eventAscending?1:-1));
    return `<div class="flow-table-scroll"><table class="flow-table flow-event-table"><caption class="sr-only">Veranstaltungen und Planungsstand</caption><thead><tr>${sortHeading('Veranstaltung','title','event')}${sortHeading('Termin','date','event')}<th scope="col">Ort</th>${sortHeading('Fortschritt','progress','event')}<th scope="col">Offene Aufgaben</th><th scope="col">Status</th></tr></thead><tbody>${sorted.map(e=>`<tr><th scope="row"><button class="flow-name" data-open="${esc(e.id)}">${esc(e.title)}</button></th><td class="no-wrap">${fullDate(e.date)} <span class="flow-secondary flow-time">${esc(e.time)}</span></td><td>${esc(e.place)}</td><td><span class="flow-progress-value">${count(e)} / ${e.tasks.length}</span><span class="flow-mini-progress" role="progressbar" aria-label="Fortschritt ${esc(e.title)}" aria-valuenow="${progress(e)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progress(e)}%"></span></span></td><td class="flow-numeric">${e.tasks.length-count(e)}</td><td><span class="flow-status ${progress(e)===100?'complete':''}">${progress(e)===100?'Abgeschlossen':'In Planung'}</span></td></tr>`).join('')}</tbody></table></div>`;
  }
  function tasks(event) {
    const items=(event?[event]:state.events).flatMap(e=>e.tasks.filter(visible).map(t=>({e,t})));
    const key = ({e,t}) => taskSort==='due' ? dueDate(e.date,t.offset) : taskSort==='event' ? e.title : taskSort==='status' ? Number(t.done) : t[taskSort];
    items.sort((a,b)=>compare(key(a),key(b))*(taskAscending?1:-1));
    return `<div class="flow-table-scroll"><table class="flow-table flow-task-table"><caption class="sr-only">${event?'Aufgaben für '+esc(event.title):'Aufgaben aller Veranstaltungen'}</caption><thead><tr><th class="flow-check-cell" scope="col"><span class="sr-only">Erledigt</span></th>${sortHeading('Aufgabe','title','task')}${event?'':sortHeading('Veranstaltung','event','task')}${sortHeading('Bereich','category','task')}${sortHeading('Verantwortlich','person','task')}${sortHeading('Frist','due','task')}${sortHeading('Status','status','task')}</tr></thead><tbody>${items.length?items.map(({e,t})=>`<tr class="${t.done?'task-done':''}"><td class="flow-check-cell"><input type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt" ${t.done?'checked':''}></td><th scope="row" class="flow-task-title">${esc(t.title)}</th>${event?'':`<td><button class="flow-name" data-open="${esc(e.id)}">${esc(e.title)}</button></td>`}<td class="flow-category">${esc(t.category)}</td><td><select data-person="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="Verantwortlich für ${esc(t.title)}">${people.map(p=>`<option ${p===t.person?'selected':''}>${p}</option>`).join('')}</select></td><td class="no-wrap"><time datetime="${dueDate(e.date,t.offset)}">${fullDate(dueDate(e.date,t.offset))}</time></td><td><span class="flow-status ${t.done?'complete':''}">${t.done?'Erledigt':'Offen'}</span></td></tr>`).join(''):`<tr><td class="flow-empty" colspan="${event?6:7}">Keine Aufgaben für diese Auswahl.</td></tr>`}</tbody></table></div><div class="flow-table-footer">${items.length} ${items.length===1?'Aufgabe':'Aufgaben'}</div>`;
  }
  function summary() {
    const tasks=state.events.flatMap(e=>e.tasks), done=tasks.filter(t=>t.done).length;
    return `<div class="flow-summary"><span><strong>${state.events.length}</strong> Veranstaltungen</span><span><strong>${tasks.length-done}</strong> Aufgaben offen</span><span><strong>${done}</strong> erledigt</span><span>Team: Anna, Max, Julia, Thomas</span></div>`;
  }
  function overview(controls) {
    return `${heading('Übersicht','Organisationsteam')}${summary()}<section class="flow-section"><header class="flow-section-title"><h2>Veranstaltungen</h2><button class="flow-link" data-view="events">Alle anzeigen</button></header><div id="flow-events">${eventTable()}</div></section><section class="flow-section"><header class="flow-section-title"><h2>Aufgaben</h2></header>${controls}<div id="task-list">${tasks()}</div></section>`;
  }
  function events() {
    return `${heading('Veranstaltungen',`${state.events.length} Einträge`)}<div id="flow-events">${eventTable()}</div>`;
  }
  function tasksPage(controls) {
    return `${heading('Aufgaben','Alle Veranstaltungen',false)}${controls}<div id="task-list">${tasks()}</div>`;
  }
  function detail(e,controls) {
    return `<div class="flow-detail-breadcrumb"><button data-view="events">Veranstaltungen</button><span>/</span><span>${esc(e.title)}</span></div>${heading(esc(e.title),`${count(e)} von ${e.tasks.length} Aufgaben erledigt`,false)}<div class="flow-detail-layout"><section class="flow-detail-tasks">${controls}<div id="task-list">${tasks(e)}</div><div class="flow-add-task">${button('Aufgabe ergänzen','id="add-task"',true)}</div></section><aside class="flow-inspector"><h2>Veranstaltungsdetails</h2><dl><div><dt>Ort</dt><dd>${esc(e.place)}</dd></div><div><dt>Beginn</dt><dd>${esc(e.time)} Uhr</dd></div></dl><label for="event-date">Datum</label><input id="event-date" type="date" min="2000-01-01" max="2100-12-31" value="${e.date}"><p>Fristen werden aus diesem Datum berechnet.</p><div class="flow-inspector-divider"></div><label for="notes">Notizen für das nächste Jahr</label><textarea id="notes" rows="8" placeholder="Erfahrungen festhalten …">${esc(e.notes)}</textarea><small>Automatisch lokal gespeichert</small></aside></div>`;
  }
  function templateView() {
    return `${heading('Vorlagen',`${templates.length} wiederkehrende Abläufe`,false)}<div class="flow-table-scroll"><table class="flow-table"><thead><tr><th>Vorlage</th><th>Aufgaben</th><th>Bereiche</th><th>Vorlauf</th><th><span class="sr-only">Aktion</span></th></tr></thead><tbody>${templates.map(t=>`<tr><th scope="row">${t.title}</th><td>${t.tasks.length}</td><td>Organisation, Musik, Bewirtung, Technik, Öffentlichkeitsarbeit</td><td class="no-wrap">${Math.max(...t.tasks.map(task=>-task[3]))} Tage</td><td>${button('Verwenden',`data-template="${t.id}"`,true)}</td></tr>`).join('')}</tbody></table></div><div class="flow-template-details">${templates.map(t=>`<details><summary>${t.title}: Aufgaben und Fristen</summary><table class="flow-table"><thead><tr><th>Aufgabe</th><th>Bereich</th><th>Frist vor Veranstaltung</th></tr></thead><tbody>${t.tasks.map(task=>`<tr><td>${esc(task[0])}</td><td>${esc(task[1])}</td><td>${Math.abs(task[3])} Tage</td></tr>`).join('')}</tbody></table></details>`).join('')}</div>`;
  }
  function bind() {
    document.querySelectorAll('[data-sort]').forEach(el=>el.onclick=()=>{
      const key=el.dataset.sort;
      if(el.dataset.sortKind==='event') { eventAscending=eventSort===key?!eventAscending:true;eventSort=key;document.querySelector('#flow-events').innerHTML=eventTable(); }
      else { taskAscending=taskSort===key?!taskAscending:true;taskSort=key;document.querySelector('#task-list').innerHTML=tasks(ctx.view==='detail'?current():undefined); }
      ctx.rebind();
    });
  }
  return { shell, overview, events, tasks, tasksPage, detail, templates:templateView, heading, bind };
}
