// 記事の文に3つの方法で読みを付け、答えが割れた箇所を人の確認用に書き出す。
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tokensToRuns } from './lib.mjs';
import { tokenizeAll } from './engines/kuromoji.mjs';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const T = JSON.parse(readFileSync(at('../data/private/articles.json'))).map((x) => x.text);
const py = (n) => JSON.parse(spawnSync(at('../.venv/bin/python'), [at('./engines/python_engines.py'), n], { input: JSON.stringify(T), maxBuffer: 1 << 28, encoding: 'utf8' }).stdout);
const eng = { sudachi: py('sudachiC'), unidic: py('unidic'), kuromoji: await tokenizeAll(T) };
const P = Object.fromEntries(Object.entries(eng).map(([k, t]) => [k, T.map((s, i) => tokensToRuns(s, t[i]))]));
let total = 0, digit = 0; const out = [];
T.forEach((s, i) => P.sudachi[i].forEach((r, j) => {
  total++; const y = Object.fromEntries(Object.keys(P).map((k) => [k, P[k][i][j].yomi])), afterDigit = /[0-9０-９]/.test(s[r.start - 1] ?? '');
  const split = new Set(Object.values(y)).size > 1 || Object.values(y).includes(null);
  if (split || afterDigit) { if (afterDigit) digit++; out.push({ sent: i, at: r.start, text: r.text, afterDigit, split, ...y, s }); }
}));
writeFileSync(at('../data/private/review.json'), JSON.stringify(out, null, 1));
console.log('箇所', total, '答えが割れた', out.filter((x) => x.split).length, '数字の直後', digit, '確認対象', out.length);
