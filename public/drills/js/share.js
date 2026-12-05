// שיתוף בקישור: כל התרגיל נדחס לתוך הקישור עצמו (אחרי #), בלי שרת.
// הקשקוש המקורי לא נשלח, רק השרטוט הנקי, כדי שהקישור יהיה קצר.
import { simplify, round } from './geometry.js';

const PREFIX = 'd=';

function toB64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function pipe(bytes, stream) {
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(out);
}

// גרסה מצומצמת לשליחה
export function compact(drill) {
  return {
    v: drill.v,
    name: drill.name,
    players: drill.players.map(({ id, team, num, x, y }) => ({ id, team, num, x, y })),
    phases: drill.phases.map((ph) => ({
      actions: ph.actions.map(({ id, type, from, to, pts }) => ({ id, type, from, to, pts: round(simplify(pts, 3)) })),
    })),
  };
}

export async function encodeDrill(drill) {
  const json = new TextEncoder().encode(JSON.stringify(compact(drill)));
  return PREFIX + toB64url(await pipe(json, new CompressionStream('deflate-raw')));
}

// מחזיר תרגיל (בלי בדיקת תקינות) או null
export async function decodeDrill(hash) {
  const h = (hash || '').replace(/^#/, '');
  if (!h.startsWith(PREFIX)) return null;
  try {
    const bytes = await pipe(fromB64url(h.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    const d = JSON.parse(new TextDecoder().decode(bytes));
    for (const p of d.players || []) p.raw = [];
    for (const ph of d.phases || []) for (const a of ph.actions || []) a.raw = [a.pts];
    return d;
  } catch {
    return null;
  }
}
