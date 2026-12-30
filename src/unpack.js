// モデルのバイナリを読み、辞書の列に戻す。依存なし。形式は build/pack.mjs の書き出しと対になる。
const hira = (s) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export function unpack(u8) {
  let p = 0;
  const u32 = () => (u8[p++] | (u8[p++] << 8) | (u8[p++] << 16) | (u8[p++] << 24)) >>> 0;
  if (u32() !== 0x31425253) throw new Error('sourubi-lite のモデルではありません');
  const n = u32(), k = u32(), costStep = u32(), matStep = u32(), S = [];
  for (let c = u32(); c--; ) { const l = u32(); S.push(u8.subarray(p, p + l)); p += l; }
  const [lcp, len, hi, lo, type, typeHi, cost, yomi, lit, ktab, chars, typeTab, mat, unk] = S;
  const u16 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 2) s += String.fromCharCode(b[i] | (b[i + 1] << 8)); return s; };
  const kana = (b) => { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i] < 64 ? b[i] : b[i] - 64 + 0x3040); return s; };
  const C = u16(chars), yomiOf = new Map();
  // 漢字ごとの読みの表。漢字は chars の番号順に並ぶ
  const tab = kana(ktab).split(';'), kanji = u16(S[14]);
  for (let i = 0; i < kanji.length; i++) yomiOf.set(kanji[i], tab[i] ? tab[i].split(',') : []);
  const lits = kana(lit).split('\n');
  const types = u16(typeTab).split('\n').map((t) => t.split(';').map((f) => { const [a, b, id, off] = f.split(','); return { a, b, id: +id, off: off * costStep }; }));
  const records = new Array(n);
  let q = 0, h = 0, y = 0, l = 0, prev = '';
  for (let i = 0; i < n; i++) {
    let s = prev.slice(0, lcp[i]);
    for (let j = len[i]; j--; q++) s += C[(hi[q] << 8) | lo[q]];
    let t = type[i]; if (t === 255) { t += typeHi[h] | (typeHi[h + 1] << 8); h += 2; }
    let r = '';
    if (yomi[y] === 255 && hasKanji(s, yomiOf)) { r = lits[l++]; y++; }
    else for (const c of s) { const v = yomiOf.get(c); r += v ? v[yomi[y++]] : hira(c); }
    records[i] = { s, y: r, t, c: (cost[i] - 40) * costStep };
    prev = s;
  }
  const matrix = { R: k, L: k, cost: Float64Array.from(mat, (v) => (v - 128) * matStep) };
  return { records, types, matrix, unknownIds: JSON.parse(u16(unk)) };
}
function hasKanji(s, m) { for (const c of s) if (m.has(c)) return true; return false; }
