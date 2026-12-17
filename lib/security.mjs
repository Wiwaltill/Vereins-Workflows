import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
export const token = () => randomBytes(32).toString('base64url');
export const digest = value => createHash('sha256').update(value).digest('hex');
export const equal = (a,b) => typeof a==='string' && typeof b==='string' && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64, {N:32768,r:8,p:3,maxmem:64*1024*1024});
  return `${salt}:${hash.toString('hex')}`;
}
export async function verifyPassword(password, stored) {
  const [salt, expected] = stored.split(':');
  const actual = await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
  return equal(actual.toString('hex'),expected);
}
export class HttpError extends Error { constructor(status,message) { super(message); this.status=status; } }
export function ensure(condition,status,message) { if(!condition)throw new HttpError(status,message); }
export function text(value,label,max=160,min=1) {
  ensure(typeof value==='string',400,`${label} fehlt.`);
  const result=value.trim(); ensure(result.length>=min&&result.length<=max,400,`${label}: ${min} bis ${max} Zeichen erforderlich.`);return result;
}
export function password(value) { ensure(typeof value==='string'&&value.length>=12&&value.length<=128,400,'Das Passwort muss 12 bis 128 Zeichen lang sein.');return value; }
export function email(value) { const result=text(value,'E-Mail',254).toLowerCase();ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result),400,'Bitte eine gültige E-Mail-Adresse eingeben.');return result; }
export function date(value) {
  ensure(typeof value==='string'&&/^20\d\d-\d\d-\d\d$/.test(value),400,'Bitte ein gültiges Datum zwischen 2000 und 2099 eingeben.');
  const d=new Date(`${value}T12:00:00Z`);ensure(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value,400,'Ungültiges Datum.');return value;
}
export function revision(value) { ensure(Number.isSafeInteger(value)&&value>=1,400,'Versionsnummer fehlt.');return value; }
export function fields(body,allowed) { ensure(body&&typeof body==='object'&&!Array.isArray(body),400,'Ungültige Eingabe.');ensure(Object.keys(body).every(k=>allowed.includes(k)),400,'Unbekanntes Eingabefeld.'); }
