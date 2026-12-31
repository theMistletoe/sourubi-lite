// デモのページに出す例が、今のモデルの結果と合っていること
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { loadSync } from '../src/index.js'; import { GRADES } from '../site/grades.js'; import { EX, PAIRS, MISS } from '../site/examples.js';
const m = loadSync(readFileSync(new URL('../model/sourubi-lite.bin', import.meta.url)));
const read = (s, w) => { let at = 0, r = ''; const a = s.indexOf(w), b = a + w.length; for (const x of m.ruby(s)) { if (at < b && at + x.text.length > a) r += x.ruby ?? ''; at += x.text.length; } return r; };
test('読み分けの例は、書いてあるとおりに読む', () => { for (const [w, ...two] of PAIRS) for (const [s, y] of two) assert.equal(read(s, w), y, s); });
test('間違いの例は、今も間違える', () => { for (const [w, [s, y]] of MISS) assert.notEqual(read(s, w), y, s); });
test('例文はすべて元の文に戻る', () => { for (const [, s] of EX) assert.equal(m.ruby(s).map((x) => x.text).join(''), s); });
test('学年別の漢字は1,026字で、重なりがない', () => { assert.deepEqual(GRADES.map((g) => [...g].length), [80, 160, 200, 202, 193, 191]); assert.equal(new Set(GRADES.join('')).size, 1026); });
