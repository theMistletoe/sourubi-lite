// IPADIC の元データ（EUC-JP）を読む。
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../node_modules/mecab-ipadic-seed/lib/dict/', import.meta.url));
const read = (f) => {
  const b = readFileSync(dir + f);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  catch { return new TextDecoder('euc-jp').decode(b); }
};
/** [{ surface, left, right, cost, pos: string[], base, yomi }] */
export function loadEntries() {
  const out = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.csv')).sort())
    for (const line of read(f).split('\n')) {
      if (!line) continue;
      const c = parseCsv(line);
      out.push({ surface: c[0], left: +c[1], right: +c[2], cost: +c[3], pos: c.slice(4, 10), base: c[10], yomi: c[11] ?? '' });
    }
  return out;
}
function parseCsv(line) {
  if (!line.includes('"')) return line.trimEnd().split(',');
  return [...line.trimEnd().matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'));
}
export function loadMatrix() {
  const [head, ...rows] = read('matrix.def').trimEnd().split('\n');
  const [R, L] = head.split(' ').map(Number);
  const m = new Int16Array(R * L);
  for (const r of rows) { const [a, b, c] = r.split(' '); m[+a * L + +b] = +c; }
  return { R, L, cost: m }; // cost[前の語の right * L + 次の語の left]
}
export function loadUnknown() {
  const unk = {}, cats = {}, ranges = [];
  for (const l of read('unk.def').trimEnd().split('\n')) {
    const c = l.split(','); (unk[c[0]] ??= []).push({ left: +c[1], right: +c[2], cost: +c[3] });
  }
  for (let l of read('char.def').split('\n')) {
    l = l.replace(/#.*/, '').trim(); if (!l) continue;
    const c = l.split(/\s+/);
    if (l.startsWith('0x')) {
      const [a, b] = c[0].split('..').map((x) => parseInt(x, 16)); ranges.push([a, b ?? a, c.slice(1)]);
    } else cats[c[0]] = { invoke: +c[1], group: +c[2], length: +c[3] };
  }
  const table = new Array(65536).fill(null);
  for (const [a, b, cs] of ranges) for (let i = a; i <= b; i++) table[i] = cs;
  return { unk, cats, classOf: (code) => table[code] ?? ['DEFAULT'] };
}
