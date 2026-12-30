// 使い方: node train/train.mjs '{"epochs":2}'。4つのスレッドが同じ重みを更新する。
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync, readFileSync } from 'node:fs';
import { buildLexicon } from '../build/lexicon.mjs';
import { Model } from './model.mjs';
import { loadTeacher, loadAuthored } from './data.mjs';
import { loadRohan, tokensToRuns, score } from '../eval/lib.mjs';
const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
if (isMainThread) {
  const o = { epochs: 2, lr: 400, l2: 0.05, tw: 1, sample: 1, rep: 2, hold: 0, threads: 4, seed: 0, corpora: 'corpora', out: 'work/model.json', ...JSON.parse(process.argv[2] ?? '{}') };
  const lex = JSON.parse(readFileSync('work/lex.json')), rohan = new Set(loadRohan().map((x) => x.text)), g = loadRohan('dev'); lex.unknown = (await import('../build/ipadic.mjs')).loadUnknown(); lex.unknown.unk = lex.unk;
  const T = loadTeacher(o.corpora), A0 = loadAuthored('train/authored', rohan), M = new Model(lex); M.bos = lex.bos;
  const H = A0.filter((_, i) => o.hold && i % 10 === 3), A = A0.filter((_, i) => !(o.hold && i % 10 === 3)), R0 = rng(11 + o.seed); T.data = T.data.filter(() => R0() < o.sample); for (const d of T.data) d.w *= o.tw;
  const g2 = H.map((x) => ({ ...x, id: '', half: 'hold' }));
  console.log('教師', T.data.length, '一致', (100 * T.agreed / T.runs).toFixed(1) + '%', '書き下ろし', A.length, '語', M.words.length);
  const evalDev = (tag) => { const s = score(g, g.map((x) => tokensToRuns(x.text, M.tokens(x.text)))); const h = g2.length ? score(g2, g2.map((x) => tokensToRuns(x.text, M.tokens(x.text)))) : null; console.log(tag, 'dev', (100 * s.acc).toFixed(2), s.ok, '全文', (100 * s.sentAcc).toFixed(2), h ? '書き下ろし(未学習) ' + (100 * h.acc).toFixed(2) : ''); return s; }; evalDev('学習前');
  const data = [...T.data, ...Array.from({ length: o.rep }, () => A).flat()], sh = M.p, R = rng(7 + o.seed);
  for (let i = data.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [data[i], data[j]] = [data[j], data[i]]; }
  const ws = Array.from({ length: o.threads }, (_, k) => new Worker(new URL(import.meta.url), { workerData: { lex: { ...lex, unknown: undefined }, sh, data: data.filter((_, i) => i % o.threads === k), o }, resourceLimits: { maxOldGenerationSizeMb: 3000 } }));
  for (let e = 0; e < o.epochs; e++) { const t = Date.now(); const r = await Promise.all(ws.map((w) => new Promise((ok, ng) => { w.once('message', ok); w.once('error', ng); w.postMessage(e); }))); const n = r.reduce((a, x) => a + x.n, 0);
    console.log('周', e + 1, '損失', (r.reduce((a, x) => a + x.loss, 0) / n).toFixed(4), '候補に正解がない文', r.reduce((a, x) => a + x.miss, 0), Math.round((Date.now() - t) / 1000) + '秒'); evalDev('  '); }
  ws.forEach((w) => w.terminate());
  writeFileSync(o.out.replace('.json', '.bin'), Buffer.concat([sh.rec, sh.con, sh.ctx, sh.gr.map((x, i) => (M.amb[i] && x > 1e-6 ? 1 : 0))].map((x) => Buffer.from(Float32Array.from(x).buffer)))); process.exit(0);
} else {
  const { lex, sh, data, o } = workerData, { loadUnknown } = await import('../build/ipadic.mjs'); lex.unknown = loadUnknown(); lex.unknown.unk = lex.unk; const M = new Model(lex, sh); M.bos = lex.bos;
  parentPort.on('message', (e) => { let loss = 0, n = 0, miss = 0; const lr = o.lr / (1 + e); for (const d of data) { const l = M.step(d.text, d.runs, d.w, lr, o.l2); if (l === null) miss++; else { loss += l; n++; } } parentPort.postMessage({ loss, n, miss }); });
}
