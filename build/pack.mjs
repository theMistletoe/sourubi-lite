// IPADIC からモデルのバイナリを作る。使い方: node build/pack.mjs [k] [costStep] [matStep]
import { writeFileSync, mkdirSync } from 'node:fs';
import { loadRohan, tokensToRuns, score, toHira, KANJI } from '../eval/lib.mjs';
import { loadEntries, loadMatrix, loadUnknown } from './ipadic.mjs';
import { makeReference } from './lattice.mjs';
import { clusterMatrix, quantMatrix, foldInflection, expand, alignReadings, isKanjiWord, br } from './compact.mjs';
import { unpack } from '../src/unpack.js';
const [k = 128, costStep = 400, matStep = 100] = process.argv.slice(2).map(Number);
let entries = loadEntries(); const matrix0 = loadMatrix(), unknown = loadUnknown();
entries = entries.filter((e) => !(e.pos[0] === '名詞' && /^[ァ-ヴー・]{2,}$/.test(e.surface)) && (e.pos[1] !== '固有名詞' || isKanjiWord(e.surface)));
// 読みの欄が漢字のままの記号項目（〆など）は読みとして使えないので外す
{ const bad = entries.filter((e) => new RegExp(KANJI).test(e.yomi)); console.log('読みが漢字のため除外:', bad.map((e) => e.surface).join(' ')); const b = new Set(bad); entries = entries.filter((e) => !b.has(e)); }
const w = new Float64Array(matrix0.L).fill(0.2); for (const e of entries) w[e.left] += 0.02;
{ const ref = makeReference({ entries, matrix: matrix0, unknown }); for (const g of loadRohan('dev')) for (const t of ref.tokenize(g.text)) w[t.left]++; }
const c = clusterMatrix(matrix0, k, w.map(Math.sqrt)), q = quantMatrix(c.matrix, matStep);
entries = entries.map((e) => ({ ...e, left: c.of[e.left], right: c.of[e.left] }));
for (const u of Object.values(unknown.unk)) for (const x of u) x.left = x.right = c.of[x.left];
const lex = foldInflection(entries, costStep), seen = new Set();
for (const t of lex.types) for (const f of t) f.off = Math.round(f.off / costStep) * costStep;
// 使う順に型の番号を振り直す
const tc = new Array(lex.types.length).fill(0); for (const r of lex.records) tc[r.t]++;
const order = tc.map((_, i) => i).sort((a, b) => tc[b] - tc[a]), tr = []; order.forEach((o, i) => (tr[o] = i));
lex.types = order.map((o) => lex.types[o]); for (const r of lex.records) r.t = tr[r.t];
lex.records = lex.records.sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : a.c - b.c || a.t - b.t)).filter((r) => { const key = r.s + '\t' + r.y + '\t' + r.t; return !seen.has(key) && seen.add(key); });

// 漢字のない語の読みは使わないので、表記から作れる形にそろえる
for (const r of lex.records) if (!isKanjiWord(r.s)) r.y = toHira(r.s);
const { A, table } = alignReadings(lex.records), K = new RegExp(KANJI);
const freq = new Map(); for (const r of lex.records) for (const ch of r.s.split('')) freq.set(ch, (freq.get(ch) ?? 0) + 1);
const chars = [...freq].sort((a, b) => b[1] - a[1]).map((x) => x[0]), rank = new Map(chars.map((ch, i) => [ch, i]));
const kanji = chars.filter((ch) => K.test(ch)), idx = new Map();
const tabs = kanji.map((ch) => { const keep = (table.get(ch) ?? []).filter((x) => x[1] >= 2 && x[0]).slice(0, 254); keep.forEach((x, i) => idx.set(ch + x[0], i)); return keep.map((x) => x[0]).join(','); });
const S = Array.from({ length: 15 }, () => []); let prev = '', lit = [];
lex.records.forEach((r, i) => {
  let p = 0; while (p < prev.length && prev[p] === r.s[p]) p++;
  S[0].push(p); S[1].push(r.s.length - p); for (const ch of r.s.slice(p).split('')) { const v = rank.get(ch); S[2].push(v >> 8); S[3].push(v & 255); }
  S[4].push(Math.min(r.t, 255)); if (r.t >= 255) S[5].push((r.t - 255) & 255, (r.t - 255) >> 8);
  const cq = r.c / costStep + 40; if (cq < 0 || cq > 255) throw new Error('コストが範囲外 ' + r.c); S[6].push(cq);
  const a = A[i]?.map(([ch, y]) => idx.get(ch + y));
  if (!a || a.some((x) => x === undefined)) { S[7].push(255); lit.push(r.y); if (!K.test(r.s)) throw new Error('漢字のない語の読みが表記と違う ' + r.s); }
  else S[7].push(...a);
  prev = r.s;
});
const kb = (s) => s.split('').map((ch) => { const u = ch.charCodeAt(0); if (u < 64) return u; if (u >= 0x3040 && u < 0x3100) return u - 0x3040 + 64; throw new Error('読みに使えない文字 ' + ch + ' ' + s.slice(0, 20)); });
const u16 = (s) => [...Buffer.from(s, 'utf16le')];
S[8] = lit.flatMap((s) => kb(s + '\n')); S[9] = tabs.flatMap((s) => kb(s + ';')); S[10] = u16(chars.join('')); S[14] = u16(kanji.join(''));
S[11] = u16(lex.types.map((t) => t.map((f) => [f.a, f.b, f.id, f.off / costStep].join(',')).join(';')).join('\n'));
S[12] = [...q.bytes]; S[13] = u16(JSON.stringify(unknown.unk));
const u32 = (v) => Buffer.from(Uint32Array.of(v).buffer);
const bin = Buffer.concat([u32(0x31425253), ...[lex.records.length, k, costStep, matStep, S.length].map(u32), ...S.flatMap((s) => [u32(s.length), Buffer.from(Uint8Array.from(s))])]);
mkdirSync(new URL('../work/', import.meta.url), { recursive: true });
writeFileSync(new URL('../work/lexicon.bin', import.meta.url), bin);
// 書き出したバイナリだけから復元して採点する
const t0 = performance.now(), back = unpack(new Uint8Array(bin)), ms = performance.now() - t0;
let diff = 0; lex.records.forEach((r, i) => { const b = back.records[i]; if (b.s !== r.s || b.y !== r.y || b.t !== r.t || b.c !== r.c) { if (!diff++) console.log('不一致', r, b); } });
const out = { k, costStep, matStep, records: lex.records.length, literals: lit.length, mismatch: diff, rawBytes: bin.length, brotliBytes: br(bin), unpackMs: Math.round(ms) };
const ref = makeReference({ entries: expand(back), matrix: back.matrix, unknown: { ...unknown, unk: back.unknownIds } });
for (const h of ['dev', 'test']) { const g = loadRohan(h), s = score(g, g.map((x) => tokensToRuns(x.text, ref.tokenize(x.text).map((t) => [t.s, t.yomi])))); out[h] = +(100 * s.acc).toFixed(2); out[h + 'Ok'] = s.ok; out[h + 'Sent'] = +(100 * s.sentAcc).toFixed(2);
  if (h === 'dev') { const c = {}; for (const e of s.errors) { const x = `${e.text} ${e.gold}→${e.pred ?? 'なし'}`; c[x] = (c[x] ?? 0) + 1; } writeFileSync(new URL('../results/dev-top-errors.json', import.meta.url), JSON.stringify(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 30), null, 1) + '\n'); } }
if (diff) throw new Error(`復元できない語が ${diff} 件`);
writeFileSync(new URL('../results/step3.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out));
