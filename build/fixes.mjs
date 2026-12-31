import { readFileSync } from 'node:fs';
// 辞書の誤りと、中立の文に付けると人を傷つける読みを直す。buildLexicon の最後に適用する。
// 元の辞書は、これらの読みを普通の読みより優先するか、同じ扱いにしている。
export const DROP = new Set(`聾 つんぼ|聾話 つんぼばなし|聾疳 つんぼかん|盲 めくら|盲 めしい|盲目 めくら|唖 おし|唖 おうし|欠唇 いぐち|傴僂 せむし|盲法師 めくらほうし|啞 おし|啞 おうし|癩 かったい|跛 びっこ|跛 ちんば|跛足 ちんば|躄 いざり|片端 かたわ|兎唇 みつくち|全 ちょん|小人 こども|狂牛病 きょきょうぎゅうびょう`.split('|').map((x) => x.replace(' ', '\t')));
/** 必ず入れる語（表記、読み、費用）。同じ表記と読みがあれば、費用だけを下げる。 */
export const PUT = `聾 ろう 5600|聾話 ろうわ 5200|聾文化 ろうぶんか 4800|聾教育 ろうきょういく 4800|聾児 ろうじ 5200|盲 もう 5600|盲ろう もうろう 5200|唖 あ 6800|啞 あ 6800|癩 らい 5600|跛 は 6800|跛足 はそく 5600|躄 へき 6800|狂牛病 きょうぎゅうびょう 5200|日本海側 にほんかいがわ 4400|日本海溝 にほんかいこう 4400|日本海運 にほんかいうん 4400|日本海上 にほんかいじょう 4400|日本海軍 にほんかいぐん 4400|日本海流 にほんかいりゅう 4400|日本海域 にほんかいいき 4400|日本海沿岸 にほんかいえんがん 4400|日本海海戦 にほんかいかいせん 4400|日本海沖 にほんかいおき 4400|七三分け しちさんわけ 3200|八丈島 はちじょうじま 5200|桁の数 けたのかず 1200|何分 なんぷん 2800|股 また 4800|甕 かめ 5200|箕 み 5200|椴 とど 5200|皹 ひび 5200|暦 こよみ 5200|幽 ゆう 5600|金 かね 6700|小人 こびと 5200|小人 しょうにん 5600|傴僂 くる 5600|傴僂病 くるびょう 4800|仮名 かな 4400|尼 あま 5600|盲いる めしいる 4000|罰する ばっする 4000`.split('|').map((x) => x.split(' ')).map(([s, y, c]) => [s, y, +c]);
/** 前の語とつながる語（表記、読み、費用、種類）。「じん」は、国や地域の名前の後で選ばれやすくする。 */
export const SUFFIX = [['不足', 'ぶそく', 3600, '接尾'], ['日和', 'びより', 5400, '接尾'], ['人', 'じん', 9000, '地域接尾']];
/** 読みが1つに決まる語（build/pins.txt）。活用しない語のうち、同じ表記の別の読みは辞書から外す。 */
export const PINS = new Map(readFileSync(new URL('./pins.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split(' ')).map(([s, y, c]) => [s, { y, c: c && +c }]));
/** 「日本」で始まる語は「にほん」を優先する。正式名が「にっぽん」の会社や団体は build/pins.txt に書く。 */
const NIPPON = new Set(['日本一', '日本晴', '日本晴れ', '日本武']);

export function applyFixes(records, types, general, suffix) {
  const wrong = (r) => r.s === '授け' && r.y === 'さづけ', bare = (r) => types[r.t].length === 1 && !types[r.t][0].a, out = records.filter((r) => !wrong(r) && !(DROP.has(r.s + '\t' + r.y) && bare(r)));
  for (const [s, y, c] of PUT) { const a = out.filter((r) => r.s === s && r.y === y && bare(r)); if (a.length) { for (const r of a) { r.c = Math.min(r.c, c); r.src = 'fix'; } } else out.push({ s, y, t: general, c, src: 'fix' }); }
  for (const [s, y, c, kind] of SUFFIX) { const a = out.find((r) => r.s === s && r.y === y && r.t === suffix[kind]); if (a) a.c = Math.min(a.c, c); else out.push({ s, y, t: suffix[kind], c, src: 'fix' }); }
  const at = new Map(); for (const r of out) if (r.s.startsWith('日本')) (at.get(r.s) ?? at.set(r.s, []).get(r.s)).push(r);
  for (const [s, a] of at) {
    if (NIPPON.has(s)) continue; const ho = a.filter((r) => r.y.startsWith('にほん')), po = a.filter((r) => r.y.startsWith('にっぽん')); if (!ho.length || !po.length) continue;
    const low = Math.min(...a.map((r) => r.c)); for (const r of ho) { r.c = Math.min(r.c, low); r.src = 'fix'; } for (const r of po) { r.c = Math.max(r.c, low + 6000); r.src = 'fix'; }
  }
  return out.filter((r) => !(PINS.has(r.s) && r.y !== PINS.get(r.s).y && bare(r)));
}
/**
 * 読みを固定する語を辞書に入れる。費用は、その語がないときに最も良い区切り方より少しだけ良くなる値にする。
 * 低くしすぎると、「当日中」を「当・日中」と区切るように、長い語の区切りが崩れる。
 */
export function addPins(records, types, general, matrix, ref) {
  const bare = (r) => types[r.t].length === 1 && !types[r.t][0].a, at = new Map(), { L, cost } = matrix, bos = ref.bos;
  for (const r of records) if (PINS.has(r.s) && bare(r)) (at.get(r.s) ?? at.set(r.s, []).get(r.s)).push(r);
  for (const [s, { y, c }] of PINS) {
    const t = ref.tokenize(s), right = t.map((x) => x.yomi ?? '').join('') === y, own = at.get(s) ?? [];
    if (right && t.length === 1 && c === undefined) continue; // 固定しなくても正しい1語
    const id = (own[0] ? types[own[0].t] : types[general])[0].id, want = c ?? Math.round((t.total - cost[bos * L + id] - cost[id * L + bos] - (right ? 300 : 1500)) / 100) * 100, v = Math.max(-3500, want);
    if (own.length) { own[0].c = Math.min(own[0].c, v); own[0].src = 'fix'; } else records.push({ s, y, t: general, c: v, src: 'fix' });
  }
  return records;
}
