// 学習と書き出しに使う辞書を組み立てる。IPADIC + SudachiDict からの補充 + 数の読み。
import { readFileSync } from 'node:fs';
import { KANJI, toHira, loadRohan } from '../eval/lib.mjs';
import { loadEntries, loadMatrix, loadUnknown } from './ipadic.mjs';
import { makeReference } from './lattice.mjs';
import { clusterMatrix, foldInflection, expand, isKanjiWord } from './compact.mjs';
import { applyFixes, addPins } from './fixes.mjs';
const K1 = new RegExp(`^${KANJI}+$`);

/** 漢数字＋助数詞。音の変化を含む読みを作る。 */
export function numberWords() {
  const D = { 一: 'いち', 二: 'に', 三: 'さん', 四: 'よん', 五: 'ご', 六: 'ろく', 七: 'なな', 八: 'はち', 九: 'きゅう', 十: 'じゅう', 百: 'ひゃく', 千: 'せん', 何: 'なん', 数: 'すう' };
  const soku = { 一: 'いっ', 六: 'ろっ', 八: 'はっ', 十: 'じゅっ', 百: 'ひゃっ' };
  const out = [], put = (s, y) => out.push([s, y]);
  const row = (c, base, { k = 'いちろくはちじゅうひゃく', pa, ba, only } = {}) => {
    for (const n of Object.keys(D)) {
      if (only && !only.includes(n)) continue;
      let h = D[n], t = base;
      if (soku[n] && (pa || !(n === '六' || n === '百') || /^[か-こ]/.test(base))) { h = soku[n]; if (pa) t = pa; }
      if ((n === '三' || n === '何' || n === '千') && ba) t = ba;
      if ((n === '四' || n === '数') && ba && pa && t === base && false) t = pa;
      put(n + c, h + t);
    }
  };
  row('本', 'ほん', { pa: 'ぽん', ba: 'ぼん' }); row('匹', 'ひき', { pa: 'ぴき', ba: 'びき' }); row('杯', 'はい', { pa: 'ぱい', ba: 'ばい' });
  row('票', 'ひょう', { pa: 'ぴょう', ba: 'びょう' }); row('分', 'ふん', { pa: 'ぷん', ba: 'ぷん' }); row('歩', 'ほ', { pa: 'ぽ', ba: 'ぽ' }); row('発', 'はつ', { pa: 'ぱつ', ba: 'ぱつ' });
  row('泊', 'はく', { pa: 'ぱく', ba: 'ぱく' }); row('拍', 'はく', { pa: 'ぱく', ba: 'ぱく' }); row('遍', 'へん', { pa: 'ぺん', ba: 'べん' });
  row('回', 'かい'); row('個', 'こ'); row('階', 'かい', { ba: 'がい' }); row('軒', 'けん', { ba: 'げん' }); row('件', 'けん'); row('曲', 'きょく'); row('ヶ月', 'かげつ'); row('カ月', 'かげつ'); row('か月', 'かげつ'); row('カ所', 'かしょ'); row('ヶ所', 'かしょ');
  row('冊', 'さつ'); row('歳', 'さい'); row('才', 'さい'); row('足', 'そく', { ba: 'ぞく' }); row('隻', 'せき'); row('線', 'せん'); row('章', 'しょう'); row('種類', 'しゅるい'); row('周', 'しゅう'); row('週間', 'しゅうかん'); row('点', 'てん'); row('頭', 'とう'); row('着', 'ちゃく'); row('通', 'つう'); row('滴', 'てき'); row('体', 'たい');
  // 読みが一つに決まる特別な形
  for (const [s, y] of Object.entries({ 一人: 'ひとり', 二人: 'ふたり', 三人: 'さんにん', 四人: 'よにん', 七人: 'しちにん', 九人: 'きゅうにん', 何人: 'なんにん', 数人: 'すうにん', 二日: 'ふつか', 三日: 'みっか', 四日: 'よっか', 五日: 'いつか', 六日: 'むいか', 七日: 'なのか', 八日: 'ようか', 九日: 'ここのか', 十日: 'とおか', 二十日: 'はつか', 十四日: 'じゅうよっか', 二十四日: 'にじゅうよっか', 二十歳: 'はたち', 四年: 'よねん', 四時: 'よじ', 七時: 'しちじ', 九時: 'くじ', 四月: 'しがつ', 七月: 'しちがつ', 九月: 'くがつ',
    三百: 'さんびゃく', 六百: 'ろっぴゃく', 八百: 'はっぴゃく', 何百: 'なんびゃく', 数百: 'すうひゃく', 三千: 'さんぜん', 八千: 'はっせん', 何千: 'なんぜん', 一千: 'いっせん', 一兆: 'いっちょう', 八兆: 'はっちょう', 十兆: 'じゅっちょう', 四票: 'よんひょう', 一手: 'いって', 一切: 'いっさい' })) put(s, y);
  return out.map(([s, y]) => ({ s, y }));
}

