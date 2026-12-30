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

// 文字の種類。下4ビットが charClass + 1、その上が ctype、128 が漢字かどうか。初めて出た文字だけ調べて記録する
const KIND = new Uint8Array(65536), KANJI = 128;
const kindOfChar = (c) => KIND[c] || (KIND[c] = charClass(c) + 1 | ctype(c) << 4 | (isKanji(c) ? KANJI : 0));
const KANA = Array.from({ length: 256 }, (_, i) => String.fromCharCode(0x3000 + i)); // モデルの中のかなは1バイトで表す
const kindOf = (x) => Object.prototype.toString.call(x).slice(8, -1);
const BROKEN = 'モデルが壊れているか、途中で切れています';
const bytesOf = (x) => {
  if (ArrayBuffer.isView(x)) return new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
  if (kindOf(x) === 'ArrayBuffer' || kindOf(x) === 'SharedArrayBuffer') return new Uint8Array(x);
  throw new TypeError('モデルの場所（URL）か中身（ArrayBuffer、Uint8Array、Response）を渡してください');
};

/** gzip で圧縮したままのモデルなら展開する。 */
async function gunzip(u8) {
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return u8;
  if (typeof DecompressionStream === 'undefined') throw new Error('この環境では gzip を展開できません。圧縮していないモデルを渡してください');
  const part = [], r = new Blob([u8.slice()]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(); let n = 0;
  try { for (let x; !(x = await r.read()).done; n += x.value.length) { if (n > 5e7) break; part.push(x.value); } } catch (cause) { throw new Error(BROKEN, { cause }); }
  if (n > 5e7) { r.cancel().catch(() => {}); throw new Error('sourubi-lite のモデルではありません'); }
  const out = new Uint8Array(n); n = 0; for (const x of part) { out.set(x, n); n += x.length; } return out;
}
/** @param {string|URL|ArrayBuffer|ArrayBufferView|Response|Promise<any>} src モデルの場所か中身 */
export async function load(src) {
  src = await src;
  if (typeof src === 'string' || typeof src?.href === 'string') src = await fetch(src.href ?? src);
  if (typeof src?.arrayBuffer === 'function') { if (src.ok === false) throw new Error(`モデルを取得できません: ${src.status}`); src = await src.arrayBuffer(); }
  const g = decode(await gunzip(bytesOf(src)));
  // 画面を長く止めないよう、少しずつ読み込む
  const ch = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), rest = () => new Promise((ok) => { if (!ch) return setTimeout(ok, 0); ch.port1.onmessage = ok; ch.port2.postMessage(0); });
  try {
    for (let t = Date.now(); ; ) { const r = g.next(); if (r.done) return new Sourubi(r.value); if (Date.now() - t > 7) { await rest(); t = Date.now(); } }
  } finally { ch?.port1.close(); }
}
/** 待たずに読み込む。Node.js や Worker 向け。 */
export function loadSync(bytes) { const g = decode(bytesOf(bytes)); for (;;) { const r = g.next(); if (r.done) return new Sourubi(r.value); } }

