// sourubi-lite: 漢字を含む日本語の文に総ルビを付ける。依存なし。ブラウザ、Node.js、Cloudflare Workers で動く。
import { numbersAt } from './counters.js';
const MAGIC = 0x33425253, SCALE = 700, INF = Infinity;
const isKanji = (c) => (c >= 0x3400 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff) || c === 0x3005 || c === 0x3006 || c === 0x30f6 || c === 0x30f5;
const toHira = (s) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const isDigit = (c) => (c >= 48 && c <= 57) || (c >= 0xff10 && c <= 0xff19);
const ctype = (c) => c === 0 ? 0 : isKanji(c) ? 1 : c >= 0x3041 && c <= 0x3096 ? 2 : c >= 0x30a1 && c <= 0x30fc ? 3 : isDigit(c) ? 4 : (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ? 5 : 6;
// 未知の文字の分類: 0 その他 1 空白 2 漢字 3 記号 4 数字 5 英字 6 ひらがな 7 カタカナ 8 漢数字
const hasKanji = (s) => { for (let i = 0; i < s.length; i++) if (isKanji(s.charCodeAt(i))) return true; return false; };
const allKanji = (s) => { for (let i = 0; i < s.length; i++) if (!isKanji(s.charCodeAt(i))) return false; return true; };
const KNUM = new Set([...'〇一二三四五六七八九十百千万億兆'].map((c) => c.charCodeAt(0)));

const BIG = 2 ** 30; // 費用は整数で、500字の合計でもこの値に届かない
const RULED = new Set([...'月火水木金土日着年何数幾'].map((c) => c.charCodeAt(0))); // 数や曜日の規則を使う字
const charClass = (c) => isDigit(c) ? 4 : KNUM.has(c) ? 8 : isKanji(c) && c !== 0x30f5 && c !== 0x30f6 ? 2 : c >= 0x3041 && c <= 0x309f ? 6 : (c >= 0x30a1 && c <= 0x30ff) || (c >= 0xff66 && c <= 0xff9d) ? 7 : (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 0xff21 && c <= 0xff3a) || (c >= 0xff41 && c <= 0xff5a) || (c >= 0xc0 && c <= 0x24f) ? 5 : c === 32 || c === 9 || c === 10 || c === 13 ? 1 : c < 0x80 ? 3 : 0;

const CLASS = new Uint8Array(65536); // 文字の種類。初めて出た文字だけ調べて記録する
const classOf = (c) => CLASS[c] || (CLASS[c] = charClass(c) + 1);
const kindOf = (x) => Object.prototype.toString.call(x).slice(8, -1);
const bytesOf = (x) => {
  if (ArrayBuffer.isView(x)) return new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
  if (kindOf(x) === 'ArrayBuffer' || kindOf(x) === 'SharedArrayBuffer') return new Uint8Array(x);
  throw new TypeError('モデルの場所（URL）か中身（ArrayBuffer、Uint8Array、Response）を渡してください');
};

/** @param {string|URL|ArrayBuffer|ArrayBufferView|Response|Promise<any>} src モデルの場所か中身 */
export async function load(src) {
  src = await src;
  if (typeof src === 'string' || kindOf(src) === 'URL') src = await fetch(src);
  if (kindOf(src) === 'Response') { if (!src.ok) throw new Error(`モデルを取得できません: ${src.status}`); src = await src.arrayBuffer(); }
  const g = decode(bytesOf(src));
  // 画面を長く止めないよう、少しずつ読み込む
  const ch = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), rest = () => new Promise((ok) => { if (!ch) return setTimeout(ok, 0); ch.port1.onmessage = ok; ch.port2.postMessage(0); });
  try {
    for (let t = Date.now(); ; ) { const r = g.next(); if (r.done) return new Sourubi(r.value); if (Date.now() - t > 7) { await rest(); t = Date.now(); } }
  } finally { ch?.port1.close(); }
}
/** 待たずに読み込む。Node.js や Worker 向け。 */
export function loadSync(bytes) { const g = decode(bytesOf(bytes)); for (;;) { const r = g.next(); if (r.done) return new Sourubi(r.value); } }

