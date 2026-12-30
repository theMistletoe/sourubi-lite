// 同じ入力を各環境で変換し、出力が Node.js と一致するかを確かめる。使い方: node test/env.mjs chromium firefox webkit workers
import { createServer } from 'node:http'; import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { loadSync } from '../src/index.js'; import { loadRohan } from '../eval/lib.mjs';
const root = new URL('../', import.meta.url), req = createRequire(import.meta.url), T = loadRohan().map((x) => x.text).concat(['4月1日に2人で𠮷野家へ😀', '　全角　空白\n改行', '', '國學院大學と龍の髙橋']);
const code = (T, m) => JSON.stringify(T.map((s) => m.ruby(s))) + JSON.stringify(T.slice(0, 200).map((s) => m.ruby(s, { confidence: true }))), sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const want = sha(code(T, loadSync(readFileSync(new URL('model/sourubi-lite.bin', root))))); console.log('node', process.version, want); let bad = 0;
const check = (n, s) => { const h = sha(s); console.log(n, h, h === want ? '一致' : '不一致'); if (h !== want) bad++; };
const srv = createServer((q, r) => { if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><meta charset=utf-8>'); } r.setHeader('content-type', q.url.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); try { r.end(readFileSync(new URL('.' + q.url, root))); } catch { r.statusCode = 404; r.end(); } }); await new Promise((ok) => srv.listen(0, ok));
for (const e of process.argv.slice(2)) {
  if (e === 'workers') {
    const { Miniflare } = await import('miniflare'), rd = (p) => readFileSync(new URL(p, root), 'utf8');
    const mf = new Miniflare({ compatibilityDate: '2025-01-01', modules: [{ type: 'ESModule', path: 'main.js', contents: `import { loadSync } from './index.js'; import bin from './m.bin'; let m; export default { async fetch(q) { m ??= loadSync(bin); const T = await q.json(); return new Response((${code})(T, m)); } }` }, { type: 'ESModule', path: 'index.js', contents: rd('src/index.js') }, { type: 'ESModule', path: 'counters.js', contents: rd('src/counters.js') }, { type: 'Data', path: 'm.bin', contents: readFileSync(new URL('model/sourubi-lite.bin', root)) }] });
    check('workers', await (await mf.dispatchFetch('http://x/', { method: 'POST', body: JSON.stringify(T) })).text()); await mf.dispose();
  } else {
    const b = await req('playwright')[e].launch(), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/`);
    check(`${e} ${b.version()}`, await p.evaluate(async ({ T, f }) => { const { load } = await import('/src/index.js'); return (0, eval)('(' + f + ')')(T, await load('/model/sourubi-lite.bin')); }, { T, f: code.toString() })); await b.close();
  }
}
srv.close(); process.exit(bad ? 1 : 0);
