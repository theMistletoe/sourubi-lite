// ITA コーパス（評価専用、パブリックドメイン）で、文全体の読みが正しい割合を比べる。リポジトリの直下で実行する。
// 事前に work/ へ取得: https://github.com/mmorise/ita-corpus の emotion_transcript_utf8.txt と recitation_transcript_utf8.txt
import { readFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { loadSync } from '../src/index.js'; import { tokenizeAll } from '../eval/engines/kuromoji.mjs'; import { toHira } from '../eval/lib.mjs';
const L = ['emotion', 'recitation'].flatMap((f) => readFileSync(`work/${f}_transcript_utf8.txt`, 'utf8').split('\n')).filter((l) => l.includes(':')).map((l) => { const [t, y] = l.slice(l.indexOf(':') + 1).split(','); return { t: t.replace(/\([^)]*\)/g, ''), y }; });
const norm = (s) => toHira(s ?? '').replace(/[^ぁ-ゖ]/g, '').replace(/は/g, 'わ').replace(/へ/g, 'え').replace(/を/g, 'お').replace(/づ/g, 'ず').replace(/ぢ/g, 'じ');
const T = L.map((x) => x.t), m = loadSync(readFileSync('model/sourubi-lite.bin')), py = (n) => JSON.parse(spawnSync('.venv/bin/python', ['eval/engines/python_engines.py', n], { input: JSON.stringify(T), maxBuffer: 1 << 28, encoding: 'utf8' }).stdout);
const K = /[\u3400-\u9fff々]/, y = (t) => t.map(([w, r]) => (K.test(w) ? r ?? '×' : w)).join('');
const E = { 'sourubi-lite': T.map((s) => m.ruby(s).map((x) => [x.text, x.ruby])), kuromoji: await tokenizeAll(T), Sudachi: py('sudachiC'), UniDic: py('unidic') };
// 長音の書き方（とう／とー、えい／えー、おお／おー）をそろえる
const lng = (s) => norm(s.replace(/ー/g, '')).replace(/([おこそとのほもよろごぞどぼぽょをお])[うお]/g, '$1').replace(/([えけせてねめれげぜでべぺへ])[いえ]/g, '$1').replace(/([うくすつぬふむゆるぐずぶぷゅ])う/g, '$1').replace(/([あかさたなまやらわがざだばぱゃ])あ/g, '$1').replace(/([いきしちにひみりぎじびぴ])い/g, '$1').replace(/ゆ(?=う?[わっ])/g, 'い');
for (const [k, v] of Object.entries(E)) console.log(k, '長音をそろえて', v.filter((t, i) => lng(y(t)) === lng(L[i].y)).length + '/' + L.length);