// 読み込みの中の長い繰り返しは、普通の関数に分けて何度も呼ぶ。1つの長い繰り返しより早く最適化されるため、1回目の読み込みが速くなる
const LITTLE = new Uint8Array(Uint16Array.of(1).buffer)[0] === 1;
/** 検査値の計算。4バイトの整数の列 a の i から e の前までを h に加える。 */
function checksum(a, i, e, h) {
  for (; i < e; i++) { let x = a[i]; if (!LITTLE) x = x >>> 24 | x >>> 8 & 0xff00 | (x & 0xff00) << 8 | x << 24; h = Math.imul(h ^ x, 0x01000193); h ^= h >>> 15; } return h;
}
/** 漢字の読みの表 kana から、読みごとの始まりの位置を作り、漢字ごとの最初の読みの番号 + 1 を kIdx に入れる。漢字は「;」、読みは「,」で区切られている。 */
function readings(kana, kanji, kIdx) {
  const at = new Uint32Array(kana.length); let n = 0, k = 0; if (kanji.length) { kIdx[kanji[0]] = 1; at[n++] = 0; }
  for (let i = 0; i < kana.length; i++) { const c = kana[i]; if (c === 44 || c === 59) { at[n++] = i + 1; if (c === 59) kIdx[kanji[++k]] = n; } } return at.slice(0, n);
}
/** 語の一覧の i から e の前までを復元する。語は文字の順に並んでいて、前の語と共有する字数（lcp）と残りの字で表されている。t に復元した表と途中の状態を持つ。 */
function words([lcp, len, hi, lo, type, typeHi, cost, yomi, lit], t, i, e) {
  const { C, isK, word, ks, info, yo, third, off, text, first, second, at } = t; let { q, h, y, l, o, w, c1 } = t;
  for (; i < e; i++) {
    const a = lcp[i], b = a + len[i]; for (let j = a; j < b; q++) { const x = hi[q] << 8 | lo[q]; word[j] = C[x]; ks[j + 1] = ks[j++] + isK[x]; }
    let x = type[i]; if (x === 255) { x += typeHi[h] | typeHi[h + 1] << 8; h += 2; } info[i] = b | x << 8 | cost[i] << 20;
    if (b > 2) { third[i] = word[2]; off[i] = o - 3; for (let j = 3; j < b; j++) text[o++] = word[j]; }
    if (a < 2 && a < b) { if (!a) while (c1 <= word[0]) first[c1++] = w; second[w] = b > 1 ? word[1] : 0; at[w++] = i; }
    const k = ks[b]; if (k) { if (yomi[y] === 255) { yo[i] = 0x80000000 | l; y++; while (lit[l++] !== 10) if (l >= lit.length) return false; } else { yo[i] = y; y += k; } }
  }
  Object.assign(t, { q, h, y, l, o, w, c1 }); return true;
}