function* decode(u8) {
  let p = 0; const u32 = () => (u8[p++] | (u8[p++] << 8) | (u8[p++] << 16) | (u8[p++] << 24)) >>> 0;
  if (u32() !== MAGIC) throw new Error('sourubi-lite のモデルではありません');
  // 検査値で、途中で切れたモデルや一部が変わったモデルを見つける
  const bad = () => { throw new Error('モデルが壊れているか、途中で切れています'); }, sum = u32(); let h32 = 0x811c9dc5;
  for (let i = p; i < u8.length; yield) for (const e = Math.min(u8.length, i + 1048576); i < e; i += 4) { h32 = Math.imul(h32 ^ (u8[i] | u8[i + 1] << 8 | u8[i + 2] << 16 | u8[i + 3] << 24), 0x01000193); h32 ^= h32 >>> 15; }
  if (h32 >>> 0 !== sum) bad();
  const n = u32(), K = u32(), bos = u32(), nChars = u32(), nYomi = u32(), H = u32(), S = [];
  for (let c = u32(); c--; ) { const l = u32(); if (!(p + l <= u8.length)) bad(); S.push(u8.subarray(p, p + l)); p += l; }
  if (p !== u8.length || S.length !== 19 || S[0].length !== n || S[12].length !== K * K || bos >= K) bad();
  const [lcp, len, hi, lo, type, typeHi, cost, yomi, lit, ktab, chars, typeTab, conHi, conLo, unk, kanjiB, flag, ctxGap, ctxVal] = S;
  const u16 = (b) => { const a = new Uint16Array(b.length >> 1); for (let i = 0; i < a.length; i++) a[i] = b[2 * i] | (b[2 * i + 1] << 8); return a; };
  const str = (a) => { let s = ''; for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode.apply(null, a.subarray(i, i + 4096)); return s; };
  const kana = (b) => { const a = new Uint16Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b[i] < 64 ? b[i] : b[i] + 0x3000; return str(a); };
  const C = u16(chars), kanji = u16(kanjiB), kIdx = new Uint16Array(65536); for (let i = 0; i < kanji.length; i++) kIdx[kanji[i]] = i + 1;
  const readings = kana(ktab).split(';').map((s) => s.split(',')); yield;
  const off = new Uint32Array(n + 1), text = new Uint16Array(nChars), ty = new Uint16Array(n), co = new Int16Array(n), yo = new Uint32Array(n), fl = new Uint8Array(n);
  let q = 0, h = 0, y = 0, o = 0, l = 0, start = 0, r = 0, run = flag.length ? flag[r++] | (flag[r++] << 8) : -1;
  for (let i = 0; i < n; i++) {
    const a = lcp[i], b = len[i]; off[i] = o; for (let j = 0; j < a; j++) text[o++] = text[start + j]; for (let j = 0; j < b; j++, q++) text[o++] = C[(hi[q] << 8) | lo[q]]; start = off[i];
    let t = type[i]; if (t === 255) { t += typeHi[h] | (typeHi[h + 1] << 8); h += 2; } ty[i] = t; co[i] = cost[i] * 100 - 4000;
    let ks = 0; for (let j = start; j < o; j++) if (kIdx[text[j]]) ks++;
    if (ks) { if (yomi[y] === 255) { yo[i] = 0x80000000 | l; y++; while (lit[l++] !== 10) if (l >= lit.length) bad(); } else { yo[i] = y; y += ks; } }
    if (run-- === 0) { fl[i] = 1; run = r < flag.length ? flag[r++] | (flag[r++] << 8) : -1; }
    if ((i & 2047) === 2047) yield;
  }
  off[n] = o; yield;
  const first = new Uint32Array(65537); yield; { let i = 0; while (i < n && off[i + 1] === off[i]) i++; first[65536] = i; let c = 0; for (; i < n; i++) { const x = text[off[i]]; while (c <= x) first[c++] = i; } while (c < 65536) first[c++] = n; }
  const con = new Int16Array(K * K); for (let i = 0, a = 0; a < K; a++) for (let b = 0; b < K; b++, i++) con[b * K + a] = conHi[i] << 8 | conLo[i]; // [次の語の分類][前の語の分類]
  const ctx = new Int8Array(H); for (let i = 0, at = 0, g = 0; i < ctxVal.length; i++) { let d = 0, x; do { x = ctxGap[g++]; d += x; } while (x === 255); at += d; ctx[at] = ctxVal[i] - 128; }
  yield;
  // 活用の型: 語尾ごとに番号を振り、型ごとに「語尾の番号 → 形」を引けるようにする
  const sufId = new Map([['', 0]]), sufTrie = new Map();
  const forms = str(u16(typeTab)).split('\n').map((t) => { const m = []; for (const f of t.split(';')) { const [a, b, c, d] = f.split(','); let k = sufId.get(a); if (k === undefined) { sufId.set(a, (k = sufId.size)); let x = sufTrie; for (let i = 0; i < a.length; i++) { const u = a.charCodeAt(i); if (!x.has(u)) x.set(u, new Map()); x = x.get(u); } x.id = k; } (m[k] ??= []).push({ a, b, cls: +c, off: +d * 100 }); } return m; });
  for (const m of forms) for (let i = 0; i < sufId.size; i++) m[i] ??= null;
  const simple = new Int16Array(forms.length).fill(-1), simpleOff = new Int16Array(forms.length); forms.forEach((m, i) => { const f = m[0]; if (f?.length === 1 && !f[0].b && m.every((x, k) => !k || !x)) { simple[i] = f[0].cls; simpleOff[i] = f[0].off; } });
  const U = JSON.parse(str(u16(unk))), common = new Uint8Array(K); for (const x of U.common ?? []) common[x] = 1;
  return { n, K, bos, H, off, text, ty, co, yo, fl, first, con, ctx, forms, simple, simpleOff, sufTrie, readings, kIdx, yomi: new Uint8Array(yomi), lit: new Uint8Array(lit), common, unk: U };
}

