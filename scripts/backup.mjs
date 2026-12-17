import { DatabaseSync, backup } from 'node:sqlite';
import { chmod, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
const source=resolve(process.env.DATABASE_PATH||'.data/vereinswerk.sqlite');
if(!process.argv[2])throw new Error('Ziel angeben: node scripts/backup.mjs /sicherer/pfad/backup.sqlite');
const target=resolve(process.argv[2]);
if(source===target)throw new Error('Sicherung darf nicht die laufende Datenbank überschreiben.');
await mkdir(dirname(target),{recursive:true,mode:0o700});
const db=new DatabaseSync(source,{readOnly:true});
try { await backup(db,target);await chmod(target,0o600);console.log('Datenbank gesichert. Die Sicherung enthält auch Konten und Sitzungen und muss geschützt aufbewahrt werden.'); }
finally {db.close();}