function* decode(u8) {
  let p = 0; const u32 = () => (u8[p++] | (u8[p++] << 8) | (u8[p++] << 16) | (u8[p++] << 24)) >>> 0;
  if (u32() !== MAGIC) throw new Error(u8[0] === 60 ? 'モデルではなく HTML が返りました。モデルの URL を確かめてください' : u8[0] === 0x1f && u8[1] === 0x8b ? 'gzip のままのモデルは load() に渡すか、展開してから渡してください' : 'sourubi-lite のモデルではありません');
  // 検査値で、途中で切れたモデルや一部が変わったモデルを見つける
  const bad = () => { throw new Error(BROKEN); }, sum = u32(); if (u8.length < 36) bad(); if (u8.byteOffset & 3) u8 = u8.slice();
  const all = new Uint32Array(u8.buffer, u8.byteOffset + 8, u8.length - 8 >> 2); let h32 = 0x811c9dc5; for (let i = 0; i < all.length; i += 65536, yield) h32 = checksum(all, i, Math.min(all.length, i + 65536), h32);
  if (u8.length & 3) { const end = new Uint8Array(4); end.set(u8.subarray(u8.length & ~3)); h32 = checksum(new Uint32Array(end.buffer), 0, 1, h32); }
  if (h32 >>> 0 !== sum) bad();
  const n = u32(), K = u32(), bos = u32(), nChars = u32(), nYomi = u32(), H = u32(), S = [];
  for (let c = u32(); c--; ) { const l = u32(); if (!(p + l <= u8.length)) bad(); S.push(u8.subarray(p, p + l)); p += l; }
  if (p !== u8.length || S.length !== 19 || S[0].length !== n || S[12].length !== K * K || bos >= K) bad();
  const [, len, , , , , , yomi, lit, ktab, chars, typeTab, conHi, conLo, unk, kanji, flag, ctxGap, ctxVal] = S;
  const u16 = (b) => { const a = new Uint16Array(b.length >> 1); for (let i = 0; i < a.length; i++) a[i] = b[2 * i] | (b[2 * i + 1] << 8); return a; };
  const str = (a) => { let s = ''; for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode.apply(null, a.subarray(i, i + 4096)); return s; };
  const C = u16(chars), kana = new Uint8Array(ktab), kIdx = new Uint16Array(65536), kanaAt = readings(kana, u16(kanji), kIdx); yield;
  const t = {
    // 語ごとの表: info 長さ（8ビット）と活用の型（12ビット）と費用（8ビット）と手がかりの有無（1ビット）、yo 読みの位置、third 3字目（2字までの語は 0）、4字目から先は text[off + 3] から並ぶ
    info: new Uint32Array(n), yo: new Uint32Array(n), third: new Uint16Array(n), off: new Uint32Array(n), text: new Uint16Array(nChars),
    // 先頭2字の索引: first[1字目] から first[1字目 + 1] までが2字目の一覧で、second が2字目（1字だけの語は 0）、at がその先頭の語
    first: new Uint32Array(65537), second: new Uint16Array(n), at: new Uint32Array(n + 1),
    // 復元の途中の状態: word 今の語、ks[k] 先頭 k 字の中の漢字の数、isK 字の番号ごとの漢字の印、ほかは各表の読み書きの位置
    C, isK: Uint8Array.from(C, (c) => kIdx[c] ? 1 : 0), word: new Uint16Array(256), ks: new Uint8Array(257), q: 0, h: 0, y: 0, l: 0, o: 3, w: 0, c1: 0,
  };
  for (let i = 0; i < n; i += 1024, yield) if (!words(S, t, i, Math.min(n, i + 1024))) bad();
  const { info, yo, third, off, first, w } = t; let empty = 0; while (empty < n && !len[empty]) empty++; t.at[w] = n; first.fill(w, t.c1);
  for (let r = 0, i = -1; r < flag.length; r += 2) { i += 1 + (flag[r] | flag[r + 1] << 8); info[i] |= 1 << 28; } yield;
  const con = new Int16Array(K * K); for (let i = 0, a = 0; a < K; a++) for (let b = 0; b < K; b++, i++) con[b * K + a] = conHi[i] << 8 | conLo[i]; // [次の語の分類][前の語の分類]
  const ctx = new Int8Array(H); for (let i = 0, at = 0, g = 0; i < ctxVal.length; i++) { let d = 0, x; do { x = ctxGap[g++]; d += x; } while (x === 255); at += d; ctx[at] = ctxVal[i] - 128; }
  yield;
  // 活用の型: 型と語尾の番号から、form（活用形）の範囲を引けるようにする。語尾の番号 0 は語尾なし
  const types = str(u16(typeTab)).split('\n').map((t) => t.split(';').map((f) => f.split(','))), suffix = [...new Set(['', ...types.flat().map((f) => f[0])])], nS = suffix.length, T = types.length; if (T > 4096) bad();
  const formAt = new Uint16Array(T * nS + 1), form = [], simple = new Int16Array(T).fill(-1), simpleOff = new Int32Array(T), ids = new Map(suffix.map((x, k) => [x, k])); let most = 0;
  types.forEach((t, i) => {
    const f = t.map(([a, b, c, d]) => ({ k: ids.get(a), b, cls: +c, off: d * 100 })).sort((x, y) => x.k - y.k); let j = 0;
    for (let k = 0; k < nS; k++) { const from = formAt[i * nS + k] = form.length; while (j < f.length && f[j].k === k) form.push(f[j++]); most = Math.max(most, form.length - from); }
    if (f.length === 1 && !f[0].k && !f[0].b) { simple[i] = f[0].cls; simpleOff[i] = f[0].off; }
  }); formAt[T * nS] = form.length;
  // 語尾の木: 節の番号は語尾の番号と同じで、語尾にならない途中の節は nS 以上
  const sufLen = Uint8Array.from(suffix, (x) => x.length), sufMax = Math.max(...sufLen) + 1; for (const x of suffix) for (let k = 1; k < x.length; k++) if (!ids.has(x.slice(0, k))) ids.set(x.slice(0, k), ids.size);
  const sufNext = new Uint16Array(ids.size * 96); for (const [x, k] of ids) if (x) sufNext[ids.get(x.slice(0, -1)) * 96 + x.charCodeAt(x.length - 1) - 0x3040] = k;
  const U = JSON.parse(str(u16(unk))), common = new Uint8Array(K); for (const x of U.common ?? []) common[x] = 1;
  for (let k = 0; k < 9; k++) U[k].cost = Int32Array.from(U[k].w.flat()); // [分類, 費用, 分類, 費用, …]
  return { K, bos, H, info, yo, third, off, text: t.text.slice(0, t.o), first, second: t.second.slice(0, w), at: t.at.slice(0, w + 1), empty, con, ctx, nS, formAt, form, formCls: Uint16Array.from(form, (f) => f.cls), formOff: Int32Array.from(form, (f) => f.off), simple, simpleOff, most: most * (sufMax + 1), sufLen, sufMax, sufNext, kana, kanaAt, kIdx, yomi: new Uint8Array(yomi), lit: new Uint8Array(lit), common, unk: U };
}

