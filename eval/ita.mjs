// ITA コーパス（評価専用、パブリックドメイン）で、文全体の読みが正しい割合を比べる。リポジトリの直下で実行する。
// 事前に取得: mkdir -p work && for f in emotion recitation; do curl -sfo work/${f}_transcript_utf8.txt https://raw.githubusercontent.com/mmorise/ita-corpus/994844bcac6925c900fd4ab45beab11b0b9ea7bd/${f}_transcript_utf8.txt; done
import { readFileSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { loadSync } from '../src/index.js'; import { tokenizeAll } from '../eval/engines/kuromoji.mjs'; import { toHira } from '../eval/lib.mjs';
const L = ['emotion', 'recitation'].flatMap((f) => readFileSync(`work/${f}_transcript_utf8.txt`, 'utf8').split('\n')).filter((l) => l.includes(':')).map((l) => { const [t, y] = l.slice(l.indexOf(':') + 1).split(','); return { t: t.replace(/\([^)]*\)/g, ''), y }; });
const norm = (s) => toHira(s ?? '').replace(/[^ぁ-ゖ]/g, '').replace(/は/g, 'わ').replace(/へ/g, 'え').replace(/を/g, 'お').replace(/づ/g, 'ず').replace(/ぢ/g, 'じ');
const T = L.map((x) => x.t), m = loadSync(readFileSync('model/sourubi-lite.bin')), py = (n) => JSON.parse(spawnSync('.venv/bin/python', ['eval/engines/python_engines.py', n], { input: JSON.stringify(T), maxBuffer: 1 << 28, encoding: 'utf8' }).stdout);
const K = /[\u3400-\u9fff々]/, y = (t) => t.map(([w, r]) => (K.test(w) ? r ?? '×' : w)).join('');
const E = { 'sourubi-lite': T.map((s) => m.ruby(s).map((x) => [x.text, x.ruby])), kuromoji: await tokenizeAll(T), Sudachi: py('sudachiC'), UniDic: py('unidic') };
// 書き方の違いをそろえる。「いう」と「ゆう」を同じにし、長音（とう、とー、とお）は、変わらなくなるまで縮める
const once = (s) => s.replace(/([おこそとのほもよろごぞどぼぽょを])[うお]/g, '$1').replace(/([えけせてねめれげぜでべぺへ])[いえ]/g, '$1').replace(/([うくすつぬふむゆるぐずぶぷゅ])う/g, '$1').replace(/([あかさたなまやらわがざだばぱゃ])あ/g, '$1').replace(/([いきしちにひみりぎじびぴ])い/g, '$1');
const lng = (s) => { let a = norm(s.replace(/ー/g, '')).replace(/いう/g, 'ゆう').replace(/ゆ(?=[わっ])/g, 'い'), b; while ((b = once(a)) !== a) a = b; return a; };
const res = {}; for (const [k, v] of Object.entries(E)) { const n = (f) => v.filter((t, i) => lng(f(y(t))) === lng(L[i].y)).length; res[k] = { ok: n((x) => x), okWatashi: n((x) => toHira(x).replace(/わたくし/g, 'わたし')), sentences: L.length }; }
console.log(res); writeFileSync(new URL('../results/ita.json', import.meta.url), JSON.stringify(res, null, 1) + '\n');
