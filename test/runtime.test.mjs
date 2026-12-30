import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { load, loadSync } from '../src/index.js';
const bytes = readFileSync(new URL('../model/sourubi-lite.bin', import.meta.url)), m = loadSync(bytes);
const r = (s, o) => m.ruby(s, o).filter((x) => x.ruby).map((x) => `${x.text}(${x.ruby})`).join(' '), join = (a) => a.map((x) => x.text).join('');
test('送り仮名を分けて読みを付ける', () => assert.deepEqual(m.ruby('取り消された変更'), [{ text: '取', ruby: 'と' }, { text: 'り' }, { text: '消', ruby: 'け' }, { text: 'された' }, { text: '変更', ruby: 'へんこう' }]));
test('数字の後の助数詞', () => {
  for (const [s, y] of [['4月1日に', '月(がつ) 1日(ついたち)'], ['4月に', '月(がつ)'], ['1日で', '日(にち)'], ['20日に', '20日(はつか)'], ['14日', '日(か)'], ['25日', '日(にち)'], ['2人で', '2人(ふたり)'], ['12人で', '人(にん)'], ['3本', '本(ぼん)'], ['10本', '本(ぽん)'], ['5本', '本(ほん)'], ['10分の1', '分(ぶん)'], ['30分', '分(ぷん)'], ['15分', '分(ふん)'], ['２人', '２人(ふたり)'], ['30 分', '分(ぷん)'], ['3階', '階(がい)'], ['1,500万人', '万人(まんにん)']]) assert.equal(r(s), y, s);
});
test('文脈で読みを選ぶ', () => { for (const [s, y] of [['京都へ行った。', '京都(きょうと) 行(い)'], ['会議を行った。', '会議(かいぎ) 行(おこな)'], ['一人で大人になる。', '一人(ひとり) 大人(おとな)']]) assert.equal(r(s), y, s); });
test('自信度と、自信がない読みを隠す設定', () => {
  const a = m.ruby('会議を行った。', { confidence: true }); assert.ok(a.filter((x) => x.ruby).every((x) => x.confidence > 0 && x.confidence <= 1));
  const b = m.ruby('会議を行った。', { minConfidence: 1.1 }); assert.deepEqual(b, [{ text: '会議を行った。' }]);
  assert.deepEqual(m.ruby('会議を行った。').map((x) => x.ruby), a.map((x) => x.ruby));
});
test('空文字や漢字のない文', () => { assert.deepEqual(m.ruby(''), []); assert.deepEqual(m.ruby('ひらがな😀\n'), [{ text: 'ひらがな😀\n' }]); });
test('load と loadSync の結果が同じ', async () => assert.deepEqual((await load(bytes)).ruby('今日は良い天気だ。'), m.ruby('今日は良い天気だ。')));
test('ランダムな入力10万件で、つなぐと元の文に戻る', () => {
  let x = 12345; const n = (k) => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) >>> 8) % k;
  const pool = [...'漢字日本語人月時分本変更取消行今明一二三四十百千万々〆ヶヵ國學體龍邊𠮷𩸽叱髙﨑'], kana = [...'あいうえおかがきぎくけこさしすせそたってとなにぬねのはひふへほまみむめもやゆよらりるれろわをんゃゅょアイウエオカーッンヴ'], etc = [...'0123456789０１２abcXYZ ,.!?。、「」（）()[]\n\r\t\\*+$^|/-　😀👨‍👩‍👧🇯🇵é\u0301ﾊﾝｶｸ\u0000\ud800\udc00\uffff'];
  for (let i = 0; i < 100000; i++) { let s = ''; for (let k = n(30); k >= 0; k--) { const q = n(10), p = q < 4 ? pool : q < 8 ? kana : etc; s += p[n(p.length)]; } const o = m.ruby(s, i % 10 ? {} : { confidence: true }); if (join(o) !== s) assert.fail(JSON.stringify(s) + ' ' + JSON.stringify(o)); }
});
test('長い文も処理できる', () => { const s = '漢字とかなが続く文'.repeat(3000); assert.equal(join(m.ruby(s)), s); });
