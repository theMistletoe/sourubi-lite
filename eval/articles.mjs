// 記事の300文での採点。正解 = UniDic-lite の読み + data/article-corrections.json の訂正。
// yomi が複数あるときはどれでも正解、null は読みを確定できないので採点しない。
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { tokensToRuns } from './lib.mjs';
import { tokenizeAll } from './engines/kuromoji.mjs';
import { loadSync } from '../src/index.js';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), load = (p) => JSON.parse(readFileSync(at(p)));
const A = load('../data/private/articles.json'), ids = load('../data/article-ids.json'), fix = load('../data/article-corrections.json');
A.forEach((a, i) => { if (a.id !== ids[i].id || createHash('sha256').update(a.text).digest('hex') !== ids[i].sha256) throw new Error('採点用の文が記録と違います: ' + a.id); });
const T = A.map((a) => a.text);
const py = (n) => { const r = spawnSync(at('../.venv/bin/python'), [at('./engines/python_engines.py'), n], { input: JSON.stringify(T), maxBuffer: 1 << 28, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return JSON.parse(r.stdout); };
const U = py('unidic'), uni = U.map((t, i) => tokensToRuns(T[i], t)), F = new Map(fix.map((x) => [`${x.id}:${x.at}`, x])); let used = 0;
const gold = uni.map((rs, i) => rs.map((x) => { const f = F.get(`${A[i].id}:${x.start}`); if (f) { used++; if (f.len !== x.end - x.start) throw new Error('訂正の位置がずれています'); } return { ...x, ok: f ? f.yomi : [x.yomi] }; }));
if (used !== fix.length) throw new Error(`使われない訂正があります ${used}/${fix.length}`);
if (gold.flat().some((g) => g.ok?.includes(null))) throw new Error('読みのない正解があります');
const m = loadSync(readFileSync(at('../model/sourubi-lite.bin')));
const eng = { 'Sudachi core': py('sudachiC'), 'UniDic-lite': U, 'kuromoji.js': await tokenizeAll(T), 'sourubi-lite': T.map((s) => m.ruby(s).map((w) => [w.text, w.ruby ?? null])) }, out = {};
for (const [k, toks] of Object.entries(eng)) {
  const c = { all: [0, 0], notAfterDigit: [0, 0] }, bad = [];
  toks.forEach((t, i) => tokensToRuns(T[i], t).forEach((p, j) => { const g = gold[i][j]; if (!g.ok) return; const ok = g.ok.includes(p.yomi); for (const n of /[0-9０-９] ?$/.test(T[i].slice(0, g.start)) ? ['all'] : ['all', 'notAfterDigit']) { c[n][1]++; if (ok) c[n][0]++; } if (!ok) bad.push(`${T[i].slice(Math.max(0, g.start - 5), g.start)}[${g.text}]${T[i].slice(g.end, g.end + 3)} ${g.ok}→${p.yomi}`); }));
  out[k] = { ...c, acc: +(100 * c.all[0] / c.all[1]).toFixed(2), accNotAfterDigit: +(100 * c.notAfterDigit[0] / c.notAfterDigit[1]).toFixed(2) }; console.log(k, JSON.stringify(out[k])); if (process.argv[2] && k === 'sourubi-lite') console.log(bad.join(' / '));
}
writeFileSync(at('../results/articles.json'), JSON.stringify(out, null, 1) + '\n');
