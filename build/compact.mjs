// IPADIC を小さな形に落とすための部品。どれも「元に戻した辞書」を作り、同じ変換処理で採点できる。
import { brotliCompressSync, constants as Z } from 'node:zlib';
import { KANJI, toHira } from '../eval/lib.mjs';
const K1 = new RegExp(`^${KANJI}$`), hasK = new RegExp(KANJI);
export const isKanjiWord = (s) => hasK.test(s);
export const br = (buf) => brotliCompressSync(Buffer.from(buf), { params: { [Z.BROTLI_PARAM_QUALITY]: 11, [Z.BROTLI_PARAM_LGWIN]: 24, [Z.BROTLI_PARAM_SIZE_HINT]: buf.length } }).length;

/** 似た行と列をまとめる k-means。weight は品詞番号ごとの重み。 */
export function clusterMatrix({ L, cost }, k, weight, iters = 25) {
  const n = L, d = 2 * n, X = new Float32Array(n * d);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    X[i * d + j] = cost[i * L + j] * Math.sqrt(weight[j]); X[i * d + n + j] = cost[j * L + i] * Math.sqrt(weight[j]);
  }
  const dist = (i, C, c) => { let s = 0; for (let j = 0, a = i * d, b = c * d; j < d; j++) { const q = X[a + j] - C[b + j]; s += q * q; } return s; };
  const C = new Float32Array(k * d), near = new Float64Array(n).fill(Infinity);
  let pick = weight.indexOf(Math.max(...weight));
  for (let c = 0; c < k; c++) { // 重み付きで最も遠い点を順に選ぶ
    C.set(X.subarray(pick * d, pick * d + d), c * d);
    let b = -1; for (let i = 0; i < n; i++) { near[i] = Math.min(near[i], dist(i, C, c)); const v = near[i] * weight[i]; if (v > b) { b = v; pick = i; } }
  }
  const of = new Int32Array(n);
  for (let t = 0; t < iters; t++) {
    let moved = 0;
    for (let i = 0; i < n; i++) { let b = Infinity, w = 0; for (let c = 0; c < k; c++) { const v = dist(i, C, c); if (v < b) { b = v; w = c; } } if (of[i] !== w) { of[i] = w; moved++; } }
    if (t && !moved) break;
    const W = new Float64Array(k), S = new Float64Array(k * d);
    for (let i = 0; i < n; i++) { W[of[i]] += weight[i]; for (let j = 0; j < d; j++) S[of[i] * d + j] += weight[i] * X[i * d + j]; }
    for (let c = 0; c < k; c++) if (W[c]) for (let j = 0; j < d; j++) C[c * d + j] = S[c * d + j] / W[c];
  }
  const sum = new Float64Array(k * k), cnt = new Float64Array(k * k);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const w = weight[i] * weight[j], q = of[i] * k + of[j]; sum[q] += w * cost[i * L + j]; cnt[q] += w; }
  const m = new Float64Array(k * k); for (let q = 0; q < k * k; q++) m[q] = cnt[q] ? sum[q] / cnt[q] : 0;
  return { of, matrix: { R: k, L: k, cost: m } };
}
export function quantMatrix(m, step) {
  const bytes = new Uint8Array(m.cost.length), cost = m.cost.map((v, i) => { const q = Math.max(-127, Math.min(127, Math.round(v / step))); bytes[i] = q + 128; return q * step; });
  return { matrix: { ...m, cost }, bytes };
}

