# sourubi-lite

漢字を含む日本語の文に総ルビを付ける、1.5MB以下のモデルとJavaScriptのライブラリです。ブラウザ、Node.js、Cloudflare Workers の中だけで動き、推論用のサーバーは要りません。

```js
model.ruby('取り消された変更');
// [{ text: '取', ruby: 'と' }, { text: 'り' }, { text: '消', ruby: 'け' }, { text: 'された' }, { text: '変更', ruby: 'へんこう' }]
```

- `text` をつなぐと、必ず元の文に戻ります。
- `{ confidence: true }` を渡すと、読みごとの自信度（0〜1）も返します。
- `{ minConfidence: 0.8 }` を渡すと、自信度が 0.8 未満の読みを付けません。
- `1日（ついたち）` のように分けられない読みは、数字も含めて1つにまとめます。
- 句点や改行がない文は、約400字ごとに読点などの位置で区切って解析します。

## 使い方

```bash
npm install sourubi-lite
```

モデルは `sourubi-lite/model.bin` として入っています。渡し方は環境ごとに違います。

### Vite、Webpack 5、Next.js（ブラウザ側）

```js
import { load } from 'sourubi-lite';

const model = await load(new URL('sourubi-lite/model.bin', import.meta.url));
```

Vite 6 以前の標準の設定では、ファイルの最上位に `await` を書けません。関数の中で呼んでください。

### Node.js

```js
import { readFileSync } from 'node:fs';
import { loadSync } from 'sourubi-lite';

const model = loadSync(readFileSync(new URL(import.meta.resolve('sourubi-lite/model.bin'))));
```

CommonJS では `readFileSync(require.resolve('sourubi-lite/model.bin'))` を渡します。Next.js のサーバー側ではどちらも使えないので、`node_modules/sourubi-lite/model/sourubi-lite.bin` のパスを `process.cwd()` から組み立てて読みます。

### Cloudflare Workers

```js
import { loadSync } from 'sourubi-lite';
import bin from 'sourubi-lite/model.bin';

const model = loadSync(bin); // リクエストの処理の中ではなく、ファイルの最上位で読み込む
export default { fetch: () => Response.json(model.ruby('変更')) };
```

### esbuild

`--format=esm --loader:.bin=file --public-path=/assets/` のように、出力した JavaScript を置く場所を `--public-path` で指定します。

```js
import { load } from 'sourubi-lite';
import url from 'sourubi-lite/model.bin';

const model = await load(url);
```

### ビルドの道具を使わないブラウザ

`src/index.js`、`src/counters.js`、`model/sourubi-lite.bin` を自分のサイトに置きます。

```html
<script type="module">
import { load } from '/sourubi-lite/src/index.js';
const model = await load('/sourubi-lite/model/sourubi-lite.bin');
</script>
```

モデルは圧縮していない形（約3.9MB）で入っています。配信するときは brotli か gzip で圧縮してください。サーバー側で圧縮できないときは、gzip で圧縮したファイルをそのまま `load()` に渡せます。

## 正解率

漢字が続くまとまりごとに、読みが完全に一致した割合です。ITA コーパスだけは、文全体の読みが正しい文の数です。

| 方式 | 朗読用の文（ROHAN4600 の最終テスト用） | 一般の文（300文） | 技術記事の要約文（300文） | ITA コーパス |
|---|---|---|---|---|
| sourubi-lite | 96.70% | 99.31% | 99.62%（調整前 98.93%） | 389/424 |
| Sudachi core | 95.90% | 97.65% | 97.69% | 359/424 |
| UniDic-lite | 95.41% | 96.79% | 98.28%（正解の元なので参考値） | 347/424 |
| kuromoji.js | 94.41% | 97.02% | 96.13% | 359/424 |

大きさは次のとおりです。

| 方式 | 圧縮後 | 展開後 |
|---|---|---|
| sourubi-lite（コードを含む） | 1.45MB（brotli） | 3.9MB |
| kuromoji.js の辞書 | 17.8MB（gzip） | 100MB |
| UniDic-lite | 47MB（PyPI の配布ファイル） | 260MB |
| Sudachi core | 77MB（PyPI の配布ファイル） | 202MB |