/** 語と前後の文字から作った値を混ぜて、手がかりの番号にする。 */
const mix = (h) => { h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return h ^ h >>> 13; };
const FEATURE = [1, 2, 3, 4, 5, 6].map((k) => Math.imul(k + 1, 0x85ebca6b)), hashA = (a) => Math.imul(a + 7, 0xc2b2ae35), hashB = (b) => Math.imul(b + 13, 0x27d4eb2f);
const [F1, F2, F3, F4, F5, F6] = [FEATURE[0] ^ hashB(0), FEATURE[1] ^ hashB(0), ...FEATURE.slice(2)];

/** 昇順の a の l 以上 h 未満から、x 以上になる最初の位置を探す（なければ h）。 */
const search = (a, l, h, x) => { while (l < h) { const k = (l + h) >> 1; if (a[k] < x) l = k + 1; else h = k; } return l; };

const isEnd = (c) => c === 0x3002 || c === 0xff01 || c === 0xff1f || c === 10;
/** 長い文を、句点や改行で区切り、区切りの終わりの位置を返す。区切りがなければ約400字ごとに、読点や空白などの後ろで分ける。 */
function* pieces(s) {
  for (let i = 0; i < s.length; ) {
    let e = i; const z = Math.min(s.length, i + 400); while (e < z && !isEnd(s.charCodeAt(e))) e++;
    if (e < z) { const y = Math.min(s.length, e + 100); while (e < y && isEnd(s.charCodeAt(e))) e++; }
    else if (e < s.length) { let k = e; const inNumber = (k) => ',.，． '.includes(s[k - 1]) && isDigit(s.charCodeAt(k - 2)); while (k > i + 200 && (!'、，．,. 　)）」』】:：;；\t'.includes(s[k - 1]) || inNumber(k))) k--; if (k === i + 200) { k = e; while (k > i + 200 && !((isKanji(s.charCodeAt(k)) || isDigit(s.charCodeAt(k))) && s.charCodeAt(k - 1) >= 0x3041 && s.charCodeAt(k - 1) <= 0x3096)) k--; } if (k > i + 200) e = k; }
    yield e; i = e;
  }
}

