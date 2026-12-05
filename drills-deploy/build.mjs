// בונה Worker אחד שמכיל את כל קבצי public/drills (בלי העלאת assets נפרדת).
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../public/drills');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json',
};
const files = {};
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    const rel = '/' + relative(root, p).split('\\').join('/');
    if (rel === '/package.json') continue;
    files[rel] = { t: TYPES[extname(n)] || 'application/octet-stream', b: readFileSync(p).toString('base64') };
  }
})(root);

const src = `const FILES = ${JSON.stringify(files)};
const cache = new Map();
function body(f) {
  if (!cache.has(f)) cache.set(f, Uint8Array.from(atob(f.b), (c) => c.charCodeAt(0)));
  return cache.get(f);
}
export default {
  fetch(req) {
    let path = new URL(req.url).pathname;
    if (path.endsWith('/')) path += 'index.html';
    const f = FILES[path] || FILES['/index.html'];
    const headers = { 'content-type': f.t, 'cache-control': path.endsWith('sw.js') ? 'no-cache' : 'public, max-age=300' };
    return new Response(req.method === 'HEAD' ? null : body(f), { status: FILES[path] ? 200 : 404, headers });
  },
};
`;
mkdirSync(join(here, 'dist'), { recursive: true });
writeFileSync(join(here, 'dist/worker.js'), src);
console.log(Object.keys(files).length, 'files,', Math.round(src.length / 1024), 'KB');