/** 活用する語を「語幹＋活用の型」にまとめる。戻り値は records と types。 */
export function foldInflection(entries, costStep) {
  const groups = new Map(), records = [], types = new Map(), typeList = [];
  const typeOf = (key, forms) => { let t = types.get(key); if (t === undefined) { types.set(key, (t = typeList.length)); typeList.push(forms); } return t; };
  const plain = [];
  for (const e of entries) {
    if (e.pos[4] === '*' || !e.pos[4]) { plain.push(e); continue; }
    const key = [e.pos[0], e.pos[1], e.pos[4], e.base].join('\t');
    (groups.get(key) ?? groups.set(key, []).get(key)).push(e);
  }
  const lcp = (a) => { let s = a[0]; for (const x of a) { let i = 0; while (i < s.length && s[i] === x[i]) i++; s = s.slice(0, i); } return s; };
  const offs = new Map(), lemmas = [];
  for (const g0 of groups.values()) {
    // 同じ見出しで読みが違う語（例: 開く ひらく／あく）を読みの語幹で分ける
    const parts = new Map(), perForm = new Map();
    for (const e of g0) { const f = e.left + '|' + e.surface; (perForm.get(f) ?? perForm.set(f, []).get(f)).push(e); }
    const width = Math.max(...[...perForm.values()].map((x) => x.length));
    if (width === 1) parts.set(0, g0);
    else for (const e of g0) { // 語末のかなを除いた読みで分ける
      const tail = /[ぁ-ゖー]*$/.exec(e.surface)[0], y = toHira(e.yomi), k = y.endsWith(tail) ? y.slice(0, y.length - tail.length) : y;
      (parts.get(k) ?? parts.set(k, []).get(k)).push(e);
    }
    for (const g of parts.values()) {
      const s = lcp(g.map((e) => e.surface)), y = lcp(g.map((e) => toHira(e.yomi)));
      const forms = g.map((e) => [e.surface.slice(s.length), toHira(e.yomi).slice(y.length), e.left, e.cost]);
      const c0 = Math.min(...forms.map((f) => f[3]));
      const key = forms.map((f) => f.slice(0, 3).join(',')).sort().join(';');
      lemmas.push({ s, y, key, forms, c0 });
      const o = offs.get(key) ?? offs.set(key, []).get(key); o.push(forms.map((f) => [f.slice(0, 3).join(','), f[3] - c0]));
    }
  }
  const med = new Map();
  for (const [key, list] of offs) { const by = {}; for (const l of list) for (const [f, c] of l) (by[f] ??= []).push(c); med.set(key, Object.fromEntries(Object.entries(by).map(([f, v]) => [f, v.sort((a, b) => a - b)[v.length >> 1]]))); }
  for (const l of lemmas) {
    const m = med.get(l.key);
    if (offs.get(l.key).length < 3) { for (const f of l.forms) plain.push({ surface: l.s + f[0], yomi: l.y + f[1], left: f[2], cost: f[3] }); continue; }
    records.push({ s: l.s, y: l.y, t: typeOf(l.key, l.key.split(';').map((k) => { const [a, b, c] = k.split(','); return { a, b, id: +c, off: m[k] }; })), c: l.c0 });
  }
  for (const e of plain) records.push({ s: e.surface, y: toHira(e.yomi), t: typeOf('=' + e.left, [{ a: '', b: '', id: e.left, off: 0 }]), c: e.cost });
  for (const r of records) r.c = Math.round(r.c / costStep) * costStep;
  return { records, types: typeList };
}
export function expand({ records, types }) {
  const out = [];
  for (const r of records) for (const f of types[r.t]) out.push({ surface: r.s + f.a, yomi: r.y + f.b, left: f.id, right: f.id, cost: r.c + f.off });
  return out;
}