export class Sourubi {
  constructor(m) {
    this.m = m; this.split = new Map(); this.rule = []; this.touched = 0; this.hit = Array.from({ length: m.empty }, (_, r) => r); // 長さ0の語幹（する、など）は、どの位置でも候補になる
    this.nodeCap = this.slotCap = 0; this.growNodes(4096); this.growSlots(4096); this.room(512);
    for (const k of ['uT', 'uC', 'uV', 'bT', 'bP', 'bS']) this[k] = new Int32Array(m.K);
    /** i から始まる、よく使う品詞の語（2字目以降の漢字で終わる）のうち、最も長いものの長さ */
    this.wordLen = (i) => { let z = 0; if (i < this.n && isKanji(this.c[i])) for (let h = 0, H = this.find(i); h < H; h++) { const x = m.info[this.hit[h]], k = m.simple[x >> 8 & 4095]; if (k >= 0 && m.common[k]) { const d = x & 255; let j = i + d - 1; while (j > i && isKanji(this.c[j])) j--; if (j === i) z = d; } } return z; };
    this.has = (i, l) => { for (let h = 0, H = this.find(i); h < H; h++) { const x = m.info[this.hit[h]]; if ((x & 255) === l && m.simple[x >> 8 & 4095] >= 0) return true; } return false; };
  }
  /** 名前の表を長さ n に作り直し、中身を引き継ぐ。 */
  grow(names, n) { for (const k of names) { const a = new Int32Array(n); if (this[k]) a.set(this[k]); this[k] = a; } return n; }
  /** 候補の表: nE 終わりの位置、nC 分類、nW 費用、nR 語の番号（-1 未知の語、-2 数の規則）、nF 活用形か規則の番号、nP 前の候補 */
  growNodes(n) { this.nodeCap = this.grow(['nE', 'nC', 'nW', 'nR', 'nF', 'nP'], n); }
  /** 「終わりの位置と分類」ごとの表: nT 最もよい候補の費用の合計、sV その候補の番号、sC 分類、nN 同じ位置で終わる次の行。行の番号は 1 から始まる */
  growSlots(n) { this.slotCap = this.grow(['nT', 'nN', 'sV', 'sC'], n); }
  /** 文字ごとの表: c 文字、cl 種類、begin 最初の候補、one と two は index、suf と sufN は活用語尾、head はそこで終わる候補の行、slotOf は「終わりの位置と分類」から行を引く表 */
  room(n) { this.len = n; this.c = new Uint16Array(n); this.cl = new Uint8Array(n); this.begin = new Int32Array(n); this.one = new Int32Array(2 * n); this.two = new Int32Array(2 * n); this.suf = new Uint16Array(n * this.m.sufMax); this.sufN = new Uint8Array(n); this.head = new Int32Array(n); this.slotOf = new Uint16Array(n * this.m.K); }

