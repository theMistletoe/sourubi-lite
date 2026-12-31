// 公開前の点検で間違いが見つかった語を、正しく読むことを確かめる。一覧は test/words.txt（文|読み）。
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { loadSync } from '../src/index.js';
const m = loadSync(readFileSync(new URL('../model/sourubi-lite.bin', import.meta.url)));
test('点検で見つかった語を正しく読む', () => {
  const ng = []; for (const l of readFileSync(new URL('./words.txt', import.meta.url), 'utf8').split('\n')) { if (!l) continue; const [s, y] = l.split('|'), g = m.ruby(s).map((x) => x.ruby ?? x.text).join(''); if (g !== y) ng.push(`${s}: ${g}（正しくは ${y}）`); }
  assert.deepEqual(ng, []);
});