const hash = (r, k, a, b, mask) => { let h = Math.imul(r + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b) ^ Math.imul(a + 7, 0xc2b2ae35) ^ Math.imul(b + 13, 0x27d4eb2f); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; return h & mask; };

const isEnd = (c) => c === 0x3002 || c === 0xff01 || c === 0xff1f || c === 10;
/** 長い文を、句点や改行で区切る。区切りがなければ約400字ごとに、読点や空白などの後ろで分ける。 */
function* pieces(s) {
  for (let i = 0; i < s.length; ) {
    let e = i; const z = Math.min(s.length, i + 400); while (e < z && !isEnd(s.charCodeAt(e))) e++;
    if (e < z) { const y = Math.min(s.length, e + 100); while (e < y && isEnd(s.charCodeAt(e))) e++; }
    else if (e < s.length) { let k = e; const inNumber = (k) => ',.，． '.includes(s[k - 1]) && isDigit(s.charCodeAt(k - 2)); while (k > i + 200 && (!'、，．,. 　)）」』】:：;；\t'.includes(s[k - 1]) || inNumber(k))) k--; if (k === i + 200) { k = e; while (k > i + 200 && !((isKanji(s.charCodeAt(k)) || isDigit(s.charCodeAt(k))) && s.charCodeAt(k - 1) >= 0x3041 && s.charCodeAt(k - 1) <= 0x3096)) k--; } if (k > i + 200) e = k; }
    yield s.slice(i, e); i = e;
  }
}

