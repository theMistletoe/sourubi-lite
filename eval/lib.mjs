// 採点の共通部品。どのエンジンも [表層, 読み] の並びに変換してから同じ関数で採点する。
import { readFileSync } from 'node:fs';

export const KANJI = '[\\u3400-\\u9fff\\uf900-\\ufaff々〆ヶヵ]';
const kanjiRun = new RegExp(`${KANJI}+`, 'g');
const isKanji = new RegExp(`^${KANJI}$`);

export const toHira = (s) =>
  s.replace(/[ァ-ヴ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** ルビ付きテキスト「流(なが)し」を { text, runs: [{ start, end, text, yomi }] } にする。 */
export function parseRuby(annotated) {
  let text = '';
  const parts = [];
  const re = new RegExp(`(${KANJI}+)\\(([^)]*)\\)|\\(([^)]*)\\)|([\\s\\S])`, 'g');
  for (const m of annotated.matchAll(re)) {
    if (m[1] !== undefined) {
      parts.push({ start: text.length, end: text.length + m[1].length, yomi: toHira(m[2]) });
      text += m[1];
    } else if (m[4] !== undefined) text += m[4];
    // m[3]: 漢字以外（ＧＰＵなど）に付いた読みは採点しない
  }
  const runs = [];
  for (const m of text.matchAll(kanjiRun)) {
    const start = m.index, end = start + m[0].length;
    const inside = parts.filter((p) => p.start >= start && p.end <= end);
    const covered = inside.reduce((n, p) => n + p.end - p.start, 0);
    if (covered !== end - start) throw new Error(`読みのない漢字: ${text}`);
    runs.push({ start, end, text: m[0], yomi: inside.map((p) => p.yomi).join('') });
  }
  return { text, runs };
}

/** ROHAN4600。文番号の末尾 0〜4 が開発用(dev)、5〜9 が最終テスト用(test)。 */
export function loadRohan(split = 'all') {
  const url = new URL('../data/rohan/Rohan4600_transcript_utf8.txt', import.meta.url);
  const out = [];
  for (const line of readFileSync(url, 'utf8').split('\n')) {
    const m = /^ROHAN4600_(\d+):([^,]*),/.exec(line);
    if (!m) continue;
    const half = Number(m[1]) % 10 < 5 ? 'dev' : 'test';
    if (split !== 'all' && split !== half) continue;
    out.push({ id: m[1], half, ...parseRuby(m[2]) });
  }
  return out;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = new Map();

/** 1語の読みを、語の中の漢字のまとまりごとに分ける。分けられなければ null。 */
export function splitReading(surface, reading) {
  let c = cache.get(surface);
  if (!c) {
    const segs = surface.match(new RegExp(`${KANJI}+|[ぁ-ゖァ-ヴー]+|[^ぁ-ゖァ-ヴー]`, 'gu')) ?? [];
    const src = segs.map((s) =>
      isKanji.test(s[0]) ? '(.+?)' : /[ぁ-ゖァ-ヴー]/.test(s[0]) ? esc(toHira(s)) : '.*?').join('');
    cache.set(surface, (c = new RegExp(`^${src}$`, 'u')));
  }
  const m = c.exec(toHira(reading));
  return m ? m.slice(1) : null;
}

/** [表層, 読み|null] の並びから、文中の漢字のまとまりごとの読みを作る。 */
export function tokensToRuns(text, tokens) {
  const pieces = [];
  let pos = 0;
  for (const [surface, reading] of tokens) {
    const at = text.indexOf(surface, pos);
    if (at < 0) throw new Error(`元の文と合わない語: ${surface} / ${text}`);
    const ms = [...surface.matchAll(kanjiRun)];
    const ys = ms.length && reading ? splitReading(surface, reading) : null;
    ms.forEach((m, i) => pieces.push({ start: at + m.index, end: at + m.index + m[0].length, yomi: ys ? ys[i] : null }));
    pos = at + surface.length;
  }
  return [...text.matchAll(kanjiRun)].map((m) => {
    const start = m.index, end = start + m[0].length;
    const inside = pieces.filter((p) => p.start >= start && p.end <= end);
    const ok = inside.length && inside.every((p) => p.yomi !== null);
    return { start, end, text: m[0], yomi: ok ? inside.map((p) => p.yomi).join('') : null };
  });
}

export function score(gold, predicted) {
  let runs = 0, ok = 0, sents = 0, okSents = 0;
  const errors = [];
  gold.forEach((g, i) => {
    if (!g.runs.length) return;
    sents++;
    let all = true;
    g.runs.forEach((r, j) => {
      runs++;
      const p = predicted[i][j];
      if (p?.start === r.start && p.yomi === r.yomi) ok++;
      else {
        all = false;
        errors.push({ id: g.id, half: g.half, text: r.text, gold: r.yomi, pred: p?.yomi ?? null, sent: g.text });
      }
    });
    if (all) okSents++;
  });
  const p = ok / runs, z = 1.96, d = 1 + (z * z) / runs;
  const mid = (p + (z * z) / (2 * runs)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / runs + (z * z) / (4 * runs * runs))) / d;
  return { runs, ok, acc: p, ci: [mid - half, mid + half], sents, okSents, sentAcc: okSents / sents, errors };
}
