export const people = ['Anna', 'Max', 'Julia', 'Thomas'];
export const templates = [
  { id: 'sommer', title: 'Sommerfest', subtitle: 'Blasmusik, gute Gesellschaft & ein langer Sommerabend.', date: '2027-07-17', time: '15:00', place: 'Festwiese am Vereinsheim', type: 'Open Air', color: 'summer', tasks: [
    ['Genehmigung bei der Gemeinde einholen', 'Organisation', 'Anna', -90, true],
    ['Festzelt und Biertischgarnituren reservieren', 'Organisation', 'Max', -70, true],
    ['Programm und Gastkapelle abstimmen', 'Musik', 'Julia', -60, true],
    ['Helferplan für Auf- und Abbau erstellen', 'Organisation', 'Anna', -42, false],
    ['Plakat gestalten und Druck beauftragen', 'Öffentlichkeitsarbeit', 'Julia', -35, false],
    ['Getränke und Kühlwagen bestellen', 'Bewirtung', 'Thomas', -21, false],
    ['Kuchen- und Salatspenden koordinieren', 'Bewirtung', 'Anna', -14, false],
    ['Bühne, Strom und Beschallung prüfen', 'Technik', 'Max', -7, false],
    ['Gemeinsam aufbauen und Soundcheck machen', 'Technik', 'Max', -1, false]
  ]},
  { id: 'konzert', title: 'Jahreskonzert', subtitle: 'Ein Abend voller Musik. Von uns. Für alle.', date: '2027-11-20', time: '19:30', place: 'Stadthalle · Großer Saal', type: 'Konzert', color: 'concert', tasks: [
    ['Stadthalle und Konzerttermin bestätigen', 'Organisation', 'Anna', -150, true],
    ['Konzertprogramm mit Dirigent abstimmen', 'Musik', 'Julia', -120, true],
    ['Probenwochenende planen', 'Musik', 'Julia', -90, false],
    ['Ticketverkauf und Sitzplan vorbereiten', 'Organisation', 'Anna', -60, false],
    ['Plakate und Pressemitteilung erstellen', 'Öffentlichkeitsarbeit', 'Thomas', -42, false],
    ['Licht- und Tonkonzept abstimmen', 'Technik', 'Max', -28, false],
    ['Pausenbewirtung organisieren', 'Bewirtung', 'Thomas', -21, false],
    ['Programmheft drucken lassen', 'Öffentlichkeitsarbeit', 'Julia', -14, false],
    ['Generalprobe und Bühnenaufbau', 'Musik', 'Max', -1, false]
  ]}
];
export function dueDate(date, offset) { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); }
export function instantiate(template, date = template.date, id = template.id, demo = true) {
  return { ...template, id, date, notes: '', tasks: template.tasks.map((t, i) => ({ id: `${id}-${i}`, title: t[0], category: t[1], person: t[2], offset: t[3], done: demo && t[4] })) };
}
export function progress(event) { return event.tasks.length ? Math.round(event.tasks.filter(t => t.done).length / event.tasks.length * 100) : 0; }