比べるときは次の点に注意してください。

- 比べた相手は、総ルビ専用ではない形態素解析器です。SudachiPy 0.7.0 と SudachiDict core 20261015（C モード）、unidic-lite 1.0.8、kuromoji.js 0.1.2 を、数の読みの規則などを足さずに使いました。ニューラルネットを使う読み推定モデルとは比べていません。
- 朗読用の文は、ROHAN4600 の半分で測りました。設定と重点的に扱う語は、もう半分の開発用の点数と間違いを見て選びました。
- 一般の文の値は最初に測ったものです。その後の修正で 99.54% になりました。
- 技術記事の点数は、この300文の間違いを参考に規則や語を足した後の値なので、高めに出ます。文は公開していないため、第三者は同じ測定をできません。
- 差の多くは「2人」「10日」のような数字の後の読みです。技術記事で数字の直後を除くと、sourubi-lite 99.58%、Sudachi 99.52% で、ほぼ同じです。
- 一般の文と、技術記事の読みの正解は AI が付けたもので、人による確認はしていません。
- ITA コーパスは「私」を「わたし」と読む前提の正解です。「わたくし」も正解にすると、Sudachi は 378、UniDic-lite は 370 です。

測り方と注意は [results/progress.md](results/progress.md) にあります。

## 苦手なもの

- 文の意味から判断する読み（「最中を食べる」の「もなか」を「さいちゅう」、「鹿の角」の「つの」を「かく」と読むなど）
- 人名と、珍しい地名
- 古い文章と旧仮名遣い

医療や法律のように、間違いが許されない用途では、人が読みを確認してください。「聾」「盲」などの字には、人を傷つける古い読みを付けないようにしています。

## 再現方法

```bash
npm ci
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
node --test
```

学習からやり直す手順です。

```bash
train/fetch.sh /path/to/corpora
.venv/bin/python -I train/extract.py /path/to/corpora /path/to/corpora/sentences.tsv
for k in 0 1 2 3; do .venv/bin/python train/label.py /path/to/corpora/sentences.tsv /path/to/corpora/lab.$k.jsonl $k 4 & done; wait
mkdir -p work && .venv/bin/python build/sudachi_dump.py work/sudachi.tsv
node --max-old-space-size=6000 build/mklex.mjs 40000 1200
node --max-old-space-size=8000 train/train.mjs '{"corpora":"/path/to/corpora","sample":0.3,"tw":0.3,"epochs":2,"l2":0.01}'
node --max-old-space-size=4000 build/export.mjs
```

4つのスレッドが同時に重みを更新するため、学習し直すと結果がわずかに変わります。

## AI が作った部分

- 学習に使った文のうち4,185文と、その読み（`train/authored/`）
- 評価に使った一般の文300文と、その読み（`data/general-sentences.tsv`）。学習には使っていません。
- 技術記事300文の読みの正解の見直し
- コードの大部分

いずれも AI（Claude）が作りました。文と読みは、人による確認をしていません。

## ライセンス

コード、学習した重み、書き下ろしの文、試験の一覧は MIT License です。モデルには、これに加えて元の辞書（IPADIC、SudachiDict）の条件が付きます。モデルを自分のサイトなどで配信するときは、[NOTICE.md](NOTICE.md) と [licenses/](licenses/) の内容も一緒に置き、そこへのリンクを載せてください。画面に載せる文の例です。

> ルビは sourubi-lite で付けています。IPADIC（Copyright 2000, 2001, 2002, 2003 Nara Institute of Science and Technology）と SudachiDict（Copyright (c) 2017-2023 Works Applications Co., Ltd.）を加工したデータを含みます。条件文は NOTICE にあります。

`data/rohan/` は [ROHAN4600](https://github.com/mmorise/rohan4600)（CC0 1.0）です。評価にだけ使い、学習には使っていません。

学習に使った文は [docs/training-data.md](docs/training-data.md) にまとめています。
