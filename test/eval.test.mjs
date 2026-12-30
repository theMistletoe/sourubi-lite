import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRohan, parseRuby, splitReading, tokensToRuns, score } from '../eval/lib.mjs';

test('ROHAN4600 の件数が計画書と一致する', () => {
  const g = loadRohan();
  assert.equal(g.length, 4600);
  assert.equal(g.filter((x) => x.runs.length).length, 4583);
  assert.equal(g.reduce((n, x) => n + x.runs.length, 0), 17241);
  assert.equal(loadRohan('dev').length, 2300);
  assert.equal(loadRohan('test').length, 2300);
});
test('続く漢字は1つのまとまりにする', () => {
  const { text, runs } = parseRuby('人生(じんせい)山(やま)あり');
  assert.equal(text, '人生山あり');
  assert.deepEqual(runs.map((r) => [r.text, r.yomi]), [['人生山', 'じんせいやま']]);
});
test('送り仮名を除いて読みを分ける', () => {
  assert.deepEqual(splitReading('取り消す', 'トリケス'), ['と', 'け']);
  assert.equal(splitReading('取る', 'ケス'), null);
});
test('語の境目が違っても、まとまりの読みで比べる', () => {
  const g = parseRuby('選挙(せんきょ)管理(かんり)だ');
  const a = tokensToRuns(g.text, [['選挙管理', 'センキョカンリ'], ['だ', 'ダ']]);
  const b = tokensToRuns(g.text, [['選挙', 'センキョ'], ['管理', 'カンリ'], ['だ', 'ダ']]);
  const c = tokensToRuns(g.text, [['選挙', 'センキョ'], ['管理', null], ['だ', 'ダ']]);
  assert.equal(score([g], [a]).acc, 1);
  assert.equal(score([g], [b]).acc, 1);
  assert.equal(score([g], [c]).acc, 0);
});
