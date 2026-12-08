import { templates, people, dueDate, progress } from './data.js';

// Framework7 supplies the iOS buttons, segmented control, lists and form reset.
// This desktop shell and its responsive layout are specific to vereinswerk.
export function createFlowUI(ctx) {
  const { state, current, esc, fmt, button, visible } = ctx;
  const paths = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    events: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18"/>',
    tasks: '<path d="m4 7 2 2 4-4M13 7h7M4 16l2 2 4-4m3 2h7"/>',
    templates: '<rect x="6" y="3" width="15" height="17" rx="2"/><path d="M3 7v13a3 3 0 0 0 3 3m4-15h7m-7 4h7m-7 4h4"/>',
    music: '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    moon: '<path d="M20.5 13A9 9 0 0 1 11 3a9 9 0 1 0 9.5 10Z"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.events}</svg>`;
  const count = e => e.tasks.filter(t => t.done).length;
  const bar = e => `<div class="flow-bar" role="progressbar" aria-label="Fortschritt ${esc(e.title)}" aria-valuenow="${progress(e)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progress(e)}%"></span></div>`;
  const team = () => `<div class="flow-avatars">${people.map((p,i)=>`<span class="flow-avatar avatar-${i}" title="${p}">${p[0]}</span>`).join('')}</div>`;
  function heading(title, description, create = true) {
    return `<div class="flow-heading"><div><h1>${title}</h1><p>${description}</p></div>${create ? button(`${icon('plus')} Veranstaltung`, 'data-create') : ''}</div>`;
  }
  function shell(content) {
    const active = ctx.view === 'detail' ? 'events' : ctx.view;
    return `<div class="flow-shell"><header class="flow-top"><a class="flow-logo" href="?ui=flow"><span>${icon('music')}</span><strong>vereinswerk</strong></a><div class="flow-site"><span class="flow-site-symbol">MV</span><div>Unser Musikverein<small>Organisationsteam</small></div></div><div class="flow-top-right"><span class="flow-local">Beispieldaten · lokal</span><button class="flow-icon-button" data-appearance aria-label="${state.flowDark?'Helle':'Dunkle'} Darstellung aktivieren" aria-pressed="${!!state.flowDark}">${icon(state.flowDark?'sun':'moon')}</button><span class="flow-avatar">A</span></div></header><nav class="flow-rail" aria-label="Hauptnavigation">${[['overview','Übersicht'],['events','Veranstaltungen'],['tasks','Aufgaben'],['templates','Vorlagen']].map(([id,label])=>`<button data-view="${id}" aria-label="${label}" ${active===id?'aria-current="page"':''}>${icon(id)}<span>${label}</span></button>`).join('')}<span class="flow-rail-caption">MV</span></nav><div class="flow-workspace"><div class="flow-breadcrumb">Musikverein <span>/</span> ${{overview:'Übersicht',events:'Veranstaltungen',tasks:'Aufgaben',templates:'Vorlagen',detail:esc(current().title)}[ctx.view]}</div><main id="main-content" class="flow-main">${content}</main><footer class="flow-footer">Organisationsteam<span>Flow · Framework7 / iOS</span></footer></div></div>`;
  }
  function eventCard(e) {
    const p = progress(e);
    return `<button class="flow-event" data-open="${esc(e.id)}"><div class="flow-event-top"><span class="flow-event-icon ${e.color}">${icon(e.color==='summer'?'sun':'music')}</span><span class="flow-status">In Planung</span></div><h3>${esc(e.title)}</h3><div class="flow-event-date">${fmt(e.date,{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</div><div class="flow-event-place">${icon('pin')}${esc(e.place)}</div><div class="flow-event-bottom"><div><span class="flow-percent">${p}<small>%</small></span><span class="flow-fraction">${count(e)} von ${e.tasks.length} Aufgaben</span></div><span class="flow-ring" style="--percent:${p}%" aria-hidden="true"><span>${icon('check')}</span></span></div>${bar(e)}</button>`;
  }
  function taskRow(t,e,compact=false) {
    return `<li class="flow-task ${t.done?'task-done':''}"><div class="item-content"><div class="item-inner"><label class="flow-task-label"><span class="checkbox"><input type="checkbox" data-task="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="${esc(t.title)} erledigt" ${t.done?'checked':''}><i class="icon-checkbox" aria-hidden="true"></i></span><span><span class="task-title">${esc(t.title)}</span><small>${compact?esc(e.title):esc(t.category)}</small></span></label><div class="flow-task-right">${compact?`<span class="flow-assignee-avatar" title="${esc(t.person)}">${esc(t.person[0])}</span>`:`<select data-person="${esc(t.id)}" data-event="${esc(e.id)}" aria-label="Verantwortlich für ${esc(t.title)}">${people.map(p=>`<option ${p===t.person?'selected':''}>${p}</option>`).join('')}</select>`}<time datetime="${dueDate(e.date,t.offset)}">${fmt(dueDate(e.date,t.offset))}</time></div></div></div></li>`;
  }
  function tasks(event) {
    const items=(event?[event]:state.events).flatMap(e=>e.tasks.filter(visible).map(t=>({e,t})));
    return items.length?`<div class="list list-strong flow-list"><ul>${items.map(({e,t})=>taskRow(t,e)).join('')}</ul></div>`:'<p class="empty">Keine Aufgaben für diese Auswahl.</p>';
  }
  function overview() {
    const all=state.events.flatMap(e=>e.tasks), done=all.filter(t=>t.done).length;
    const total=all.length, p=total?Math.round(done/total*100):0;
    const upcoming=state.events.flatMap(e=>e.tasks.filter(t=>!t.done).map(t=>({e,t}))).sort((a,b)=>dueDate(a.e.date,a.t.offset).localeCompare(dueDate(b.e.date,b.t.offset))).slice(0,5);
    const next=[...state.events].sort((a,b)=>a.date.localeCompare(b.date))[0];
    return `${heading('Alles im Blick.', 'Eure Veranstaltungen und die nächsten Schritte im Team.')}<div class="flow-layout"><div class="flow-primary"><section class="flow-health"><div class="flow-health-mark">${icon('check')}</div><div><h2>Die Planung läuft.</h2><p>${done} Aufgaben erledigt, ${total-done} noch offen.</p></div><div class="flow-health-total"><strong>${p}%</strong><span>Gesamtfortschritt</span></div></section><div class="flow-section-title"><h2>Veranstaltungen <span>${state.events.length}</span></h2><button class="flow-link" data-view="events">Alle anzeigen</button></div><div class="flow-event-grid">${state.events.slice(0,2).map(eventCard).join('')}</div><section class="flow-panel flow-next"><header class="flow-section-title"><h2>Nächste Schritte</h2><button class="flow-link" data-view="tasks">Alle Aufgaben</button></header><div class="list list-strong flow-list"><ul>${upcoming.map(({e,t})=>taskRow(t,e,true)).join('') || '<li class="empty">Alle Aufgaben sind erledigt.</li>'}</ul></div></section></div><aside class="flow-context"><section class="flow-panel flow-calendar"><div class="flow-context-eyebrow">Nächste Veranstaltung</div><div class="flow-date-tile"><span>${fmt(next.date,{month:'long'})}</span><strong>${fmt(next.date,{day:'2-digit'})}</strong><small>${fmt(next.date,{weekday:'long'})}</small></div><h3>${esc(next.title)}</h3><p>${icon('clock')}${esc(next.time)} Uhr</p><p>${icon('pin')}${esc(next.place)}</p><button class="flow-link" data-open="${esc(next.id)}">Planung öffnen</button></section><section class="flow-team"><div class="flow-section-title"><h2>Organisationsteam</h2><span class="flow-count">4</span></div>${team()}<div class="flow-team-names">Anna, Max, Julia und Thomas</div><p>Gemeinsam für den nächsten Termin.</p></section><section class="flow-template-note"><span>${icon('templates')}</span><h3>Schon einmal geplant?</h3><p>Nutzt eure Vorlagen für den nächsten Durchlauf.</p><button class="flow-link" data-view="templates">Vorlagen ansehen</button></section></aside></div>`;
  }
  function events() { return `${heading('Veranstaltungen','Jeder Termin mit einem eigenen Ablaufplan.')}<div class="flow-all-events">${state.events.map(eventCard).join('')}</div>`; }
  function tasksPage(controls) { return `${heading('Aufgaben','Offene Punkte finden und im Team verteilen.',false)}<section class="flow-panel">${controls}<div id="task-list">${tasks()}</div></section>`; }
  function detail(e,controls) {
    return `${heading(esc(e.title),`${esc(e.place)} · ${esc(e.time)} Uhr`,false)}<div class="flow-detail-layout"><section class="flow-panel"><header class="flow-section-title flow-checklist-title"><h2>Ablaufplan</h2><span>${count(e)} von ${e.tasks.length} erledigt</span></header><div class="flow-detail-progress">${bar(e)}</div>${controls}<div id="task-list">${tasks(e)}</div><div class="add-task-area">${button('Aufgabe ergänzen','id="add-task"',true)}</div></section><aside class="flow-detail-aside"><section class="flow-panel flow-settings"><h2>Veranstaltung</h2><label for="event-date">Datum</label><input id="event-date" type="date" min="2000-01-01" max="2100-12-31" value="${e.date}"><p>Die Aufgabenfristen folgen diesem Termin automatisch.</p></section><section class="flow-panel flow-notes"><h2>Für das nächste Mal</h2><label for="notes" class="sr-only">Notizen für das nächste Jahr</label><textarea id="notes" rows="7" placeholder="Erfahrungen und Ideen festhalten …">${esc(e.notes)}</textarea><small>Wird automatisch lokal gespeichert.</small></section></aside></div>`;
  }
  function templateView() {
    return `${heading('Vorlagen','Bewährte Abläufe für eure jährlichen Veranstaltungen.',false)}<div class="flow-template-grid">${templates.map(t=>`<article class="flow-panel flow-template"><span class="flow-event-icon ${t.color}">${icon(t.color==='summer'?'sun':'music')}</span><h2>${t.title}</h2><p>${t.tasks.length} Aufgaben · 5 Bereiche</p><details><summary>Aufgaben und Fristen</summary><ul>${t.tasks.map(task=>`<li><span>${esc(task[0])}</span><small>${Math.abs(task[3])} Tage vorher</small></li>`).join('')}</ul></details>${button('Vorlage verwenden',`data-template="${t.id}"`)}</article>`).join('')}</div>`;
  }
  return { shell, overview, events, tasks, tasksPage, detail, templates:templateView, heading };
}
