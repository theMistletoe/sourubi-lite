// 学習した重みを1つのバイナリにまとめる。使い方: node build/export.mjs [ctx のしきい値] → model/sourubi-lite.bin
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { KANJI, toHira } from '../eval/lib.mjs'; import { alignReadings, br } from './compact.mjs'; import { loadUnknown } from './ipadic.mjs';
const th = +(process.argv[2] ?? 24), CTX = +(process.argv[3] ?? 8), lex = JSON.parse(readFileSync('work/lex.json')), R = lex.records, N = R.length, K = lex.k;
const b = readFileSync(process.argv[4] ?? 'work/model.bin'), w = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), H = w.length - 2 * N - K * K, rec = w.subarray(0, N), con = w.subarray(N, N + K * K), ctx = w.subarray(N + K * K, N + K * K + H), flg = w.subarray(N + K * K + H);
const { A, table } = alignReadings(R), kre = new RegExp(KANJI), freq = new Map(); for (const r of R) for (const c of r.s.split('')) freq.set(c, (freq.get(c) ?? 0) + 1);
const chars = [...freq].sort((a, b) => b[1] - a[1]).map((x) => x[0]), rank = new Map(chars.map((c, i) => [c, i])), kanji = chars.filter((c) => kre.test(c)), idx = new Map();
const tabs = kanji.map((c) => { const v = (table.get(c) ?? []).filter((x) => x[1] >= 2 && x[0]).slice(0, 254); if (!v.length) { const x = (table.get(c) ?? []).find((x) => x[0]); if (x) v.push(x); } v.forEach((x, i) => idx.set(c + x[0], i)); return v.map((x) => x[0]).join(','); });
const S = Array.from({ length: 19 }, () => []), kb = (s) => s.split('').map((c) => { const u = c.charCodeAt(0); if (u < 64) return u; if (u >= 0x3040 && u < 0x3100) return u - 0x3000; throw new Error('読みに使えない文字 ' + c); }), u16 = (s) => [...Buffer.from(s, 'utf16le')];
let prev = '', nChars = 0, zeros = 0, changed = 0, clip = 0, widest = 0;
R.forEach((r, i) => {
  let p = 0; while (p < prev.length && prev[p] === r.s[p]) p++; S[0].push(p); S[1].push(r.s.length - p); nChars += r.s.length;
  for (const c of r.s.slice(p).split('')) { const v = rank.get(c); S[2].push(v >> 8); S[3].push(v & 255); }
  S[4].push(Math.min(r.t, 255)); if (r.t >= 255) S[5].push((r.t - 255) & 255, (r.t - 255) >> 8);
  const c = Math.abs(rec[i] - r.c) < 150 ? r.c : Math.round(rec[i] / 100) * 100; if (c !== r.c) changed++; const cq = c / 100 + 40; if (cq < 0 || cq > 255) clip++; S[6].push(Math.max(0, Math.min(255, cq)));
  if (kre.test(r.s)) { const a = A[i]?.map(([c, y]) => idx.get(c + y)); if (!a || a.some((x) => x === undefined)) { S[7].push(255); S[8].push(...kb(r.y + '\n')); } else S[7].push(...a); }
  if (flg[i]) { S[16].push(zeros & 255, zeros >> 8); widest = Math.max(widest, zeros); zeros = 0; } else zeros++; prev = r.s;
});
S[9] = tabs.flatMap((s, i) => kb(s + (i < tabs.length - 1 ? ';' : ''))); S[10] = u16(chars.join('')); S[15] = u16(kanji.join(''));
S[11] = u16(lex.types.map((t) => t.map((f) => [f.a, f.b, f.id, f.off / 100].join(',')).join(';')).join('\n'));
for (const v of con) { const q = Math.max(-32768, Math.min(32767, Math.round(v / 50) * 50)) & 65535; S[12].push(q >> 8); S[13].push(q & 255); }
let last = 0, nz = 0, sat = 0; ctx.forEach((v, i) => { const q = Math.max(-127, Math.min(127, Math.round(v / CTX))); if (Math.abs(v) < th || !q) return; nz++; if (Math.abs(q) === 127) sat++; let g = i - last; while (g >= 255) { S[17].push(255); g -= 255; } S[17].push(g); S[18].push(q + 128); last = i; });
const U = loadUnknown(), cl = ['DEFAULT', 'SPACE', 'KANJI', 'SYMBOL', 'NUMERIC', 'ALPHA', 'HIRAGANA', 'KATAKANA', 'KANJINUMERIC'], unk = { counter: lex.counter, common: lex.common };
cl.forEach((c, i) => { const m = {}; for (const x of lex.unk[c]) m[x.left] = Math.min(m[x.left] ?? 1e9, x.cost); const d = U.cats[c]; unk[i] = { invoke: d.invoke, group: d.group, len: d.length, w: Object.entries(m).map(([a, b]) => [+a, b]) }; });
S[14] = u16(JSON.stringify(unk));
const u32 = (v) => Buffer.from(Uint32Array.of(v).buffer), body = Buffer.concat([...[N, K, lex.bos, nChars, S[7].length, H, S.length].map(u32), ...S.flatMap((s) => [u32(s.length), Buffer.from(Uint8Array.from(s))])]);
let sum = 0x811c9dc5; for (let i = 0; i < body.length; i += 4) { sum = Math.imul(sum ^ (body[i] | body[i + 1] << 8 | body[i + 2] << 16 | body[i + 3] << 24), 0x01000193); sum ^= sum >>> 15; } const bin = Buffer.concat([u32(0x33425253), u32(sum >>> 0), body]);
// 読み込む側の表の大きさを超えていないか（src/index.js の words と decode）
const need = (ok, what) => { if (!ok) throw new Error('モデルの形式の上限を超えています: ' + what); };
need(lex.types.length < 4096, '活用の型'); need(R.every((r) => r.s.length < 256), '語の長さ'); need(tabs.join(',').split(',').length < 65535, '漢字の読みの数'); need(500 * K < 65536, 'つながりの分類'); need(lex.types.reduce((n, t) => n + t.length, 0) < 65536, '活用形の数'); need(widest < 65536, '手がかりのある語の間隔'); need(lex.types.every((t) => t.every((f) => /^[ぁ-ゟ]*$/.test(f.a))), '語尾の文字');
mkdirSync('model', { recursive: true }); writeFileSync('model/sourubi-lite.bin', bin);
const names = 'lcp len hi lo type typeHi cost yomi lit ktab chars types conHi conLo unk kanji flag ctxGap ctxVal'.split(' ');
console.log(JSON.stringify({ N, raw: bin.length, brotli: br(bin), changed, clip, flags: S[16].length / 2, ctx: nz, sat, parts: Object.fromEntries(S.map((s, i) => [names[i], br(Uint8Array.from(s))])) }));
