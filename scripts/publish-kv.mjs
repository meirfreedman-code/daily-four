// מפרסם את קבצי public ל-KV של ה-Worker (מפתחות pub:...), כמו /publish, אבל ישירות דרך Cloudflare API.
// משמש את הריצה היומית מסביבת הענן של Claude, שם ה-proxy מזריק את הרשאת Cloudflare.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ACCOUNT = '85315d1f6cbc233ee920320bb2a1c755';
const NAMESPACE = 'ec26bf126ecf423fb1a33d987eaa2ddc'; // CACHE ב-worker/wrangler.toml
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');

const day = JSON.parse(await readFile(path.join(OUT, 'latest.json'), 'utf8'));
const names = ['latest.json', 'index.json', 'lenses.json', 'sources.json', 'feeds-report.json', 'feeds-report.md', `data/${day.date}.json`];
const body = [];
for (const f of names) body.push({ key: `pub:${f}`, value: await readFile(path.join(OUT, f), 'utf8') });

const base = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/storage/kv/namespaces/${NAMESPACE}`;
const res = await fetch(`${base}/bulk`, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer proxy-injected' },
  body: JSON.stringify(body),
});
const out = await res.json().catch(() => ({}));
if (!res.ok || !out.success) {
  console.error('❌ פרסום ל-KV נכשל', res.status, JSON.stringify(out.errors || out));
  process.exit(1);
}
// אימות: קוראים בחזרה את latest.json
const check = await fetch(`${base}/values/${encodeURIComponent('pub:latest.json')}`, { headers: { Authorization: 'Bearer proxy-injected' } });
const back = check.ok ? JSON.parse(await check.text()) : null;
if (!back || back.date !== day.date) {
  console.error('❌ האימות נכשל: latest.json ב-KV לא תואם');
  process.exit(1);
}
console.log(`🚀 פורסם ל-KV: ${names.length} קבצים, תאריך ${day.date}`);