  /** 位置ごとに、1字の語の範囲 one と、先頭2字が一致する語の範囲 two を調べる。全部の位置をまとめて行うと、メモリの読み込みを待つ時間が重なって短くなる。 */
  index(n) {
    const { first, second, at, third, info } = this.m, { c, one, two } = this; for (let i = 0; i < n; i++) { const x = c[i]; one[2 * i] = first[x]; one[2 * i + 1] = first[x + 1]; }
    for (let i = 0; i < n; i++) {
      let l = one[2 * i], a = 0, b = 0, p = 0, q = 0; const h = one[2 * i + 1], x = c[i + 1];
      if (l < h) { if (!second[l]) { a = at[l++]; b = at[l]; } if (l < h) { l = search(second, l, h, x); if (l < h && second[l] === x) { p = at[l]; q = at[l + 1]; } } }
      one[2 * i] = a; one[2 * i + 1] = b; two[2 * i] = p; two[2 * i + 1] = q;
    }
    // 語の情報の先頭も、ここでまとめて読んでおく（合計は使わないが、残しておかないと読み込みごと省かれる）
    let t = 0; for (let i = 0; i < 2 * n; i += 2) t += info[one[i]] + info[two[i]] + third[two[i]]; this.touched = t;
  }
  /** 位置 i から始まる辞書の語を、短い順に hit に入れて数を返す。長さ0の語幹は初めから入っている。c の末尾の 0 は、どの語とも一致しない。 */
  find(i) {
    const { third, off, text, info } = this.m, { c, hit, one, two } = this; let z = this.m.empty, h = 0;
    for (let r = one[2 * i], e = one[2 * i + 1]; r < e; r++) hit[z++] = r;
    let a = two[2 * i], b = two[2 * i + 1]; while (a < b && !third[a]) hit[z++] = a++;
    if (a === b) return z; const x2 = c[i + 2]; a = h = search(third, a, b, x2); while (h < b && third[h] === x2) h++; b = h;
    for (let d = 3; ; d++) {
      while (a < b && (info[a] & 255) === d) hit[z++] = a++;
      if (a === b) return z; const x = c[i + d]; while (a < b && text[off[a] + d] < x) a++; for (h = a; h < b && text[off[h] + d] === x; ) h++; b = h;
    }
  }
  /** 前後の文字から求める補正。学習で手がかりが付いた語だけに使う。 */
  bias(r, i, e) {
    const { c, cl } = this, x = this.m.ctx, k = this.m.H - 1, p1 = i ? c[i - 1] : 0, p2 = i > 1 ? c[i - 2] : 0, q1 = c[e], q2 = c[e + 1], R = Math.imul(r + 1, 0x9e3779b1), P = R ^ hashA(p1), Q = R ^ hashA(q1);
    return 8 * (x[mix(P ^ F1) & k] + x[mix(Q ^ F2) & k] + x[mix(P ^ F3 ^ hashB(p2)) & k] + x[mix(Q ^ F4 ^ hashB(q2)) & k] + x[mix(R ^ F5 ^ hashA(i ? cl[i - 1] >> 4 & 7 : 0) ^ hashB(cl[e] >> 4 & 7)) & k] + x[mix(P ^ F6 ^ hashB(q1)) & k]);
  }
  /** 区間の中の語をすべて挙げる。候補は開始位置ごとに連続して並ぶ。 */
  lattice(s) {
    const m = this.m, n = s.length; if (n + 2 > this.len) this.room(2 * n);
    const { info, simple, simpleOff, sufMax, sufNext, nS, formAt, formCls, formOff, sufLen, most, unk } = m, { c, cl, begin, suf, sufN, hit, nE, nC, nW, nR, nF, nodeCap } = this;
    for (let i = 0; i < n; i++) cl[i] = kindOfChar(c[i] = s.charCodeAt(i)); c[n] = c[n + 1] = cl[n] = 0; this.n = n; this.rule.length = 0;
    // 位置ごとに、そこから始まる活用語尾の番号を調べる。先頭の 0 は語尾なし
    for (let i = 0; i <= n; i++) { let k = i * sufMax; suf[k++] = 0; for (let p = i, t = 0, x; (x = c[p] - 0x3040) >= 0 && x < 96 && (t = sufNext[t * 96 + x]); p++) if (t < nS) suf[k++] = t; sufN[i] = k - i * sufMax; }
    this.index(n); let N = 0, same = 0;
    for (let i = 0; i < n; i++) {
      const from = begin[i] = N, H = this.find(i); if (N + H * most + 99 > nodeCap) { this.growNodes(2 * nodeCap); return this.lattice(s); }
      for (let h = 0; h < H; h++) {
        const r = hit[h], x = info[r], e = i + (x & 255), t = x >> 8 & 4095, co = (x >> 20 & 255) * 100 - 4000, flag = x >> 28, cls = simple[t];
        if (cls >= 0) { nE[N] = e; nC[N] = cls; nW[N] = co + simpleOff[t] + (flag ? this.bias(r, i, e) : 0); nR[N] = r; nF[N++] = -1; continue; }
        // 活用する語には、続く文字に合う語尾を付ける
        for (let j = e * sufMax + (e > i ? 0 : 1), z = e * sufMax + sufN[e]; j < z; j++) {
          const k = suf[j], b = formAt[t * nS + k + 1]; let f = formAt[t * nS + k]; if (f === b) continue;
          const y = e + sufLen[k], w = co + (flag ? this.bias(r, i, y) : 0); for (; f < b; f++) { nE[N] = y; nC[N] = formCls[f]; nW[N] = w + formOff[f]; nR[N] = r; nF[N++] = f; }
        }
      }
      const y = (cl[i] & 15) - 1, z = i ? (cl[i - 1] & 15) - 1 : 0;
      if (y === 4 || y === 8 || z === 4 || z === 8 || (z === 1 && i > 1 && (cl[i - 2] & 15) === 5) || (y === 2 && RULED.has(c[i])))
        for (const [l, t] of numbersAt(s, i, this.wordLen, this.has)) { nE[N] = i + l; nC[N] = unk.counter; nW[N] = -4000 - 1500 * l; nR[N] = -2; nF[N++] = this.rule.push(t) - 1; }
      // 未知の語: 同じ種類の文字が続く全体と、先頭からの len 字まで
      const u = unk[y], cost = u.cost; if (N > from && !u.invoke) continue;
      if (i >= same) { same = i + 1; while (same < n && (cl[same] & 15) - 1 === y) same++; }
      for (let l = u.group ? 0 : 1, z = u.group ? u.len : u.len || 1; l <= z && i + l <= same; l++) { if (u.group && i + l === same) continue; for (let k = 0; k < cost.length; k += 2) { nE[N] = l ? i + l : same; nC[N] = cost[k]; nW[N] = cost[k + 1]; nR[N] = nF[N++] = -1; } }
    }
    begin[n] = N; return { begin, N, n };
  }
  /** 位置 i で終わる候補のうち、row の分類につないだ費用が同じ b になるものから、最後に候補が加わった分類を選ぶ。 */
  latest({ begin }, i, row, b) {
    const { con, K } = this.m; for (let j = i - 1; j >= 0; j--) if (!j || this.head[j]) for (let v = begin[j + 1] - 1; v >= begin[j]; v--) if (this.nE[v] === i) { const c = this.nC[v], k = this.slotOf[i * K + c]; if (this.nT[k] + con[row + c] === b) return this.sV[k]; }
  }
  /** 候補を前から順につなぎ、費用の合計が最も小さい並びを求める。 */
  best(s) {
    const L = this.lattice(s), { begin, N, n } = L, { con, K, bos } = this.m; if (N >= this.slotCap) this.growSlots(2 * N);
    const { nE, nC, nW, nP, nT, nN, sV, sC, slotOf, head, uT, uC, uV, bT, bP, bS } = this; let slots = 0; slotOf.fill(0, 0, (n + 1) * K); head.fill(0, 0, n + 1); bS.fill(-1);
    for (let i = 0; ; i++) {
      let U = 0; if (!i) { uT[0] = 0; uC[0] = bos; uV[0] = -1; U = 1; } // i で終わる候補を u に並べる
      for (let k = head[i]; k; k = nN[k]) { uT[U] = nT[k]; uC[U] = sC[k]; uV[U++] = sV[k]; }
      if (i === n) { let b = BIG, v = -1; for (let k = 0; k < U; k++) { const x = uT[k] + con[bos * K + uC[k]]; if (x < b || (x === b && uV[k] > v)) { b = x; v = uV[k]; } } L.path = []; for (; v >= 0; v = nP[v]) L.path.push(v); L.path.reverse(); return L; }
      if (!U) continue; // どの語もここで終わらない
      for (let v = begin[i], z = begin[i + 1]; v < z; v++) {
        const c = nC[v], row = c * K;
        // 前の候補は、語の分類ごとに1回だけ探す。予測しにくい分岐を避けるため、大小の比較は符号のビットで行う（less は小さいとき -1、ほかは 0）
        if (bS[c] !== i) {
          // tie は、最も小さい費用の候補がほかにもあると 0 以外になる
          let b = uT[0] + con[row + uC[0]] | 0, p = 0, tie = 0; for (let k = 1; k < U; k++) { const d = uT[k] + con[row + uC[k]] - b | 0, less = d >> 31; b = b + (d & less) | 0; p ^= (p ^ k) & less; tie = tie & ~less | ((d | -d) >> 31) + 1; }
          bS[c] = i; bT[c] = b; bP[c] = tie ? this.latest(L, i, row, b) : uV[p];
        }
        const t = bT[c] + nW[v], e = nE[v], at = e * K + c; nP[v] = bP[c]; let k = slotOf[at];
        if (!k) { slotOf[at] = k = ++slots; nN[k] = head[e]; head[e] = k; sC[k] = c; nT[k] = t; sV[k] = v; } else if (t < nT[k] || (t === nT[k] && e === n)) { nT[k] = t; sV[k] = v; }
      }
    }
  }
  /** y に、漢字の k 番目の読みを足す。 */
  say(y, k) { const { kana, kanaAt } = this.m; for (let p = kanaAt[k]; kana[p] >= 64; p++) y += KANA[kana[p]]; return y; }
  /** 語の読み（ひらがな）。r は語の番号（-1 未知の語、-2 数の規則）、f は活用形か規則の番号、i は語の始まりの位置。読めない語は null。 */
  reading(r, f, i) {
    const m = this.m; if (r === -2) return this.rule[f]; if (r < 0) return null;
    let y = '', p = m.yo[r];
    if (p & 0x80000000) { for (p &= 0x7fffffff; m.lit[p] !== 10; p++) y += KANA[m.lit[p]]; }
    else for (const e = i + (m.info[r] & 255); i < e; i++) { const c = this.c[i], k = m.kIdx[c]; y = k ? this.say(y, k - 1 + m.yomi[p++]) : y + String.fromCharCode(c >= 0x30a1 && c <= 0x30f4 ? c - 0x60 : c); }
    return f < 0 ? y : y + m.form[f].b;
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
    const o = []; for (let i = 0; i < w.length; i++) { const c = w.charCodeAt(i), k = isKanji(c) && c !== 0x30f5 && c !== 0x30f6 && this.m.kIdx[c], d = k && this.say('', k - 1); o.push(d ? [w[i], d, true] : [w[i]]); } return o;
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
    const out = []; let from = 0, base = 0; // from から先は、まだ out に入れていない
    const push = (a, x) => { if (from < a) out.push({ text: s.slice(from, a) }); out.push(x); from = a + x.text.length; };
    for (const end of pieces(s)) {
      const c = s.slice(base, end); if (!hasKanji(c)) { base = end; continue; }
      const L = this.best(c), post = want ? this.posterior(L, c) : null, cl = this.cl; let i = 0;
      for (const v of L.path) {
        const e = this.nE[v]; let k = i; while (k < e && cl[k] < KANJI) k++;
        const w = k < e ? c.slice(i, e) : ''; let a = i; i = e; if (!w || w === '々' || w === 'ヵ' || w === 'ヶ') continue;
        for (const [t, y, guess] of this.parts(w, this.reading(this.nR[v], this.nF[v], a))) {
          if (y !== undefined) {
            if (!want) push(base + a, { text: t, ruby: y });
            else { const q = +(guess ? 0.1 : Math.min(1, post.get(a + ':' + y + ':' + t.length) ?? post.get(v) ?? 0)).toFixed(3); if (!(q < min)) push(base + a, show ? { text: t, ruby: y, confidence: q } : { text: t, ruby: y }); else if (show) push(base + a, { text: t, confidence: q }); }
          }
          a += t.length;
        }
      }
      base = end;
    }
    if (from < s.length) out.push({ text: s.slice(from) });
    return out;
  }
  /** 前向き・後ろ向き計算で、読みごとの確率を求める。 */
  posterior({ begin, N, n }, s) {
    const { con, K, bos } = this.m, { nE, nC, nW } = this, A = new Float64Array(N).fill(-Infinity), B = new Float64Array(N).fill(-Infinity), ends = Array.from({ length: n + 1 }, () => []);
    const lse = (a) => { let m = -Infinity; for (const x of a) if (x > m) m = x; if (m === -Infinity) return m; let t = 0; for (const x of a) t += Math.exp(x - m); return m + Math.log(t); };
    for (let i = 0; i < n; i++) for (let v = begin[i]; v < begin[i + 1]; v++) { A[v] = (i ? lse(ends[i].map((u) => A[u] - con[nC[v] * K + nC[u]] / SCALE)) : -con[nC[v] * K + bos] / SCALE) - nW[v] / SCALE; if (A[v] > -Infinity) ends[nE[v]].push(v); }
    const Z = lse(ends[n].map((u) => A[u] - con[bos * K + nC[u]] / SCALE)), post = new Map();
    for (let i = n; i > 0; i--) for (const u of ends[i]) { if (i === n) B[u] = -con[bos * K + nC[u]] / SCALE; else { const a = []; for (let v = begin[i]; v < begin[i + 1]; v++) if (B[v] > -Infinity) a.push(B[v] - nW[v] / SCALE - con[nC[v] * K + nC[u]] / SCALE); B[u] = lse(a); } }
    for (let i = 0; i < n; i++) for (let v = begin[i]; v < begin[i + 1]; v++) { const p = Math.exp(A[v] + B[v] - Z); if (!(p > 1e-4)) continue; post.set(v, p); if (this.nR[v] === -1) continue; const y = this.reading(this.nR[v], this.nF[v], i); let a = i; for (const [t, r] of this.parts(s.slice(i, nE[v]), y)) { if (r !== undefined) { const k = a + ':' + r + ':' + t.length; post.set(k, (post.get(k) ?? 0) + p); } a += t.length; } }
    return post;
  }
}
