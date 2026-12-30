// doparss の要約文から採点用の300文を選ぶ（読み取りだけ）。本文は data/private/ に置き、Git には記事番号だけを残す。
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { KANJI } from './lib.mjs';
const DB = process.env.DOPARSS_D1_ID, ACC = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!DB || !ACC) throw new Error('DOPARSS_D1_ID と CLOUDFLARE_ACCOUNT_ID が必要です');
const sql = "SELECT id, video FROM items WHERE status='ready' AND video IS NOT NULL ORDER BY (id * 7919) % 1000003 LIMIT 500";
const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database/${DB}/query`, {
  method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? 'proxy'}` }, body: JSON.stringify({ sql }) });
const j = await r.json(); if (!j.success) throw new Error(JSON.stringify(j.errors));
const h = (s) => createHash('sha256').update(s).digest('hex'), runs = new RegExp(`${KANJI}+`, 'g');
const digit = new RegExp(`[0-9０-９]${KANJI}`), one = [];
for (const { id, video } of j.result[0].results) {
  const v = JSON.parse(video), c = [];
  for (const cut of v.cuts ?? []) for (const s of (cut.sub ?? '').split(/(?<=。)/)) if (s.length >= 20 && s.length <= 80 && (s.match(runs) ?? []).length >= 3) c.push(s.trim());
  c.sort((a, b) => (h(a) < h(b) ? -1 : 1));
  if (c.length) one.push({ id, text: c[0], alt: c.find((s) => digit.test(s)) }); // 1記事1文
}
// 100文は「数字＋漢字」を含む文、残りは無作為
const num = one.filter((x) => x.alt).slice(0, 100).map((x) => ({ id: x.id, text: x.alt })), used = new Set(num.map((x) => x.id));
const pick = [...num, ...one.filter((x) => !used.has(x.id)).slice(0, 200).map(({ id, text }) => ({ id, text }))];
mkdirSync(new URL('../data/private/', import.meta.url), { recursive: true });
writeFileSync(new URL('../data/private/articles.json', import.meta.url), JSON.stringify(pick, null, 1));
writeFileSync(new URL('../data/article-ids.json', import.meta.url), JSON.stringify(pick.map((x) => ({ id: x.id, sha256: h(x.text) }))) + '\n');
console.log('記事', one.length, '選んだ文', pick.length, '数字＋漢字を含む文', pick.filter((x) => digit.test(x.text)).length);
