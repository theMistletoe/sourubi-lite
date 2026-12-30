// 使い方: node build/step3.mjs '{"k":128,"costStep":200,"matStep":100,"drop":["kata"]}'
import { appendFileSync } from 'node:fs';
import { loadRohan, tokensToRuns, score, toHira } from '../eval/lib.mjs';
import { loadEntries, loadMatrix, loadUnknown } from './ipadic.mjs';
import { makeReference } from './lattice.mjs';
import { clusterMatrix, quantMatrix, foldInflection, expand, measure, isKanjiWord, br } from './compact.mjs';
const o = { k: 0, costStep: 1, matStep: 1, drop: [], size: true, ...JSON.parse(process.argv[2] ?? '{}') };
let entries = loadEntries(), matrix = loadMatrix(), unknown = loadUnknown();
const D = new Set(o.drop);
if (D.has('kata')) entries = entries.filter((e) => !/^[ァ-ヴー・]{2,}$/.test(e.surface) || e.pos[0] !== '名詞');
if (D.has('kanaProper')) entries = entries.filter((e) => e.pos[1] !== '固有名詞' || isKanjiWord(e.surface));
if (D.has('org')) entries = entries.filter((e) => !(e.pos[1] === '固有名詞' && e.pos[2] === '組織'));
if (D.has('longPlace')) entries = entries.filter((e) => !(e.pos[2] === '地域' && e.surface.length >= 4));
let matBytes = null;
if (o.k) {
  const w = new Float64Array(matrix.L).fill(0.2); for (const e of entries) w[e.left] += 0.02;
  const ref = makeReference({ entries, matrix, unknown });
  for (const g of loadRohan('dev')) for (const t of ref.tokenize(g.text)) w[t.left]++;
  for (let i = 0; i < w.length; i++) w[i] = Math.sqrt(w[i]);
  const c = clusterMatrix(matrix, o.k, w), q = quantMatrix(c.matrix, o.matStep);
  matrix = q.matrix; matBytes = br(q.bytes);
  entries = entries.map((e) => ({ ...e, left: c.of[e.left], right: c.of[e.left] }));
  for (const u of Object.values(unknown.unk)) for (const x of u) x.left = x.right = c.of[x.left];
}
let lex = foldInflection(entries, o.costStep);
if (o.compose || o.dedup) {
  const seen = new Set(); lex.records = lex.records.sort((a, b) => a.c - b.c).filter((r) => { const k = r.s + '\t' + r.y + '\t' + r.t; return !seen.has(k) && seen.add(k); });
}
if (o.compose) { // 短い語をつなぐと同じ読みになる語を、短い順に落とす
  const single = (r) => lex.types[r.t].length === 1 && !lex.types[r.t][0].a;
  const bySurf = new Map(), base = [];
  for (const r of lex.records) if (single(r) && isKanjiWord(r.s) && r.s.length >= 2) (bySurf.get(r.s) ?? bySurf.set(r.s, []).get(r.s)).push(r); else base.push(r);
  const kept = [...base], lens = [...new Set([...bySurf.keys()].map((s) => s.length))].sort((a, b) => a - b); let dropped = 0;
  for (const L of lens) {
    const ref = makeReference({ entries: expand({ records: kept, types: lex.types }), matrix, unknown });
    for (const [s, rs] of bySurf) { if (s.length !== L) continue;
      const t = ref.tokenize(s), y = t.every((w) => w.yomi !== null) ? toHira(t.map((w) => w.yomi).join('')) : null;
      if (y === rs[0].y && (o.compose === 'all' || rs.every((r) => r.y === y))) dropped += rs.length; else kept.push(...rs); }
  }
  lex.records = kept; o.dropped = dropped;
}
const ref = makeReference({ entries: expand(lex), matrix, unknown });
const g = loadRohan('dev'), s = score(g, g.map((x) => tokensToRuns(x.text, ref.tokenize(x.text).map((w) => [w.s, w.yomi]))));
const z = o.size ? measure(lex, o.costStep) : null;
const row = { ...o, dev: +(100 * s.acc).toFixed(2), ok: s.ok, bytes: z && z.total + (matBytes ?? 0), matBytes, types: lex.types.length, ...z };
appendFileSync(new URL('../work/step3.jsonl', import.meta.url), JSON.stringify(row) + '\n');
console.log(JSON.stringify(row));
