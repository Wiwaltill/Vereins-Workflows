import test from 'node:test';
import assert from 'node:assert/strict';
import { templates, instantiate, dueDate, progress } from '../src/data.js';
test('Fristen folgen dem Veranstaltungstag auch über Jahres- und Monatsgrenzen', () => {
 assert.equal(dueDate('2028-01-10', -21), '2027-12-20');
 assert.equal(dueDate('2028-03-01', -1), '2028-02-29');
});
test('Neue Veranstaltungen starten offen und bleiben unabhängig', () => {
 const a=instantiate(templates[0],'2028-07-15','new',false), b=instantiate(templates[0]);
 assert.equal(progress(a),0);assert.equal(progress(b),33);
 a.tasks[0].done=true;a.tasks[0].person='Thomas';
 assert.equal(b.tasks[0].person,'Anna');assert.equal(progress(a),11);
 assert.equal(dueDate(a.date,a.tasks[0].offset),'2028-04-16');
});
