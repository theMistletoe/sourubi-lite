// 学習を数回くり返した結果の平均を取り、並列処理による重みのぶれを減らす。使い方: node train/average.mjs 出力 入力...
import { readFileSync, writeFileSync } from 'node:fs';
const [out, ...files] = process.argv.slice(2), ws = files.map((f) => { const b = readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }), n = ws[0].length;
if (!files.length || ws.some((w) => w.length !== n)) throw new Error('同じ大きさの重みを渡してください');
const { records } = JSON.parse(readFileSync('work/lex.json')), a = new Float32Array(n); for (const w of ws) for (let i = 0; i < n; i++) a[i] += w[i] / ws.length;
for (let i = n - records.length; i < n; i++) a[i] = ws.some((w) => w[i]) ? 1 : 0; // 末尾は、手がかりを使う語の印
writeFileSync(out, new Uint8Array(a.buffer));
