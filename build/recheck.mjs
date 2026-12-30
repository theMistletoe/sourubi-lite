// 学習したモデルで Sudachi の一般語を読み直し、間違う語を build/hard-words.tsv（表記、読み、品詞）に書き出す。
// buildLexicon がこの一覧を辞書に加える。一覧は SudachiDict（Apache-2.0）から作ったもの。
import { existsSync, readFileSync, writeFileSync } from 'node:fs'; import { loadSync } from '../src/index.js'; import { toHira } from '../eval/lib.mjs';
const m = loadSync(readFileSync('model/sourubi-lite.bin')), best = new Map(), alt = new Map();
for (const l of readFileSync('work/sudachi.tsv', 'utf8').split('\n')) { const [s, k, p0, p1, p2, , ct, b] = l.split('\t'); if (!s || p0 !== '名詞' || p1 !== '普通名詞' || !/^[一-龯々]+[ぁ-ん]*[一-龯々]*[ぁ-ん]*$/.test(s) || s.length < 2) continue; (alt.get(s) ?? alt.set(s, new Set()).get(s)).add(toHira(k)); if (b === '1' && ct === '*' && !best.has(s)) best.set(s, [toHira(k), p2]); }
let n = 0, len = {}; const out = []; for (const [s, [y, p2]] of best) { n++; const r = m.ruby(s).map((x) => x.ruby ?? x.text).join(''); if (toHira(r) === y || toHira(r) === y.replace('にっぽん', 'にほん') || alt.get(s).has(toHira(r))) continue; out.push([s, y, p2, r]); len[s.length] = (len[s.length] ?? 0) + 1; }
const file = new URL('./hard-words.tsv', import.meta.url), old = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
// 読みが古い、または普通は別の読みをする語は加えない
const SKIP = new Set(['葡萄色', '連子', '薪取り', '聾話', '糞女']);
writeFileSync(file, [...new Set([...old.filter((x) => !SKIP.has(x.split('\t')[0])), ...out.filter((x) => !SKIP.has(x[0])).map((x) => x.slice(0, 3).join('\t'))])].sort().join('\n') + '\n'); console.log('一般語', n, '間違い', out.length, len);
