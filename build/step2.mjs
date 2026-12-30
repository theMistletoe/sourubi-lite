import { loadRohan, tokensToRuns, score } from '../eval/lib.mjs';
import { makeReference } from './lattice.mjs';
const ref = makeReference();
const pct = (x) => (100 * x).toFixed(2);
for (const h of ['dev', 'test']) {
  const g = loadRohan(h);
  const s = score(g, g.map((x) => tokensToRuns(x.text, ref.tokenize(x.text).map((w) => [w.s, w.yomi]))));
  console.log(h, pct(s.acc), '文', pct(s.sentAcc), s.ok + '/' + s.runs);
}
