// 数と助数詞の読み。算用数字と漢数字の両方を扱う。
const T = new Map('月:がつ 年:ねん 年間:ねんかん 年度:ねんど 年代:ねんだい 年生:ねんせい 年目:ねんめ 円:えん 個:こ 回:かい 回目:かいめ 件:けん 位:い 倍:ばい 秒:びょう 秒間:びょうかん 時:じ 時間:じかん 時間目:じかんめ 週:しゅう 週間:しゅうかん 週目:しゅうめ 台:だい 枚:まい 名:めい 社:しゃ 歳:さい 才:さい 点:てん 種:しゅ 種類:しゅるい 行:ぎょう 行目:ぎょうめ 列:れつ 文字:もじ 字:じ 割:わり 度:ど 次元:じげん 冊:さつ 章:しょう 節:せつ 話:わ 巻:かん 号:ごう 号室:ごうしつ 番:ばん 番目:ばんめ 番地:ばんち 万:まん 万人:まんにん 億人:おくにん 億:おく 兆:ちょう 代:だい 世紀:せいき 世代:せだい 乗:じょう 桁:けた 組:くみ 校:こう 問:もん 言語:げんご 通:つう 通り:とおり 着:ちゃく 頭:とう 羽:わ 畳:じょう 坪:つぼ 弾:だん 条:じょう 項:こう 項目:こうもく 周:しゅう 周年:しゅうねん 段:だん 段階:だんかい 戦:せん 勝:しょう 試合:しあい 期:き 区:く 丁目:ちょうめ 株:かぶ 人前:にんまえ 名様:めいさま 色:しょく 学期:がっき 学年:がくねん 都市:とし 大学:だいがく 球:きゅう 両:りょう 門:もん 席:せき 部:ぶ 部屋:へや 店舗:てんぽ 作品:さくひん 曲:きょく 都:と 県:けん 市:し 町:ちょう 村:そん ヶ月:かげつ ヶ所:かしょ ヶ国:かこく ヶ国語:かこくご 拍子:びょうし 等:とう 級:きゅう 面:めん 箇所:かしょ 箇月:かげつ 点差:てんさ 対:たい 年度目:ねんどめ 種目:しゅもく 品目:ひんもく 番手:ばんて 作目:さくめ 作:さく 角形:かくけい 辺形:へんけい 里:り 割引:わりびき 割引き:わりびき 時頃:じごろ 年頃:ねんごろ 日頃:にちごろ 月頃:がつごろ 歳頃:さいごろ 分頃:ふんごろ 世紀頃:せいきごろ 時着:じちゃく 番組:ばんぐみ 年生存率:ねんせいぞんりつ 年間隔:ねんかんかく 日間隔:にちかんかく 時間隔:じかんかく 秒間隔:びょうかんかく 週間隔:しゅうかんかく 人組:にんぐみ 人目:にんめ 人分:にんぶん 人掛:にんが 人称:にんしょう 件目:けんめ 個目:こめ 度目:どめ 枚目:まいめ 台目:だいめ 歳児:さいじ 機:き 隻:せき 体:たい 組目:くみめ 店:てん 世帯:せたい 日目:にちめ'.split(' ').map((x) => x.split(':')));
// 音が変わる助数詞: [もとの形, 1・6・8・10・100 の後, 3 の後, 4 の後, 千・万の後]
const VAR = {
  本: ['ほん', 'ぽん', 'ぼん'], 匹: ['ひき', 'ぴき', 'びき'], 杯: ['はい', 'ぱい', 'ばい'], 票: ['ひょう', 'ぴょう', 'びょう'], 敗: ['はい', 'ぱい', 'ぱい'], 包: ['ほう', 'ぽう', 'ぽう', 'ほう'],
  分: ['ふん', 'ぷん', 'ぷん', 'ぷん'], 分間: ['ふんかん', 'ぷんかん', 'ぷんかん', 'ぷんかん'], 分間隔: ['ふんかんかく', 'ぷんかんかく', 'ぷんかんかく', 'ぷんかんかく'], 分着: ['ふんちゃく', 'ぷんちゃく', 'ぷんちゃく', 'ぷんちゃく'],
  歩: ['ほ', 'ぽ', 'ぽ', 'ほ'], 発: ['はつ', 'ぱつ', 'ぱつ', 'はつ'], 発目: ['はつめ', 'ぱつめ', 'ぱつめ', 'はつめ'], 泊: ['はく', 'ぱく', 'ぱく', 'はく'], 箱: ['はこ', 'ぱこ', 'ぱこ', 'はこ', 'はこ'], 版: ['はん', 'はん', 'はん'], 品: ['ひん', 'ぴん', 'ぴん', 'ひん', 'ひん'],
  本目: ['ほんめ', 'ぽんめ', 'ぼんめ'], 本立: ['ほんだ', 'ぽんだ', 'ぼんだ'], 本線: ['ほんせん', 'ぽんせん', 'ぼんせん'],
  階: ['かい', 'かい', 'がい', 'かい', 'かい'], 階建: ['かいだ', 'かいだ', 'がいだ', 'かいだ', 'かいだ'], 軒: ['けん', 'けん', 'げん', 'けん', 'けん'], 足: ['そく', 'そく', 'ぞく', 'そく', 'そく'],
  千: ['せん', 'せん', 'ぜん', 'せん', 'せん'], 百: ['ひゃく', 'ぴゃく', 'びゃく', 'ひゃく', 'ひゃく'],
};
const maxLen = Math.max(...[...T.keys(), ...Object.keys(VAR)].map((k) => k.length));
const DAY = { 1: 'ついたち', 2: 'ふつか', 3: 'みっか', 4: 'よっか', 5: 'いつか', 6: 'むいか', 7: 'なのか', 8: 'ようか', 9: 'ここのか', 10: 'とおか', 14: 'じゅうよっか', 20: 'はつか', 24: 'にじゅうよっか' };
const UNIT = { 百: 100, 千: 1000, 万: 1e4, 億: 1e8, 兆: 1e12 }, WEEK = { 月: 'げつ', 火: 'か', 水: 'すい', 木: 'もく', 金: 'きん', 土: 'ど', 日: 'にち' };
const isDig = (c) => (c >= 48 && c <= 57) || (c >= 0xff10 && c <= 0xff19), isKnum = (c) => c !== undefined && c !== '' && '一二三四五六七八九十百千万億'.includes(c);
const half = (s) => s.replace(/[０-９，．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
// 続く字がこれなら、より長い熟語が辞書にあっても助数詞として読む（3日前、5人組、10年頃 など）
const KEEP = /^(?:日(?:[間目前中後以分付朝夜夕昼午未深早当連発着締頃毎限]|程度)|月(?![曜額刊給謝報食面光例極])|人[目組前後分以中用程余弱強乗席掛増減連客制]|年|時(?!計)|円(?![周滑形柱盤卓弧錐])|分[間前後以程目弱強過着発頃咲袖丈毎経]|本[目以立入足指柱勝脚線組連締取]|[百千万億兆](?![貨科葉代合足能国歳全一般])|[秒点段枚台番周週歳才階軒件個倍行回度位名社杯匹冊泊歩票羽頭][目以弱強頃毎未超分上下]|[点秒番段枚台]前)/;
// 数の後の空白や見出しに続く動詞（手順1 行う、3 分ける など）
const VERB = /^(?:行[うっいわえお]|着[るてた]|組[むん]|分(?:け|かれ|かる|かり|かっ)|話[すせ]|足す|問[うわ]|乗[るりっせ]|割[るれ]|勝[つ]|通[るっす]|代わ|対[すし]|点[けく])/;

/** 数の末尾で決まる音の変化を選ぶ。 */
function vary(q, v) {
  if (v === 0) return q[0];
  const d = v % 10; if (d) return d === 3 ? q[2] : d === 1 || d === 6 || d === 8 ? q[1] : d === 4 ? q[3] ?? q[0] : q[0];
  return v % 1000 ? q[1] : q[4] ?? q[2];
}
/** 位置 e で終わる算用数字（桁区切り、小数、万・千などの単位を含む）。 */
function numberBefore(s, e) {
  const m = /((?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?)([百千万億兆]*)((?:[0-9]+[百千万億兆]+)*)$/.exec(half(s.slice(Math.max(0, e - 24), e))); if (!m) return null;
  let [t, n, u] = m, a = e - t.length; const units = u + m[3], dec = n.includes('.') && !units, plain = /^[0-9]+$/.test(t);
  let v = Number((dec ? n.slice(n.indexOf('.') + 1) : n).replace(/,/g, '')); if (units) { for (const c of u) v *= UNIT[c]; if (m[3]) v = UNIT[units[units.length - 1]]; }
  return { a, v, dec, units, plain, joined: a > 1 && /[.,:．，：]/.test(s[a - 1]) && isDig(s.charCodeAt(a - 2)) };
}
/** 算用数字の後の助数詞。[長さ, 読み, 数もまとめて読むか] */
function counter(s, i, n, wordLen) {
  const { a, v } = n, rest = s.slice(i, i + maxLen + 2), pre = s.slice(Math.max(0, a - 12), a), small = n.plain && !n.joined, digits = i - a;
  if (VERB.test(rest)) return null;
  const long = wordLen(i), blocked = (l) => long > l && !KEEP.test(rest);
  if (rest[0] === '日') {
    if (blocked(1) || rest[1] === '本') return null;
    if (v === 1 && small && /^日中(?![に国学央心級華古東部])/.test(rest) && !/月 ?$/.test(pre)) return [2, 'にちじゅう'];
    const day = small && digits <= 3 && DAY[v], span = /^日[間目]/.test(rest), range = /(?:^|[^0-9０-９])([0-9０-９])[、・〜～\-−~]$/.exec(pre);
    if (range && v < 10 && Number(half(range[1])) + 1 === v && rest[1] !== '目' && !/月 ?.{2}$/.test(pre)) return [1, 'にち'];
    if (v === 1) return !span && day && /月 ?$/.test(pre) ? [1, 'ついたち', true] : [1, 'にち'];
    return day ? v === 20 ? [1, 'はつか', true] : [1, 'か'] : [1, 'にち'];
  }
  if (rest[0] === '人' && small && (v === 1 || v === 2) && !/^人(?:前|称)/.test(rest) && !blocked(1)) { const h = v === 1 ? 'ひとり' : 'ふたり'; return rest[1] === '掛' ? [2, h + 'が', true] : [1, h, true]; }
  if (rest[0] === '人' && !/^人[前目組分称掛]/.test(rest)) return blocked(1) ? null : [1, 'にん'];
  if (/^人前後(?!ろ)/.test(rest)) return [3, 'にんぜんご'];
  if (rest[0] === '分') {
    if (/^分の[0-9０-９一二三四五六七八九十]/.test(rest)) return [1, 'ぶん'];
    if (/^分咲/.test(rest)) return [2, 'ぶざ'];
    if (/割$/.test(pre) || /^分(?:[0-9０-９]厘|袖|丈|目)/.test(rest) || (/度$/.test(pre) && v < 10 && small && !/[緯経角]/.test(pre))) return [1, 'ぶ'];
  }
  if (v === 1 && small && /^[年晩]中(?![に国学央心級華古東部])/.test(rest)) return [2, rest[0] === '年' ? 'ねんじゅう' : 'ばんじゅう'];
  for (let l = Math.min(maxLen, s.length - i); l; l--) {
    const k = rest.slice(0, l), q = VAR[k], y = q ? vary(q, v) : T.get(k.replace(/^[かカケヵ箇ヶ](?=[月所国])/, 'ヶ')); if (!y || (k === '包' && /[装囲括]/.test(rest[1])) || (/^割引/.test(k) && /^割引き続/.test(rest)) || (/着$/.test(k) && /[いくけかき]/.test(rest[l] ?? ''))) continue;
    if (blocked(l)) return null;
    return [l, k === '百' && /[本匹杯票分歩発泊回個階軒件]/.test(rest[1] ?? '') ? y.slice(0, -1) + 'っ' : y];
  }
  return null;
}

const ONES = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'], HUN = ['', 'ひゃく', 'にひゃく', 'さんびゃく', 'よんひゃく', 'ごひゃく', 'ろっぴゃく', 'ななひゃく', 'はっぴゃく', 'きゅうひゃく'], THO = ['', 'せん', 'にせん', 'さんぜん', 'よんせん', 'ごせん', 'ろくせん', 'ななせん', 'はっせん', 'きゅうせん'];
/** 漢数字の値。形が正しくなければ 0。 */
function kanjiValue(t) {
  const m = /^(?:([一二三四五六七八九十百千]+)億)?(?:([一二三四五六七八九十百千]+)万)?([一二三四五六七八九十百千]*)$/.exec(t); if (!m) return 0;
  const part = (x) => { if (!x) return 0; const p = /^(?:([二三四五六七八九]?)千)?(?:([二三四五六七八九]?)百)?(?:([二三四五六七八九]?)十)?([一二三四五六七八九]?)$/.exec(x); if (!p) return NaN; const d = (c, on) => c === undefined ? 0 : c === '' ? (on ? 1 : 0) : '一二三四五六七八九'.indexOf(c) + 1; return d(p[1], 1) * 1000 + d(p[2], 1) * 100 + d(p[3], 1) * 10 + d(p[4]); };
  return part(m[1]) * 1e8 + part(m[2]) * 1e4 + part(m[3]) || 0;
}
/** 数の読み。last は末尾の読みを差し替える。 */
function sayNumber(v, soku) {
  const four = (x) => THO[Math.floor(x / 1000)] + HUN[Math.floor(x / 100) % 10] + (x % 100 >= 10 ? (x % 100 >= 20 ? ONES[Math.floor(x / 10) % 10] : '') + 'じゅう' : '') + ONES[x % 10];
  let y = (v >= 1e8 ? four(Math.floor(v / 1e8)) + 'おく' : '') + (v % 1e8 >= 1e4 ? four(Math.floor(v / 1e4) % 1e4) + 'まん' : '') + four(v % 1e4);
  // 促音になる形: いっ、ろっ、はっ、じゅっ、ひゃっ
  if (soku && v % 1000) { const d = v % 10; if (d === 1 || d === 8 || (d === 6 && soku > 1) || (d === 0 && v % 100) || (v % 100 === 0 && soku > 1)) y = y.replace(/(?:ち|く|う)$/, 'っ'); }
  return y;
}
const KA = /^(?:回|個|階|軒|件|曲|機|[かカケヵ箇ヶ][月所国])/, SA = /^(?:冊|歳|才|足|隻|章|種|週|周|点|頭|着|丁|通|体|店|世|節|作|才)/;
/** 漢数字と助数詞。[長さ, 読み, 辞書に同じ語があっても使うか] */
function kanjiCounter(s, i, wordLen) {
  let e = i; while (isKnum(s[e])) e++; const v = kanjiValue(s.slice(i, e)); if (!v) return null;
  const n = e - i, rest = s.slice(e, e + maxLen + 2), prev = s[i - 1] ?? '';
  if (rest[0] === '日') {
    const m = prev === '月', span = rest[1] === '間' && !/^日間に合/.test(rest);
    if (v === 1) return m ? [n + 1, 'ついたち', true] : null;
    if (/^日間に合/.test(rest) && DAY[v]) return [n + 1, DAY[v], true];
    if (DAY[v] && (m || span)) return [n + 1 + (span ? 1 : 0), DAY[v] + (span ? 'かん' : ''), true];
    const r = /([一二三四五六七八])、$/.exec(s.slice(0, i)); if (r && kanjiValue(r[1]) + 1 === v && v < 10 && rest[1] !== '目' && !isKnum(s[i - 3]) && s[i - 3] !== '月') return [n + 1, ONES[v] + 'にち', true];
    return DAY[v] ? null : [n + 1, sayNumber(v) + 'にち', v > 99];
  }
  if (rest[0] === '分') { if (rest[1] === 'の' && isKnum(rest[2])) return null; if (v === 10 && /^分間に合/.test(rest)) return [2, 'じゅうぶん', true]; if (prev !== '時' && !/^分(?:間(?!に合)|$)/.test(rest)) return null; }
  for (let l = Math.min(maxLen, rest.length); l; l--) {
    const k = rest.slice(0, l), q = VAR[k], b = T.get(k.replace(/^[かカケヵ箇ヶ](?=[月所国])/, 'ヶ')); if ((!q && !b) || /^[百千万億兆]/.test(k) || (l > 1 && /^分間/.test(k) && /^分間に合/.test(rest))) continue;
    if (wordLen(e) > l && !KEEP.test(rest)) return null;
    let y; const d = v % 10, tail = q ? vary(q, v) : b;
    if (/^人/.test(k) && v < 3 && !/^人[前称]/.test(k)) y = (v === 1 ? 'ひとり' : 'ふたり') + tail.slice(2);
    else { y = sayNumber(v, q || KA.test(k) ? 2 : SA.test(k) ? 1 : 0) + tail; if (d === 4 && /^[年時人円]/.test(k)) y = sayNumber(v).slice(0, -1).replace(/よ$/, 'よ') + tail; else if (d === 9 && k[0] === '時') y = sayNumber(v).slice(0, -3) + 'く' + tail; else if (d === 7 && k[0] === '時') y = sayNumber(v).slice(0, -2) + 'しち' + tail; }
    return [n + l, y, k === '名' || (k === '頭' && v < 11) || (prev === '時' && k[0] === '分') || (v > 99 && !/^[里]/.test(k))];
  }
  return null;
}
/** 曜日の並び（月・水・金、月〜金、月火水）の中の字か。 */
function inWeek(s, i) {
  const w = (j) => WEEK[s[j]] !== undefined, sep = (j) => s[j] !== undefined && '・〜～'.includes(s[j]); let a = i, b = i, k = 1, near = 0;
  for (;;) { if (w(a - 1)) { a--; near++; } else if (sep(a - 1) && w(a - 2)) a -= 2; else break; k++; } for (;;) { if (w(b + 1)) { b++; near++; } else if (sep(b + 1) && w(b + 2)) b += 2; else break; k++; }
  const kan = (c) => c !== undefined && /[\u3400-\u9fff0-9０-９]/.test(c);
  if (k < 2 || (near && k < 3) || kan(s[b + 1]) && !/^[曜祝]/.test(s[b + 1]) || (sep(b + 1) && s[b + 2] !== '祝') || sep(a - 1) || (kan(s[a - 1]) && !/[週日前後]/.test(s[a - 1]))) return false;
  return !/^日月|^月日/.test(s.slice(a, b + 1));
}
/**
 * 位置 i から始まる、規則で読む語を挙げる。
 * @param {(i: number) => number} wordLen i から始まる一般の熟語のうち、最も長いものの長さ
 * @param {(i: number, l: number) => boolean} has i から長さ l の語が辞書にあるか
 * @returns {[number, string][]} [長さ, 読み]
 */
export function numbersAt(s, i, wordLen, has) {
  const c = s.charCodeAt(i), p = i ? s.charCodeAt(i - 1) : 0, out = [];
  if (isDig(c)) { // 「1日」「2人」のように、数字と分けられない読み
    if (!isDig(p)) { let e = i + 1; while (e < s.length && isDig(s.charCodeAt(e))) e++; const j = s[e] === ' ' ? e + 1 : e; if (j < s.length && (s[j] === '日' || s[j] === '人')) { const n = numberBefore(s, e), r = n && n.a === i && counter(s, j, { ...n, a: i }, wordLen); if (r && r[2]) out.push([j - i + r[0], r[1]]); } }
    return out;
  }
  const e = p === 32 ? i - 1 : i, q = s.charCodeAt(e - 1);
  if (e && (isDig(q) || (e === i && UNIT[s[e - 1]]))) { const n = numberBefore(s, e); if (n) { const r = counter(s, i, n, wordLen); if (r && !r[2]) out.push(r); } }
  else if (isKnum(s[i]) && !isKnum(s[i - 1]) && !'何数幾'.includes(s[i - 1] ?? ' ')) { const r = kanjiCounter(s, i, wordLen); if (r && (r[2] || !has(i, r[0])) && !(r[0] < wordLen(i) && !r[2])) out.push(r); if (/^[四七]、[五八]/.test(s.slice(i, i + 3)) && !/[一二三四五六七八九十、]/.test(s[i - 1] ?? '')) out.push([1, s[i] === '四' ? 'し' : 'しち']); }
  if (WEEK[s[i]]) { if ((/[(（]/.test(s[i - 1] ?? '') && /[)）・祝休振]/.test(s[i + 1] ?? '') && /[日0-9０-９ 　]/.test(s[i - 2] ?? '　')) || inWeek(s, i)) out.push([1, WEEK[s[i]]]); }
  if (s[i] === '着' && /[0-9０-９][日番便]$/.test(s.slice(Math.max(0, i - 3), i)) && !/[物信手用替陸]/.test(s[i + 1] ?? '')) out.push([1, 'ちゃく']);
  return out;
}
