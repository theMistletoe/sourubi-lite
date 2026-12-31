// 基準となる変換処理。サイズを考えず、IPADIC の全候補を使って最小コストの並びを求める。
import { loadEntries, loadMatrix, loadUnknown } from './ipadic.mjs';
export function makeReference({ entries = loadEntries(), matrix = loadMatrix(), unknown = loadUnknown(), bos = 0 } = {}) {
  const dict = new Map(); let maxLen = 1;
  for (const e of entries) {
    (dict.get(e.surface) ?? dict.set(e.surface, []).get(e.surface)).push(e);
    if (e.surface.length > maxLen) maxLen = e.surface.length;
  }
  const prefixes = new Set();
  for (const s of dict.keys()) for (let i = 1; i <= s.length; i++) prefixes.add(s.slice(0, i));
  const { L, cost } = matrix;
  function lattice(text) {
    const n = text.length, begin = Array.from({ length: n + 1 }, () => []);
    for (let i = 0; i < n; i++) {
      let hit = false;
      for (let j = i + 1; j <= n; j++) {
        const s = text.slice(i, j);
        if (!prefixes.has(s)) break;
        for (const e of dict.get(s) ?? []) { hit = true; begin[i].push({ s, end: j, left: e.left, right: e.right, cost: e.cost, yomi: e.yomi, e }); }
      }
      const cls = unknown.classOf(text.charCodeAt(i));
      cls.forEach((c, k) => {
        const d = unknown.cats[c];
        if (hit && !(k === 0 && d.invoke)) return;
        const ends = new Set();
        let g = i + 1; while (g < n && unknown.classOf(text.charCodeAt(g)).includes(c)) g++;
        if (d.group) ends.add(g);
        for (let l = 1; l <= d.length && i + l <= g; l++) ends.add(i + l);
        if (!ends.size) ends.add(i + 1);
        if (k > 0) return;
        for (const j of ends) for (const u of unknown.unk[c]) begin[i].push({ s: text.slice(i, j), end: j, left: u.left, right: u.right, cost: u.cost, yomi: null });
      });
    }
    return begin;
  }
  function tokenize(text) {
    const n = text.length, begin = lattice(text), ends = Array.from({ length: n + 1 }, () => []);
    ends[0].push({ right: bos, total: 0, prev: null });
    for (let i = 0; i < n; i++) {
      if (!ends[i].length) continue;
      for (const w of begin[i]) {
        let best = Infinity, prev = null;
        for (const p of ends[i]) { const c = p.total + cost[p.right * L + w.left]; if (c < best) { best = c; prev = p; } }
        w.total = best + w.cost; w.prev = prev; ends[w.end].push(w);
      }
    }
    let best = Infinity, last = null;
    for (const p of ends[n]) { const c = p.total + cost[p.right * L + bos]; if (c < best) { best = c; last = p; } }
    const out = []; for (let p = last; p && p.prev; p = p.prev) out.push(p);
    out.total = best; return out.reverse();
  }
  return { tokenize, lattice, dict, bos };
}