const cls0 = (entries, pos, form) => [...new Set(entries.filter((e) => e.pos[0] === pos && e.pos[5] === form).map((e) => e.left))];
export function buildLexicon({ k = 128, sudachi = true, limit = Infinity } = {}) {
  let entries = loadEntries(); const matrix0 = loadMatrix(), unknown = loadUnknown(), K = new RegExp(KANJI);
  entries = entries.filter((e) => !(e.pos[0] === '名詞' && /^[ァ-ヴー・]{2,}$/.test(e.surface)) && (e.pos[1] !== '固有名詞' || isKanjiWord(e.surface)) && !K.test(e.yomi));
  // 漢字だけの語幹で終わる口語の形（「分かんない」の「分か」にあたる「分」など）は、1字の名詞とぶつかるので使わない
  entries = entries.filter((e) => !(e.pos[5] === '体言接続特殊２' && K1.test(e.surface)));
  const idOf = (...p) => { const c = {}; for (const e of entries) if (p.every((x, i) => x === undefined || e.pos[i] === x)) c[e.left] = (c[e.left] ?? 0) + 1; return +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; };
  const id = { 一般: idOf('名詞', '一般'), サ変: idOf('名詞', 'サ変接続'), 形状: idOf('名詞', '形容動詞語幹'), 副詞可能: idOf('名詞', '副詞可能'), 姓: idOf('名詞', '固有名詞', '人名', '姓'), 名: idOf('名詞', '固有名詞', '人名', '名'), 地名: idOf('名詞', '固有名詞', '地域', '一般'), 固有: idOf('名詞', '固有名詞', '一般'), 副詞: idOf('副詞', '一般'), 接尾: idOf('名詞', '接尾', '一般'), 地域接尾: idOf('名詞', '接尾', '地域'), 数: idOf('名詞', '数') };
  const w = new Float64Array(matrix0.L).fill(0.2); for (const e of entries) w[e.left] += 0.02;
  const ref0 = makeReference({ entries, matrix: matrix0, unknown }); for (const g of loadRohan('dev')) for (const t of ref0.tokenize(g.text)) w[t.left]++;
  const c = clusterMatrix(matrix0, k, w.map(Math.sqrt));
  const base = entries.map((e) => ({ ...e, left: c.of[e.left], right: c.of[e.left] }));
  for (const u of Object.values(unknown.unk)) for (const x of u) x.left = x.right = c.of[x.left];
  const lex = foldInflection(base, 100), cls = (n) => c.of[id[n]];
  const single = new Map(); lex.types.forEach((t, i) => { if (t.length === 1 && !t[0].a && !t[0].b) single.set(t[0].id, i); });
  const T = (n) => { if (!single.has(cls(n))) { single.set(cls(n), lex.types.length); lex.types.push([{ a: '', b: '', id: cls(n), off: 0 }]); } return single.get(cls(n)); };
  // 重複は、活用しない語と活用語の語幹を分けて調べる。語幹「聾（する）」があっても、名詞「聾（ろう）」は加える
  const kindOf = (t) => (lex.types[t].length === 1 && !lex.types[t][0].a ? '' : '~'), have = new Set(lex.records.map((r) => r.s + '\t' + r.y + kindOf(r.t))); let added = {};
  const add = (s, y, t, cost, tag) => { const q = s + '\t' + y + kindOf(t); if (have.has(q)) return; have.add(q); lex.records.push({ s, y, t, c: cost, src: tag }); added[tag] = (added[tag] ?? 0) + 1; };
  for (const { s, y } of numberWords()) add(s, y, T('一般'), 4000, 'number');
  // 「じゅう」と読む「中」など、辞書にない語
  for (const x of '日本中:にほんじゅう 国中:くにじゅう 学校中:がっこうじゅう 会社中:かいしゃじゅう 店中:みせじゅう 家中:いえじゅう 町中:まちじゅう 村中:むらじゅう 島中:しまじゅう 東京中:とうきょうじゅう 街中:まちじゅう そこら中:そこらじゅう 線引:せんび 長寿命:ちょうじゅみょう 中程度:ちゅうていど 月次:げつじ 八分咲:はちぶざ 五分咲:ごぶざ 七分袖:しちぶそで 二人掛:ふたりが 七三分:しちさんわ 四六時中:しろくじちゅう 四十七士:しじゅうしちし 二十四節気:にじゅうしせっき 百分率:ひゃくぶんりつ 四分音符:しぶおんぷ 一個人:いちこじん 一件落着:いっけんらくちゃく 四字熟語:よじじゅくご 千羽鶴:せんばづる 千本桜:せんぼんざくら 百日咳:ひゃくにちぜき 八百八町:はっぴゃくやちょう 七転八倒:しちてんばっとう 千里眼:せんりがん 万国旗:ばんこっき 第一子:だいいっし 第二子:だいにし 第三子:だいさんし 何分間:なんぷんかん 三日三晩:みっかみばん 四畳半:よじょうはん'.split(' ')) add(...x.split(':'), T('一般'), 4500, 'extra');
  if (sudachi) {
    // 活用の型は、IPADIC で同じ行の語に最も多い型を使う
    const verbType = new Map(), votes = {};
    const lemma = new Map(); lex.records.forEach((r) => { for (const f of lex.types[r.t]) if (f.a) lemma.set(r.s + f.a + '\t' + r.y + f.b, r); });
    for (const e of entries) if ((e.pos[0] === '動詞' || e.pos[0] === '形容詞') && e.surface === e.base) { const r = lemma.get(e.surface + '\t' + toHira(e.yomi)); if (r) { const key = e.pos[4] + '|' + e.surface.slice(-1); ((votes[key] ??= {})[r.t] ??= 0); votes[key][r.t]++; } }
    for (const [key, v] of Object.entries(votes)) verbType.set(key, +Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]);
    const conj = (ct, last) => ct.startsWith('下一段') || ct.startsWith('上一段') ? '一段|る' : ({ '五段-カ行': '五段・カ行イ音便|く', '五段-ガ行': '五段・ガ行|ぐ', '五段-サ行': '五段・サ行|す', '五段-タ行': '五段・タ行|つ', '五段-ナ行': '五段・ナ行|ぬ', '五段-バ行': '五段・バ行|ぶ', '五段-マ行': '五段・マ行|む', '五段-ラ行': '五段・ラ行|る', '五段-ワア行': '五段・ワ行促音便|う' })[ct] ?? (ct === '形容詞' ? '形容詞・アウオ段|い' : null);
    const matrix = c.matrix, ref = makeReference({ entries: expand(lex), matrix, unknown }), cand = [], known = new Map();
    for (const l of readFileSync(new URL('../work/sudachi.tsv', import.meta.url), 'utf8').split('\n')) {
      if (!l) continue; const [s, kana, p0, p1, p2, p3, ct, best] = l.split('\t'), y = toHira(kana); (known.get(s) ?? known.set(s, new Set()).get(s)).add(y);
      if ((ct === '*' && have.has(s + '\t' + y)) || s === '々' || p0 === '記号' || p1 === '数詞' || !/^[ぁ-ゖー]+$/.test(y)) continue;
      const proper = p1 === '固有名詞'; if (proper && best !== '1') continue;
      if (proper && (s.length > 5 || !K1.test(s))) continue; // 長い地名は短い地名の組み合わせで読む
      const t = ref.tokenize(s), got = t.every((x) => x.yomi !== null) ? toHira(t.map((x) => x.yomi).join('')) : null;
      if (got === y) continue;
      if (p0 === '動詞' || p0 === '形容詞') {
        const key = conj(ct); if (!key || !verbType.has(key)) continue; const ty = verbType.get(key), f = lex.types[ty].find((q) => q.a && s.endsWith(q.a) && y.endsWith(q.b) && q.a === key.slice(-1)) ?? lex.types[ty].find((q) => q.a && s.endsWith(q.a) && y.endsWith(q.b));
        const stem = f && s.slice(0, -f.a.length);
        if (f && key.startsWith('一段') && K1.test(stem) && have.has(stem + '\t' + y.slice(0, -f.b.length))) continue; // 名詞「割当（わりあて）」に「て」が続く形を、動詞と取り違えないようにする
        if (f && s.length > f.a.length) cand.push([s.slice(0, -f.a.length), y.slice(0, -f.b.length), ty, 8500 - f.off + (best === '1' ? 0 : 3000), 'verb']); continue;
      }
      if (ct !== '*') continue;
      const n = p2 === '人名' ? (p3 === '名' ? '名' : '姓') : p2 === '地名' ? '地名' : proper ? '固有' : p0 === '副詞' ? '副詞' : p0 === '接尾辞' ? '接尾' : p0 === '形状詞' || p2 === '形状詞可能' ? '形状' : p2.startsWith('サ変') ? 'サ変' : p2 === '副詞可能' ? '副詞可能' : '一般';
      cand.push([s, y, T(n), (proper ? 7500 : 6200) - 300 * Math.min(3, s.length - 1) + (best === '1' ? 0 : 3000) + (s.length === 1 ? 4000 : 0), proper ? p2 || '固有' : 'word']);
    }
    for (const x of cand) if ((added[x[4]] ?? 0) < limit) add(...x);
    // 学習後のモデルが読み間違えた一般語（build/recheck.mjs で作る）
    for (const l of readFileSync(new URL('./hard-words.tsv', import.meta.url), 'utf8').split('\n')) { if (!l) continue; const [s, y, p2] = l.split('\t'); add(s, y, T(p2.startsWith('サ変') ? 'サ変' : p2 === '副詞可能' ? '副詞可能' : p2 === '形状詞可能' ? '形状' : '一般'), 6200 - 300 * Math.min(3, s.length - 1), 'hard');
      // SudachiDict にない読みが同じ表記にあって、そちらが優先されるときは、正しい読みの費用を下げる
      const same = lex.records.filter((r) => r.s === s && !kindOf(r.t)), wrong = same.filter((r) => r.y !== y && !known.get(s)?.has(r.y)); if (wrong.length) { const low = Math.min(...wrong.map((r) => r.c)) - 600; for (const r of same) if (r.y === y) r.c = Math.min(r.c, low); } }
  }
  // 「寒がる」の「寒」のような形容詞の語幹で文が終わることはない
  const garu = cls0(entries, '形容詞', 'ガル接続'); for (const g of garu) c.matrix.cost[c.of[g] * k + c.of[0]] += 6000;
  lex.records = applyFixes(lex.records, lex.types, T('一般'), { 接尾: T('接尾'), 地域接尾: T('地域接尾') });
  addPins(lex.records, lex.types, T('一般'), c.matrix, makeReference({ entries: expand(lex), matrix: c.matrix, unknown, bos: c.of[0] }));
  return { ...lex, matrix: c.matrix, unknown, k, added, bos: c.of[0], counter: c.of[idOf('名詞', '接尾', '助数詞')], common: [...new Set(['一般', 'サ変', '形状', '副詞可能'].map(cls))] };
}
