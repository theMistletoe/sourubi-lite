// 学習データを [文, まとまりごとの読み(不明なら null), 重み] にそろえる。
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { parseRuby, tokensToRuns } from '../eval/lib.mjs';
// 2つの辞書がそろって偏る語は、教師の答えを使わない（開発用の間違いから選んだ）
export const BIAS = new Set(['私', '日本', '何', '言', '明日', '行', '後', '他', '主', '家', '間', '上', '下', '中', '方', '辛', '開', '止', '入', '抱', '描', '汚', '避', '怒', '昨日', '一日', '人気', '今日', '来']);
const FIXED = /[聾盲唖啞癩跛躄]|.不足|.日和/; // 辞書の読みを build/fixes.mjs で直した字と語
export function loadTeacher(dir, limit = Infinity) {
  const out = [], n = [0, 0];
  for (const f of readdirSync(dir).filter((x) => /^lab\.\d+\.jsonl$/.test(x)).sort()) for (const l of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) {
    if (!l || out.length >= limit) continue; const [src, s, a, b] = JSON.parse(l);
    let A, B; try { A = tokensToRuns(s, a); B = tokensToRuns(s, b); } catch { continue; }
    const runs = A.map((r, i) => { n[1]++; const y = r.yomi, ok = y !== null && y === B[i].yomi && /^[ぁ-ゖー]+$/.test(y) && !BIAS.has(r.text) && !(r.text.includes('日本') && y.includes('にっぽん')) && !FIXED.test(r.text) && !/[0-9０-９]/.test(s[r.start - 1] ?? ''); if (ok) n[0]++; return { start: r.start, end: r.end, yomi: ok ? y : null }; });
    if (runs.some((r) => r.yomi)) out.push({ text: s, runs, w: src === 'news' || src === 'cv' ? 1.5 : 0.7, src });
  }
  return { data: out, agreed: n[0], runs: n[1] };
}
export function loadAuthored(dir, evalTexts = new Set()) {
  const out = []; let bad = 0; if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.txt'))) for (const l of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) {
    if (!l.trim()) continue; try { const g = parseRuby(l.trim()); if (evalTexts.has(g.text)) continue; out.push({ text: g.text, runs: g.runs, w: 3, src: f.slice(0, -4) }); } catch { bad++; }
  }
  if (bad) console.log('読めない書き下ろし文', bad); return out;
}
