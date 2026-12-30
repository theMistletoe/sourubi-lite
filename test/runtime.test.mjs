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
const DIGITWORDS = [...['中', '高', '小'].flatMap((x) => ['１', '２', '３'].map((d) => x + d)), '浦臼第２', '辞林２１'];
test('数字で終わる辞書の語の後でも、元の文に戻る', () => { for (const w of DIGITWORDS) for (const a of ['', 'A', '対象は']) for (const b of ['', ' ', '０']) for (const c of ['人', '人気', '人数', '日', '日間', '日本']) for (const o of [{}, { confidence: true }, { minConfidence: 0.8 }]) { const s = a + w + b + c; assert.equal(join(m.ruby(s, o)), s); } });
test('異体字セレクタは漢字と同じ要素に入り、読みは変わらない', () => { for (const s of ['葛城市', '神社に行く', '辻さん']) for (const v of ['\u{E0100}', '\ufe00']) { const t = s[0] + v + s.slice(1), o = m.ruby(t); assert.equal(join(o), t); assert.deepEqual(o.map((x) => x.ruby), m.ruby(s).map((x) => x.ruby)); assert.ok(o[0].text.startsWith(s[0] + v)); } });
test('壊れたモデルや違う型は例外になる', async () => {
  for (const n of [0, 3, 100, 3600000, 3700000, bytes.length - 1]) assert.throws(() => loadSync(bytes.subarray(0, n)), Error, String(n));
  for (const x of [null, 1, {}]) await assert.rejects(load(x), TypeError); await assert.rejects(load(new Blob([])), /モデルではありません/); assert.deepEqual((await load(new Blob([bytes]))).ruby('漢字'), m.ruby('漢字')); await assert.rejects(load(new Response('', { status: 404 })), /404/);
  assert.throws(() => m.ruby(undefined), TypeError); assert.deepEqual((await load(Promise.resolve(new Response(bytes)))).ruby('漢字'), m.ruby('漢字'));
});
test('渡した Buffer を書き換えても結果は変わらない', () => { const b = Buffer.from(bytes), k = loadSync(b); b.fill(0); assert.deepEqual(k.ruby('友達と二人で京都へ行った'), m.ruby('友達と二人で京都へ行った')); });
test('記号や改行が大量に続いても、文字が消えない', () => { for (const s of ['漢字' + '。\n'.repeat(150000) + '日本', '漢' + '\n'.repeat(100000), '漢' + '、'.repeat(5000) + '字']) assert.ok(join(m.ruby(s)) === s); });
test('長い文は語の途中で分けない', () => { for (const w of ['東京都', '今日', '2人', '食べる']) for (let k = 390; k < 402; k++) { const s = 'ね'.repeat(k) + '、' + w + 'に'; assert.equal(m.ruby(s).filter((x) => x.ruby)[0].text, m.ruby('ね、' + w + 'に').filter((x) => x.ruby)[0].text, s.length + w); } });
test('minConfidence は、返した自信度と同じ値で比べる', () => { for (const x of m.ruby('会議を行った。', { confidence: true })) if (x.ruby) assert.ok(m.ruby('会議を行った。', { minConfidence: x.confidence }).some((y) => y.text === x.text && y.ruby)); });
test('長い文は数の途中で分けない', () => { for (const [w, y] of [['10,001人が', '人(にん)'], ['12.2人が', '人(にん)'], ['30 分に', '分(ぷん)']]) for (let k = 390; k < 402; k++) assert.ok(r('ね'.repeat(k) + w).endsWith(y), k + w); });
test('モデルが1バイトでも変わっていれば例外になり、終わらない処理もない', () => { for (const i of [9, 5000, 771044, bytes.length >> 1, bytes.length - 200000, bytes.length - 1]) { const b = Buffer.from(bytes); b[i] ^= 5; assert.throws(() => loadSync(b), /壊れている/, String(i)); } });
test('孤立したサロゲートや、先頭の異体字セレクタがあっても処理できる', () => {
  const s = '漢' + '\udb40'.repeat(20000) + '\udd00'.repeat(20000); assert.equal(join(m.ruby(s)), s);
  assert.equal(r('\ufe0f葛\u{E0100}城市へ').replace(/[\ufe00-\ufe0f]|\udb40[\udd00-\uddef]/g, ''), r('葛城市へ'));
});
test('カタカナ語の中の小さいヵとヶには読みを付けない', () => { for (const s of ['スヵート', 'ヴァヵ', 'パヶット']) assert.deepEqual(m.ruby(s), [{ text: s }]); assert.equal(m.ruby('三ヶ月').map((x) => x.ruby).join(''), 'さんかげつ'); });
test('別の実行領域で作った ArrayBuffer も読める', async () => { const { runInNewContext } = await import('node:vm'); const b = runInNewContext(`new ArrayBuffer(${bytes.length})`); new Uint8Array(b).set(bytes); assert.deepEqual(loadSync(b).ruby('京都へ行った。'), m.ruby('京都へ行った。')); });
test('gzip のままのモデルを load() で読める。壊れた gzip や HTML は、原因が分かる例外になる', async () => {
  const { gzipSync } = await import('node:zlib'), z = gzipSync(bytes, { level: 1 }); assert.deepEqual((await load(z)).ruby('京都へ行った。'), m.ruby('京都へ行った。'));
  await assert.rejects(load(z.subarray(0, 5000)), /壊れて/); assert.throws(() => loadSync(z), /gzip/); await assert.rejects(load(gzipSync(new Uint8Array(6e7))), /モデルではありません/); const D = globalThis.DecompressionStream; try { delete globalThis.DecompressionStream; await assert.rejects(load(z), /展開できません/); } finally { globalThis.DecompressionStream = D; } await assert.rejects(load(new Response('<!doctype html><p>')), /HTML/);
});
