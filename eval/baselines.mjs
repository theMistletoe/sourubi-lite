// 比較対象の点数を出す。使い方: node eval/baselines.mjs
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadRohan, tokensToRuns, score } from './lib.mjs';
import { tokenizeAll } from './engines/kuromoji.mjs';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const py = (name) => (texts) => {
  const r = spawnSync(at('../.venv/bin/python'), [at('./engines/python_engines.py'), name],
    { input: JSON.stringify(texts), maxBuffer: 1 << 30, encoding: 'utf8' });
  if (r.status) throw new Error(r.stderr);
  return JSON.parse(r.stdout);
};
const engines = {
  'Sudachi core': py('sudachiC'),
  'UniDic-lite': py('unidic'), 'kuromoji.js': tokenizeAll,
};
const gold = loadRohan();
const pct = (x) => (100 * x).toFixed(2);
const rows = [], devErrors = {};
for (const [name, run] of Object.entries(engines)) {
  const toks = await run(gold.map((g) => g.text));
  const pred = gold.map((g, i) => tokensToRuns(g.text, toks[i]));
  const cell = {};
  for (const h of ['all', 'dev', 'test']) {
    const ix = gold.map((_, i) => i).filter((i) => h === 'all' || gold[i].half === h);
    const s = score(ix.map((i) => gold[i]), ix.map((i) => pred[i]));
    cell[h] = { runs: s.runs, ok: s.ok, acc: s.acc, ci: s.ci, sents: s.sents, sentAcc: s.sentAcc };
    if (h === 'dev') devErrors[name] = s.errors; // 個別の間違いは開発用だけ残す
  }
  rows.push({ name, ...cell });
  console.log(`${name.padEnd(18)} 全体 ${pct(cell.all.acc)} (文 ${pct(cell.all.sentAcc)}) 開発 ${pct(cell.dev.acc)} テスト ${pct(cell.test.acc)} [${cell.test.ci.map(pct).join('–')}]`);
}
writeFileSync(at('../results/baselines.json'), JSON.stringify(rows, null, 1) + '\n');
mkdirSync(at('../data/private'), { recursive: true }); writeFileSync(at('../data/private/dev-errors.json'), JSON.stringify(devErrors));
console.log('箇所', rows[0].all.runs, '文', rows[0].all.sents);
