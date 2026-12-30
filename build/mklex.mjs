// 学習に使う辞書を確定する。使い方: node build/mklex.mjs [残す人名の数] → work/lex.json
import { BIAS } from '../train/data.mjs';
import { readFileSync, writeFileSync } from 'node:fs'; import { buildLexicon } from './lexicon.mjs'; import { isKanjiWord } from './compact.mjs'; import { toHira } from '../eval/lib.mjs';
const l = buildLexicon({ k: 128 }), f = new Map(); for (const r of l.records) if (!r.src) for (const c of r.s) f.set(c, (f.get(c) ?? 0) + 1);
// 人名は、使われる漢字が一般的なものから順に残す
const nm = l.records.filter((r) => r.src === '人名').map((r) => [r, Math.min(...[...r.s].map((c) => Math.log(f.get(c) ?? .5))) - r.s.length * .5]).sort((a, b) => b[1] - a[1]), keep = new Set(nm.slice(0, +(process.argv[2] ?? 40000)).map((x) => x[0]));
// IPADIC の名詞のうち、Sudachi が第一の読みにしていないものは、学習の前に少し不利にする
const best = new Map(); for (const x of readFileSync('work/sudachi.tsv', 'utf8').split('\n')) { const [s, y, p0, , , , , b] = x.split('\t'); if (p0 !== '名詞') continue; const g = best.get(s) ?? best.set(s, [new Set(), new Set()]).get(s); g[b === '1' ? 0 : 1].add(toHira(y)); }
const RARE = +(process.argv[3] ?? 1200); let rare = 0;
for (const r of l.records) { if (r.src || (BIAS.has(r.s) && !['今日', '昨日', '人気'].includes(r.s)) || l.types[r.t].length > 1 || !isKanjiWord(r.s)) continue; const g = best.get(r.s); if (g && g[0].size && !g[0].has(r.y) && g[1].has(r.y)) { r.c += RARE; rare++; } }
console.log('まれな読み', rare);
const seen = new Set(), at = new Map();
l.records = l.records.filter((r) => r.src !== '人名' || keep.has(r)).map((r) => ({ s: r.s, y: isKanjiWord(r.s) ? r.y : toHira(r.s), t: r.t, c: Math.round(r.c / 400) * 400 }))
  .sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : a.c - b.c || a.t - b.t || (a.y < b.y ? -1 : 1)))
  .filter((r) => { const k = r.s + '\t' + r.y + '\t' + r.t; return !seen.has(k) && seen.add(k); });
// 使う順に型の番号を振る
const n = l.types.map(() => 0); for (const r of l.records) n[r.t]++; const o = n.map((_, i) => i).filter((i) => n[i]).sort((a, b) => n[b] - n[a]); o.forEach((x, i) => at.set(x, i));
for (const r of l.records) r.t = at.get(r.t); const types = o.map((i) => l.types[i].map((x) => ({ ...x, off: Math.round(x.off / 100) * 100 })));
writeFileSync('work/lex.json', JSON.stringify({ records: l.records, types, matrix: { R: l.k, L: l.k, cost: [...l.matrix.cost] }, unk: l.unknown.unk, k: l.k, bos: l.bos, counter: l.counter, common: l.common }));
console.log('語', l.records.length, '型', types.length, l.added);
