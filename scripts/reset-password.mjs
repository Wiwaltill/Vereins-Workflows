import { openStore } from '../lib/store.mjs';
import { password, hashPassword, email } from '../lib/security.mjs';
import { resolve } from 'node:path';
const mail=email(process.argv[2]);
if(!process.stdin.isTTY)throw new Error('Für die verdeckte Passworteingabe bitte in einem Terminal starten.');
const store=openStore(resolve(process.env.DATABASE_PATH||'.data/vereinswerk.sqlite'));
try {
  const user=store.get('SELECT id FROM users WHERE email=?',mail);
  if(!user)throw new Error('Konto nicht gefunden.');
  process.stdout.write('Neues Passwort (mindestens 12 Zeichen): ');
  const secret=await new Promise((resolve,reject)=>{
    let input='';process.stdin.setRawMode(true);process.stdin.setEncoding('utf8');process.stdin.resume();
    const finish=()=>{process.stdin.setRawMode(false);process.stdin.pause();process.stdin.off('data',read);process.stdout.write('\n');};
    function read(chunk){for(const char of chunk){if(char==='\u0003'){finish();reject(new Error('Abgebrochen.'));return;}if(char==='\r'||char==='\n'){finish();resolve(input);return;}if(char==='\u007f'||char==='\b')input=input.slice(0,-1);else if(input.length<129)input+=char;}}
    process.stdin.on('data',read);
  });
  const hash=await hashPassword(password(secret));
  store.transaction(()=>{store.run('UPDATE users SET password_hash=? WHERE id=?',hash,user.id);store.run('DELETE FROM sessions WHERE user_id=?',user.id);});
  console.log('Passwort geändert; bestehende Anmeldungen dieses Kontos wurden beendet.');
} finally {store.db.close();}