/** 漢字1字ごとの読みに分けるための統計を作り、語の読みを「漢字ごとの読みの番号」で表す。 */
export function alignReadings(records, iters = 4) {
  let P = new Map(), T = new Map();
  const lp = (k, y) => { const c = P.get(k + y) ?? 0, t = T.get(k) ?? 0; return -Math.log((c + 0.02 * Math.pow(0.15, y.length)) / (t + 1)); };
  const align = (s, y) => {
    const n = s.length, m = y.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)), B = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
    D[0][0] = 0; const h = toHira(s);
    for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { if (D[i][j] === Infinity) continue;
      if (K1.test(s[i])) { for (let l = 0; l <= 6 && j + l <= m; l++) { const v = D[i][j] + (l ? lp(s[i], y.slice(j, j + l)) : 14); if (v < D[i + 1][j + l]) { D[i + 1][j + l] = v; B[i + 1][j + l] = l; } } }
      else if (h[i] === y[j] && D[i][j] < D[i + 1][j + 1]) { D[i + 1][j + 1] = D[i][j]; B[i + 1][j + 1] = 1; } }
    if (D[n][m] === Infinity) return null;
    const r = []; for (let i = n, j = m; i; i--) { const l = B[i][j]; if (K1.test(s[i - 1])) r.push([s[i - 1], y.slice(j - l, j)]); j -= l; } return r.reverse();
  };
  let A;
  for (let t = 0; t < iters; t++) { A = records.map((r) => (hasK.test(r.s) ? align(r.s, r.y) : []));
    P = new Map(); T = new Map(); for (const a of A) if (a) for (const [k, y] of a) { P.set(k + y, (P.get(k + y) ?? 0) + 1); T.set(k, (T.get(k) ?? 0) + 1); } }
  const table = new Map(); for (const [ky, c] of P) { const k = ky[0]; (table.get(k) ?? table.set(k, []).get(k)).push([ky.slice(1), c]); }
  for (const v of table.values()) v.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { A, table };
}

/** 列ごとに並べて brotli で圧縮したときの大きさを測る。 */
export function measure({ records, types }, costStep, minCount = 2) {
  const recs = [...records].sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : a.c - b.c));
  const { A, table } = alignReadings(recs);
  const freq = {}; for (const r of recs) for (const c of r.s) freq[c] = (freq[c] ?? 0) + 1;
  const rank = new Map(Object.entries(freq).sort((a, b) => b[1] - a[1]).map(([c], i) => [c, i]));
  const S = { lcp: [], len: [], hi: [], lo: [], type: [], typeHi: [], cost: [], yomi: [], lit: [], ktab: [] };
  const idx = new Map(); let tabText = '';
  for (const [k, v] of [...table].sort((a, b) => rank.get(a[0]) - rank.get(b[0]))) { const keep = v.filter((x) => x[1] >= minCount && x[0]); keep.forEach((x, i) => idx.set(k + x[0], i)); tabText += k + keep.map((x) => x[0]).join(',') + ';'; }
  const tc = {}; for (const r of recs) tc[r.t] = (tc[r.t] ?? 0) + 1;
  const tr = new Map(Object.entries(tc).sort((a, b) => b[1] - a[1]).map(([t], i) => [+t, i]));
  let prev = '', lit = '';
  recs.forEach((r, i) => {
    let p = 0; while (p < prev.length && prev[p] === r.s[p]) p++;
    S.lcp.push(p); S.len.push(r.s.length - p);
    for (const c of r.s.slice(p)) { const q = rank.get(c); S.hi.push(q >> 8); S.lo.push(q & 255); }
    const t = tr.get(r.t); S.type.push(Math.min(t, 255)); if (t >= 255) S.typeHi.push(t - 255 & 255, t - 255 >> 8);
    S.cost.push(Math.max(0, Math.min(255, Math.round(r.c / costStep) + 40)));
    const a = A[i];
    if (!a) { S.yomi.push(255); lit += r.y + '\n'; }
    else { const q = a.map(([k, y]) => idx.get(k + y)); if (q.some((x) => x === undefined || x > 253)) { S.yomi.push(254); lit += r.y + '\n'; } else S.yomi.push(...q); }
    prev = r.s;
  });
  const parts = {}; for (const [k, v] of Object.entries(S)) if (v.length) parts[k] = br(Uint8Array.from(v));
  const kana = (s) => Uint8Array.from([...s].map((c) => { const u = c.charCodeAt(0); return u >= 0x3040 && u < 0x3100 ? u - 0x3040 + 64 : u < 64 ? u : 255; }));
  parts.lit = br(kana(lit)); parts.ktab = br(kana(tabText));
  parts.chars = br(Buffer.from([...rank.keys()].join(''), 'utf16le'));
  parts.types = br(Buffer.from(types.map((t) => t.map((f) => [f.a, f.b, f.id, Math.round(f.off / costStep)].join(',')).join(';')).join('\n')));
  return { total: Object.values(parts).reduce((a, b) => a + b), parts, records: recs.length, literals: lit.split('\n').length - 1 };
}