export class Sourubi {
  constructor(m) { this.m = m; this.cap = 0; this.len = 0; this.grow(4096); this.split = new Map(); this.pair = new Int32Array(4 * 16384); // 先頭2字の検索結果 [2字, 始め, 終わり, -]
    // i から始まる語を短い順にたどる
    const each = (i, f) => {
      const { off, text, first } = m, c = this.c, x0 = c[i]; let a = first[x0], b = x0 < 65535 ? first[x0 + 1] : m.n, d = 1;
      while (a < b) {
        for (; a < b && off[a + 1] - off[a] === d; a++) f(a, d);
        if (i + d >= this.n || a >= b) return; const x = c[i + d]; let l = a, h = b; while (l < h) { const k = (l + h) >> 1; if (text[off[k] + d] < x) l = k + 1; else h = k; } a = l;
        h = b; while (l < h) { const k = (l + h) >> 1; if (text[off[k] + d] <= x) l = k + 1; else h = k; } b = l; d++;
      }
    };
    this.wordLen = (i) => { let z = 0; if (i < this.n && isKanji(this.c[i])) each(i, (r, d) => { const k = m.simple[m.ty[r]]; if (k >= 0 && m.common[k]) { let j = i + d - 1; while (j > i && isKanji(this.c[j])) j--; if (j === i) z = d; } }); return z; };
    this.has = (i, l) => { let z = false; each(i, (r, d) => { if (d === l && m.simple[m.ty[r]] >= 0) z = true; }); return z; };
  }
  grow(n) { const f = (T, o) => { const a = new T(n); if (o) a.set(o); return a; }; this.nE = f(Int32Array, this.nE); this.nC = f(Uint16Array, this.nC); this.nW = f(Int32Array, this.nW); this.nR = f(Int32Array, this.nR); this.nT = f(Int32Array, this.nT); this.nP = f(Int32Array, this.nP); this.nN = f(Int32Array, this.nN); this.nF = this.nF ?? []; this.cap = n; }

