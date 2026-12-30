import { loadEntries, loadMatrix } from './ipadic.mjs';
import { KANJI } from '../eval/lib.mjs';
const E = loadEntries(), K = new RegExp(KANJI);
console.log('entries', E.length, 'left!=right', E.filter(e=>e.left!==e.right).length, 'surfaces', new Set(E.map(e=>e.surface)).size);
const g = {};
for (const e of E) { const k = K.test(e.surface) ? 'kanji' : /^[ァ-ヴー・]+$/.test(e.surface) ? 'kata' : /^[ぁ-ゖー]+$/.test(e.surface) ? 'hira' : 'other';
  const p = e.pos[0] + '/' + e.pos[1] + (e.pos[1]==='固有名詞' ? '/'+e.pos[2] : ''); (g[p] ??= {})[k] = (g[p][k] ?? 0) + 1; }
console.table(Object.fromEntries(Object.entries(g).sort((a,b)=>Object.values(b[1]).reduce((x,y)=>x+y)-Object.values(a[1]).reduce((x,y)=>x+y)).slice(0,28)));
const trip = new Set(E.filter(e=>K.test(e.surface)).map(e=>e.surface+'\t'+e.yomi)); console.log('kanji (surface,yomi)', trip.size, 'kanji surfaces', new Set([...trip].map(x=>x.split('\t')[0])).size);
