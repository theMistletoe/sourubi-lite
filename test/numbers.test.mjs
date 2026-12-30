import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { loadSync } from '../src/index.js';
const m = loadSync(readFileSync(new URL('../model/sourubi-lite.bin', import.meta.url))), hira = (s) => s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const read = (s) => hira(m.ruby(s).map((x) => x.ruby ? ((/^[0-9０-９,]+/.exec(x.text) && !/^(?:ついたち|はつか|ひとり|ふたり)/.test(x.ruby)) ? x.text.match(/^[0-9０-９,]+/)[0] : '') + x.ruby : x.text).join(''));
for (const file of ['numbers.txt', 'numbers-more.txt']) {
const L = readFileSync(new URL('./' + file, import.meta.url), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('|'));
test(`数の読み ${L.length}件`, () => { const bad = L.filter(([s, y]) => !y.split('/').some((x) => hira(x) === read(s)) && !(s.includes('/') && hira(y) === read(s))).map(([s, y]) => `${s}: ${read(s)}（正しくは ${y}）`); assert.deepEqual(bad, []); });
}
