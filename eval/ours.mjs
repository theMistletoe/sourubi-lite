// 公開用のライブラリ（src/index.js）とモデルで採点する。使い方: node eval/ours.mjs [dev|test]
import { readFileSync, writeFileSync } from 'node:fs'; import { loadSync } from '../src/index.js'; import { loadRohan, tokensToRuns, score } from './lib.mjs';
const h = process.argv[2] ?? 'dev', m = loadSync(readFileSync(new URL('../model/sourubi-lite.bin', import.meta.url))), g = loadRohan(h);
const s = score(g, g.map((x) => tokensToRuns(x.text, m.ruby(x.text).map((t) => [t.text, t.ruby ?? null]))));
console.log(h, (100 * s.acc).toFixed(2) + '%', `${s.ok}/${s.runs}`, '区間', s.ci.map((x) => (100 * x).toFixed(2)).join('–'), '全部正しい文', (100 * s.sentAcc).toFixed(2) + '%');
if (h === 'dev') { const c = {};  for (const e of s.errors) { const k = `${e.text} ${e.gold}→${e.pred ?? 'なし'}`; c[k] = (c[k] ?? 0) + 1; } console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, +(process.argv[3] ?? 30)).map((x) => x.join(' x')).join(' / ')); writeFileSync(new URL('../results/dev-top-errors.json', import.meta.url), JSON.stringify(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 30), null, 1) + '\n'); }
