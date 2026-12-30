// 一般の文300文（data/general-sentences.tsv）での採点。4つの方式を同じ正解で比べる。
import { spawnSync } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { KANJI, toHira, tokensToRuns } from './lib.mjs'; import { tokenizeAll } from './engines/kuromoji.mjs'; import { loadSync } from '../src/index.js';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), W = new RegExp(`\\{([0-9０-９]+)([^}]*)\\}\\(([^)]*)\\)|(${KANJI}+)\\(([^)]*)\\)|([\\s\\S])`, 'gu'), R = new RegExp(`${KANJI}+`, 'gu');
const G = readFileSync(at('../data/general-sentences.tsv'), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => {
  let text = ''; const p = []; for (const m of l.split('\t')[1].matchAll(W)) { if (m[6]) { text += m[6]; continue; } text += m[1] ?? ''; const k = m[2] ?? m[4]; p.push({ s: text.length, y: (m[3] ?? m[5]).split('/').map(toHira) }); text += k; }
  return { text, runs: [...text.matchAll(R)].map((m) => p.filter((x) => x.s >= m.index && x.s < m.index + m[0].length).reduce((a, x) => a.flatMap((h) => x.y.map((y) => h + y)), [''])) };
}), T = G.map((g) => g.text);
const py = (n) => { const r = spawnSync(at('../.venv/bin/python'), [at('./engines/python_engines.py'), n], { input: JSON.stringify(T), maxBuffer: 1 << 28, encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); return JSON.parse(r.stdout); };
const m = loadSync(readFileSync(at('../model/sourubi-lite.bin'))), out = {};
for (const [k, toks] of Object.entries({ 'sourubi-lite': T.map((s) => m.ruby(s).map((w) => [w.text, w.ruby ?? null])), 'Sudachi core': py('sudachiC'), 'UniDic-lite': py('unidic'), 'kuromoji.js': await tokenizeAll(T) })) {
  let ok = 0, n = 0, s = 0; toks.forEach((t, i) => { const a = tokensToRuns(T[i], t).map((r, j) => G[i].runs[j].includes(r.yomi)); n += a.length; ok += a.filter(Boolean).length; s += a.every(Boolean); }); out[k] = { ok, runs: n, acc: +(100 * ok / n).toFixed(2), sentences: s }; console.log(k, JSON.stringify(out[k]));
}
writeFileSync(at('../results/general.json'), JSON.stringify(out, null, 1) + '\n');
