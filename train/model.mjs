// 学習用の辞書と、前向き・後ろ向きの計算。コストは小さいほど良い。
import { splitReading, toHira, KANJI } from '../eval/lib.mjs';
const runRe = new RegExp(`${KANJI}+`, 'g'), K = new RegExp(KANJI);
export const HBITS = 18, HN = 1 << HBITS, SCALE = 700; // 700 コスト = 1 nat
export function ctype(c) { if (c === undefined) return 0; if (K.test(c)) return 1; if (c >= 'ぁ' && c <= 'ゖ') return 2; if (c >= 'ァ' && c <= 'ー') return 3; if (/[0-9０-９]/.test(c)) return 4; if (/[A-Za-z]/.test(c)) return 5; return 6; }
export const hash = (r, k, a, b) => { let h = Math.imul(r + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b) ^ Math.imul(a + 7, 0xc2b2ae35) ^ Math.imul(b + 13, 0x27d4eb2f); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) & (HN - 1); };
export class Model {
  constructor({ records, types, matrix, unknown }, shared) {
    this.K = matrix.L; this.unknown = unknown; this.map = new Map(); this.prefix = new Set(); const words = [];
    records.forEach((r, ri) => { for (const f of types[r.t]) { const s = r.s + f.a; let a = this.map.get(s); if (!a) this.map.set(s, (a = [])); a.push(words.length); words.push({ s, y: r.y + f.b, r: ri, cls: f.id, off: f.off, p: undefined }); } });
    for (const s of this.map.keys()) for (let i = 1; i <= s.length; i++) this.prefix.add(s.slice(0, i));
    this.words = words; this.amb = new Uint8Array(records.length);
    for (const a of this.map.values()) if (K.test(words[a[0]].s)) { const y = new Set(a.map((i) => words[i].y)); if (y.size > 1) for (const i of a) this.amb[words[i].r] = 1; }
    for (const w of words) w.amb = this.amb[w.r] === 1;
    const mk = (n) => new Float32Array(new SharedArrayBuffer(n * 4));
    const N = records.length, C = this.K * this.K;
    this.p = shared ?? { rec: mk(N), rec0: mk(N), con: mk(C), con0: mk(C), ctx: mk(HN), gr: mk(N), gc: mk(C), gx: mk(HN) };
    if (!shared) { records.forEach((r, i) => (this.p.rec[i] = this.p.rec0[i] = r.c)); for (let i = 0; i < C; i++) this.p.con[i] = this.p.con0[i] = matrix.cost[i]; }
  }
  pieces(w) { if (w.p === undefined) { const m = [...w.s.matchAll(runRe)]; if (!m.length) w.p = []; else { const y = splitReading(w.s, w.y); w.p = y ? m.map((x, i) => [x.index, x.index + x[0].length, y[i]]) : null; } } return w.p; }
  nodes(text) {
    const n = text.length, begin = Array.from({ length: n }, () => []), U = this.unknown, { rec, ctx } = this.p;
    for (let i = 0; i < n; i++) {
      let hit = false; const L = begin[i];
      for (let j = i + 1; j <= n; j++) { const s = text.slice(i, j); if (!this.prefix.has(s)) break; const a = this.map.get(s); if (!a) continue; hit = true;
        for (const id of a) { const w = this.words[id]; let c = rec[w.r] + w.off, f = null;
          if (w.amb) { const p1 = i ? text.charCodeAt(i - 1) : 0, p2 = i > 1 ? text.charCodeAt(i - 2) : 0, q1 = j < n ? text.charCodeAt(j) : 0, q2 = j + 1 < n ? text.charCodeAt(j + 1) : 0;
            f = [hash(w.r, 1, p1, 0), hash(w.r, 2, q1, 0), hash(w.r, 3, p1, p2), hash(w.r, 4, q1, q2), hash(w.r, 5, ctype(text[i - 1]), ctype(text[j])), hash(w.r, 6, p1, q1)]; for (const h of f) c += ctx[h]; }
          L.push({ b: i, e: j, cls: w.cls, c, w, f }); } }
      const cl = U.classOf(text.charCodeAt(i)), c0 = cl[0], d = U.cats[c0]; if (hit && !d.invoke) continue;
      const ends = new Set(); let g = i + 1; while (g < n && U.classOf(text.charCodeAt(g)).includes(c0)) g++;
      if (d.group) ends.add(g); for (let l = 1; l <= d.length && i + l <= g; l++) ends.add(i + l); if (!ends.size) ends.add(i + 1);
      for (const j of ends) for (const u of U.unk[c0]) L.push({ b: i, e: j, cls: u.left, c: u.cost, w: null, f: null });
    }
    return begin;
  }
  viterbi(text) {
    const n = text.length, B = this.nodes(text), E = Array.from({ length: n + 1 }, () => []), con = this.p.con, KK = this.K, bos = this.bos ?? 0; E[0].push({ cls: bos, t: 0, prev: null });
    for (let i = 0; i < n; i++) { if (!E[i].length) continue; for (const v of B[i]) { let b = Infinity, p = null; for (const u of E[i]) { const c = u.t + con[u.cls * KK + v.cls]; if (c < b) { b = c; p = u; } } v.t = b + v.c; v.prev = p; E[v.e].push(v); } }
    let b = Infinity, l = null; for (const u of E[n]) { const c = u.t + con[u.cls * KK + bos]; if (c < b) { b = c; l = u; } }
    const o = []; for (; l && l.prev; l = l.prev) o.push(l); return o.reverse();
  }
  tokens(text) { return this.viterbi(text).map((v) => [text.slice(v.b, v.e), v.w ? v.w.y : null]); }
  /** 正しい読みに合う道だけを残す。状態は「位置×32＋まとまりの中で使った読みの長さ」。 */
  constrain(text, B, runs) {
    const n = text.length, at = new Int16Array(n).fill(-1); runs.forEach((r, i) => { for (let j = r.start; j < r.end; j++) at[j] = i; });
    const S = Array.from({ length: n + 1 }, () => new Set()), out = []; S[0].add(0);
    for (let i = 0; i < n; i++) for (const off of S[i]) for (const v of B[i]) {
      let o = off, ok = true; const last = at[v.e - 1], endRun = last < 0 || runs[last].end === v.e;
      if (!v.w) { for (let j = v.b; j < v.e; j++) if (at[j] >= 0 && runs[at[j]].yomi !== null) { ok = false; break; } o = 0; }
      else { const P = this.pieces(v.w); if (P === null) ok = false; else for (const [a, b, y] of P) { const R = runs[at[v.b + a]]; if (R.yomi === null) { o = 0; continue; } if (v.b + a === R.start) o = 0; if (!R.yomi.startsWith(y, o)) { ok = false; break; } o += y.length; if (v.b + b === R.end) { if (o !== R.yomi.length) { ok = false; break; } o = 0; } } if (ok && endRun) o = 0; }
      if (!ok || o > 31) continue; out.push([v, i * 32 + off, v.e * 32 + o]); S[v.e].add(o);
    }
    return S[n].has(0) ? out : null;
  }
  /** 道の重みの和と、各語・各つながりの期待値。arcs は開始位置の順。 */
  fb(arcs, endState, cb) {
    const KK = this.K, con = this.p.con, bos = this.bos ?? 0, A = new Map([[0, new Map([[bos, 0]])]]), add = (m, k, v) => { const o = m.get(k); m.set(k, o === undefined ? v : o > v ? o + Math.log1p(Math.exp(v - o)) : v + Math.log1p(Math.exp(o - v))); };
    const al = new Float64Array(arcs.length);
    for (let i = 0; i < arcs.length; i++) { const [v, s, e] = arcs[i], m = A.get(s); if (!m) { al[i] = -Infinity; continue; } let t = -Infinity; for (const [c, x] of m) { const z = x - con[c * KK + v.cls] / SCALE; t = t === -Infinity ? z : t > z ? t + Math.log1p(Math.exp(z - t)) : z + Math.log1p(Math.exp(t - z)); } al[i] = t - v.c / SCALE; let q = A.get(e); if (!q) A.set(e, (q = new Map())); add(q, v.cls, al[i]); }
    const last = A.get(endState); if (!last) return -Infinity; let Z = -Infinity; const Bm = new Map(), be = new Map();
    for (const [c, x] of last) { const z = x - con[c * KK + bos] / SCALE; Z = Z === -Infinity ? z : Math.max(Z, z) + Math.log1p(Math.exp(-Math.abs(Z - z))); be.set(c, -con[c * KK + bos] / SCALE); }
    if (cb) for (const [c, x] of last) cb(null, c * KK + bos, Math.exp(x + be.get(c) - Z)); Bm.set(endState, be);
    if (!cb) return Z;
    for (let i = arcs.length - 1; i >= 0; i--) { const [v, s, e] = arcs[i]; if (al[i] === -Infinity) continue; const b = Bm.get(e)?.get(v.cls); if (b === undefined) continue; const p = Math.exp(al[i] + b - Z); if (p < 1e-5) { /* 小さい寄与は省く */ }
      else cb(v, -1, p);
      let q = Bm.get(s); if (!q) Bm.set(s, (q = new Map())); const inn = b - v.c / SCALE; for (const [c, x] of A.get(s)) { const t = -con[c * KK + v.cls] / SCALE + inn; add(q, c, t); const pe = Math.exp(x + t - Z); if (pe > 1e-5) cb(null, c * KK + v.cls, pe); } }
    return Z;
  }
  step(text, runs, w, lr, l2) {
    const B = this.nodes(text), con = this.constrain(text, B, runs); if (!con) return null;
    const free = []; B.forEach((L, i) => { for (const v of L) free.push([v, i * 32, v.e * 32]); });
    const G = new Map(), Gc = new Map(), ac = (sg) => (v, k, p) => { if (v) { if (v.w) { let g = G.get(v); G.set(v, (g ?? 0) + sg * p); } } else Gc.set(k, (Gc.get(k) ?? 0) + sg * p); };
    const z1 = this.fb(con, text.length * 32, ac(1)), z0 = this.fb(free, text.length * 32, ac(-1)), P = this.p;
    const up = (x, g2, i, g, x0, s) => { g *= w; if (Math.abs(g) < 1e-4) return; g += l2 * (x[i] - x0) / SCALE; g2[i] += g * g; x[i] -= lr * s * g / Math.sqrt(g2[i] + 1); };
    for (const [v, g] of G) if (g) { up(P.rec, P.gr, v.w.r, g, P.rec0[v.w.r], 1); if (v.f) for (const h of v.f) up(P.ctx, P.gx, h, g, 0, 1); }
    for (const [k, g] of Gc) if (g) up(P.con, P.gc, k, g, P.con0[k], .5);
    return z0 - z1;
  }
}
