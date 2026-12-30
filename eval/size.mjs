// 配布するコードとモデルの合計を、brotli で圧縮して測る。
import { readFileSync, writeFileSync } from 'node:fs'; import { br } from '../build/compact.mjs';
const f = ['src/index.js', 'src/counters.js', 'model/sourubi-lite.bin'], o = Object.fromEntries(f.map((p) => [p, br(readFileSync(new URL('../' + p, import.meta.url)))])), total = Object.values(o).reduce((a, b) => a + b);
console.log({ ...o, 合計: total, 上限: 1500000 }); writeFileSync(new URL('../results/size.json', import.meta.url), JSON.stringify({ ...o, total }, null, 1) + '\n'); if (total > 1500000) process.exit(1);