  put(e, cls, w, r, f) { const N = this.N++; if (N === this.cap) this.grow(this.cap * 2); this.nE[N] = e; this.nC[N] = cls; this.nW[N] = w; this.nR[N] = r; this.nF[N] = f; }
  /** 前後の文字から求める補正。学習で手がかりが付いた語だけに使う。 */
  bias(r, i, e) {
    const c = this.c, x = this.m.ctx, k = this.m.H - 1, p1 = i ? c[i - 1] : 0, p2 = i > 1 ? c[i - 2] : 0, q1 = c[e], q2 = c[e + 1];
    return 8 * (x[hash(r, 1, p1, 0, k)] + x[hash(r, 2, q1, 0, k)] + x[hash(r, 3, p1, p2, k)] + x[hash(r, 4, q1, q2, k)] + x[hash(r, 5, ctype(p1), ctype(q1), k)] + x[hash(r, 6, p1, q1, k)]);
  }
  /** 位置 p から始まる活用語尾の番号。 */
  suffixes(p) {
    const a = this.suf[p], q = p, c = this.c, n = this.n; if (this.sufN[q] >= 0) return a; let t = this.m.sufTrie, k = 0;
    for (; p < n; p++) { t = t.get(c[p]); if (!t) break; if (t.id) a[k++] = t.id; } this.sufN[q] = k; return a;
  }
  /** 語幹が一致した語を、活用形も含めて候補に加える。 */
  match(r, i, e) {
    const m = this.m, t = m.ty[r], fl = m.fl[r], co = m.co[r];
    if (m.simple[t] >= 0) { if (e > i) this.put(e, m.simple[t], co + m.simpleOff[t] + (fl ? this.bias(r, i, e) : 0), r, null); return; }
    const F = m.forms[t];
    if (e > i && F[0]) { const w = co + (fl ? this.bias(r, i, e) : 0), fs = F[0]; for (let k = 0; k < fs.length; k++) this.put(e, fs[k].cls, w + fs[k].off, r, fs[k]); }
    const S = this.suffixes(e), z0 = this.sufN[e];
    for (let j = 0; j < z0; j++) { const fs = F[S[j]]; if (!fs) continue; const z = e + fs[0].a.length, w = co + (fl ? this.bias(r, i, z) : 0); for (let k = 0; k < fs.length; k++) this.put(z, fs[k].cls, w + fs[k].off, r, fs[k]); }
  }
  /** 区間の中の語をすべて挙げる。候補は開始位置ごとに連続して並ぶ。 */
  lattice(s) {
    const m = this.m, n = s.length, { off, text, first } = m, empty = first[65536];
    if (n + 2 > this.len) { this.len = Math.max(512, 2 * n); this.c = new Uint16Array(this.len); this.begin = new Int32Array(this.len); this.cl = new Uint8Array(this.len); this.head = new Int32Array(this.len); this.suf = Array.from({ length: this.len }, () => []); this.sufN = new Int32Array(this.len); }
    const { c, begin, cl, sufN, pair } = this; for (let i = 0; i < n; i++) { cl[i] = classOf(c[i] = s.charCodeAt(i)) - 1; sufN[i] = -1; }
    c[n] = c[n + 1] = 0; sufN[n] = -1; this.n = n; this.N = 0; let same = 0;
    for (let i = 0; i < n; i++) {
      begin[i] = this.N; for (let r = 0; r < empty; r++) this.match(r, i, i);
      const x0 = c[i]; let a = first[x0], b = x0 < 65535 ? first[x0 + 1] : m.n, d = 1;
      while (a < b) {
        while (a < b && off[a + 1] - off[a] === d) this.match(a++, i, i + d);
        if (i + d >= n || a >= b) break; const x = c[i + d], key = x0 << 16 | x, q = d === 1 ? ((Math.imul(x0, 0x9e37) ^ x) & 16383) << 2 : -1;
        if (q >= 0 && pair[q] === key) { a = pair[q + 1]; b = pair[q + 2]; if (a === b) break; d++; continue; }
        let l = a, h = b; while (l < h) { const k = (l + h) >> 1; if (text[off[k] + d] < x) l = k + 1; else h = k; }
        if (l >= b || text[off[l] + d] !== x) { if (q >= 0) { pair[q] = key; pair[q + 1] = pair[q + 2] = 0; } break; } a = l;
        h = b; while (l < h) { const k = (l + h) >> 1; if (text[off[k] + d] <= x) l = k + 1; else h = k; } b = l; d++;
        if (q >= 0) { pair[q] = key; pair[q + 1] = a; pair[q + 2] = b; }
      }
      const y = cl[i], z = i ? cl[i - 1] : 0;
      if (y === 4 || y === 8 || z === 4 || z === 8 || (z === 1 && i > 1 && cl[i - 2] === 4) || (y === 2 && RULED.has(x0)))
        for (const k of numbersAt(s, i, this.wordLen, this.has)) this.put(i + k[0], m.unk.counter, -4000 - 1500 * k[0], -2, k);
      const u = m.unk[cl[i]]; if (this.N > begin[i] && !u.invoke) continue;
      if (i >= same) { same = i + 1; while (same < n && cl[same] === cl[i]) same++; } const g = same;
      if (u.group) for (const x of u.w) this.put(g, x[0], x[1], -1, null);
      for (let l = 1; l <= u.len && i + l <= g; l++) if (!(u.group && i + l === g)) for (const x of u.w) this.put(i + l, x[0], x[1], -1, null);
      if (!u.group && !u.len) for (const x of u.w) this.put(i + 1, x[0], x[1], -1, null);
    }
    begin[n] = this.N; return { begin, N: this.N, n };
  }
  best(s) {
    const { begin, N, n } = this.lattice(s), { con, K, bos } = this.m, { nE, nC, nW, nT, nP, nN, head } = this; head.fill(-1, 0, n + 1);
    const uq = this.uq ??= new Int32Array(K), at = this.at ??= new Int32Array(K), bt = this.bt ??= new Int32Array(K), bp = this.bp ??= new Int32Array(K), seenU = this.seenU ??= new Int32Array(K), seenV = this.seenV ??= new Int32Array(K), uT = this.uT ??= new Int32Array(K), uC = this.uC ??= new Int32Array(K); let st = this.st ?? 0;
    for (let i = 0; i <= n; i++) {
      // 同じ品詞の分類で終わる語は、最もよい1つだけを残す
      let U = 0; st++;
      if (i) { if (head[i] < 0) continue; for (let u = head[i]; u >= 0; u = nN[u]) { const c = nC[u]; if (seenU[c] !== st) { seenU[c] = st; at[c] = U; uq[U++] = u; } else if (nT[u] <= nT[uq[at[c]]]) uq[at[c]] = u; } for (let k = 0; k < U; k++) { uT[k] = nT[uq[k]]; uC[k] = nC[uq[k]]; } }
      if (i === n) break;
      for (let v = begin[i], z = begin[i + 1]; v < z; v++) {
        const cv = nC[v];
        if (seenV[cv] !== st) { seenV[cv] = st; let b = BIG, p = -1; const row = cv * K; if (!i) b = con[row + bos]; else { for (let k = 0; k < U; k++) { const x = uT[k] + con[row + uC[k]]; if (x < b) { b = x; p = k; } } if (p >= 0) p = uq[p]; } bt[cv] = b; bp[cv] = p; }
        nT[v] = bt[cv] + nW[v]; nP[v] = bp[cv]; const e = nE[v]; nN[v] = head[e]; head[e] = v;
      }
    }
    this.st = st < 2 ** 30 ? st : (seenU.fill(0), seenV.fill(0), 0);
    let b = BIG, l = -1; for (let u = head[n]; u >= 0; u = nN[u]) { const x = nT[u] + con[bos * K + nC[u]]; if (x < b) { b = x; l = u; } }
    const out = []; for (; l >= 0; l = nP[l]) out.push(l); out.reverse(); return { path: out, begin, N, n };
  }
  /** 語の読み（ひらがな）。読めない語は null。 */
  reading(v, s) {
    const r = this.nR[v], m = this.m; if (r === -2) return this.nF[v][1]; if (r < 0) return null;
    let y = ''; const p = m.yo[r];
    if (p & 0x80000000) { for (let i = p & 0x7fffffff; m.lit[i] !== 10; i++) y += String.fromCharCode(m.lit[i] + 0x3000); }
    else for (let j = m.off[r], q = p; j < m.off[r + 1]; j++) { const k = m.kIdx[m.text[j]]; y += k ? m.readings[k - 1][m.yomi[q++]] : toHira(String.fromCharCode(m.text[j])); }
    return y + (this.nF[v]?.b ?? '');
  }
  /** 語を漢字とかなに分け、漢字の部分だけに読みを割り当てる。 */
  parts(w, y) {
    if (y !== null) { if (allKanji(w)) return [[w, y]];
      // 「漢字＋かな」の形は、読みの末尾を比べるだけで分けられる
      let h = 0; while (h < w.length && isKanji(w.charCodeAt(h))) h++; const t = w.slice(h);
      if (h && !hasKanji(t)) { const e = y.length - t.length; return e > 0 && y.endsWith(toHira(t)) ? [[w.slice(0, h), y.slice(0, e)], [t]] : [[w, y]]; }
      let c = this.split.get(w); if (!c) { const seg = w.match(/[\u3400-\u9fff\uf900-\ufaff々〆ヶヵ]+|[^\u3400-\u9fff\uf900-\ufaff々〆ヶヵ]+/g) ?? []; c = { seg, re: new RegExp('^' + seg.map((x) => isKanji(x.charCodeAt(0)) ? '(.+?)' : toHira(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$') }; if (this.split.size > 5000) this.split.clear(); this.split.set(w, c); }
      const g = c.re.exec(y); if (g) { let k = 1; return c.seg.map((x) => isKanji(x.charCodeAt(0)) ? [x, g[k++]] : [x]); } return [[w, y]]; }
    // 辞書にない語は、漢字1字ごとに最も多い読みを付ける
    const o = []; for (let i = 0; i < w.length; i++) { const c = w.charCodeAt(i), k = isKanji(c) && c !== 0x30f5 && c !== 0x30f6 && this.m.kIdx[c], d = k && this.m.readings[k - 1][0]; o.push(d ? [w[i], d, true] : [w[i]]); } return o;
  }
  /**
   * 文にルビを付ける。text をつなぐと必ず元の文になる。
   * @param {string} s
   * @param {{confidence?: boolean, minConfidence?: number}} [opt] minConfidence 未満の読みは付けない
   * @returns {{text: string, ruby?: string, confidence?: number}[]}
   */
  ruby(s, opt) {
    if (typeof s !== 'string') throw new TypeError('文字列を渡してください');
    const min = opt?.minConfidence ?? 0, show = !!opt?.confidence, want = show || min > 0;
    // 異体字セレクタを除いて解析し、結果を元の文の位置に戻す
    if (/[\ufe00-\ufe0f]|\udb40[\udd00-\uddef]/.test(s)) {
      const at = []; let t = ''; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (i && c >= 0xfe00 && c <= 0xfe0f) continue; if (i && c === 0xdb40 && s.charCodeAt(i + 1) >= 0xdd00 && s.charCodeAt(i + 1) <= 0xddef) { i++; continue; } at.push(i); t += s[i]; } at.push(s.length);
      let p = 0; return this.run(t, min, show, want).map((x) => ({ ...x, text: s.slice(at[p], at[p += x.text.length]) }));
    }
    return this.run(s, min, show, want);
  }
  run(s, min, show, want) {
    const out = [], plain = (t) => { const l = out[out.length - 1]; if (l && l.ruby === undefined && l.confidence === undefined) l.text += t; else if (t) out.push({ text: t }); };
    for (const c of pieces(s)) {
      if (!hasKanji(c)) { plain(c); continue; }
      const L = this.best(c), post = want ? this.posterior(L, c) : null; let i = 0;
      const push = (t, y, v, a, guess) => {
        if (!want) { out.push({ text: t, ruby: y }); return; }
        const q = +(guess ? 0.1 : Math.min(1, post.get(a + ':' + y + ':' + t.length) ?? post.get(v) ?? 0)).toFixed(3);
        if (q < min) { if (show) out.push({ text: t, confidence: q }); else plain(t); } else out.push(show ? { text: t, ruby: y, confidence: q } : { text: t, ruby: y });
      };
      for (const v of L.path) {
        const e = this.nE[v], w = c.slice(i, e);
        if (!hasKanji(w) || w === '々' || w === 'ヵ' || w === 'ヶ') plain(w);
        else { let a = i; for (const [t, y, guess] of this.parts(w, this.reading(v, c))) { if (y === undefined) plain(t); else push(t, y, v, a, guess); a += t.length; } }
        i = e;
      }
      if (i < c.length) plain(c.slice(i));
    }
    return out;
  }
  /** 前向き・後ろ向き計算で、読みごとの確率を求める。 */
  posterior({ begin, N, n }, s) {
    const { con, K, bos } = this.m, { nE, nC, nW } = this, A = new Float64Array(N).fill(-Infinity), B = new Float64Array(N).fill(-Infinity), ends = Array.from({ length: n + 1 }, () => []);
    const lse = (a) => { let m = -Infinity; for (const x of a) if (x > m) m = x; if (m === -Infinity) return m; let t = 0; for (const x of a) t += Math.exp(x - m); return m + Math.log(t); };
    for (let i = 0; i < n; i++) for (let v = begin[i]; v < begin[i + 1]; v++) { A[v] = (i ? lse(ends[i].map((u) => A[u] - con[nC[v] * K + nC[u]] / SCALE)) : -con[nC[v] * K + bos] / SCALE) - nW[v] / SCALE; if (A[v] > -Infinity) ends[nE[v]].push(v); }
    const Z = lse(ends[n].map((u) => A[u] - con[bos * K + nC[u]] / SCALE)), post = new Map();
    for (let i = n; i > 0; i--) for (const u of ends[i]) { if (i === n) B[u] = -con[bos * K + nC[u]] / SCALE; else { const a = []; for (let v = begin[i]; v < begin[i + 1]; v++) if (B[v] > -Infinity) a.push(B[v] - nW[v] / SCALE - con[nC[v] * K + nC[u]] / SCALE); B[u] = lse(a); } }
    for (let i = 0; i < n; i++) for (let v = begin[i]; v < begin[i + 1]; v++) { const p = Math.exp(A[v] + B[v] - Z); if (!(p > 1e-4)) continue; post.set(v, p); if (this.nR[v] === -1) continue; const y = this.reading(v, s); let a = i; for (const [t, r] of this.parts(s.slice(i, nE[v]), y)) { if (r !== undefined) { const k = a + ':' + r + ':' + t.length; post.set(k, (post.get(k) ?? 0) + p); } a += t.length; } }
    return post;
  }
}
