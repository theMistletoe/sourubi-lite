# sourubi-lite

漢字を含む日本語の文に総ルビを付ける、1.5MB以下のモデルとJavaScriptのライブラリです。ブラウザ、Node.js、Cloudflare Workers の中だけで動き、推論用のサーバーは要りません。まだ公開前です。

```js
import { load } from 'sourubi-lite';
const model = await load('/sourubi-lite.bin'); // URL か、モデルの中身（ArrayBuffer など）
model.ruby('取り消された変更');
// [{ text: '取', ruby: 'と' }, { text: 'り' }, { text: '消', ruby: 'け' }, { text: 'された' }, { text: '変更', ruby: 'へんこう' }]
```

- `text` をつなぐと、必ず元の文に戻ります。
- `{ confidence: true }` を渡すと、読みごとの自信度（0〜1）も返します。
- `{ minConfidence: 0.8 }` を渡すと、自信度が 0.8 未満の読みを付けません。
- `1日（ついたち）` のように分けられない読みは、数字も含めて1つにまとめます。
- Node.js では `loadSync(readFileSync('sourubi-lite.bin'))` のように、ファイルの中身を渡します。`load()` に `file:` の URL は渡せません。
- 句点や改行がない文は、約400字ごとに読点などの位置で区切って解析します。
- モデルは圧縮していない形で入っています。配信するときは brotli か gzip で圧縮してください。

## 正解率

| 方式 | サイズ | ROHAN4600（最終テスト用） | 技術記事の要約文 | ITA コーパス（文全体が正しい数） |
|---|---|---|---|---|
| sourubi-lite | 1.44MB（brotli） | 96.43% | 99.14% | 351/424 |
| Sudachi core | 193MB（展開後） | 95.90% | 測っていない | 331/424 |
| UniDic-lite | 249MB（展開後） | 95.41% | 測っていない | 320/424 |
| kuromoji.js | 約17MB（gzip） | 94.41% | 96.13% | 334/424 |

測り方と注意は [results/progress.md](results/progress.md) にあります。

## 苦手なもの

- 文の意味から判断する読み（「人気のない夜道」の「ひとけ」を「にんき」と読むなど）
- 人名と、珍しい地名
- 古い文章と旧仮名遣い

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
node --max-old-space-size=6000 build/mklex.mjs 40000
node --max-old-space-size=8000 train/train.mjs '{"corpora":"/path/to/corpora","sample":0.3,"tw":0.3,"epochs":2,"l2":0.01}'
node --max-old-space-size=4000 build/export.mjs
```

4つのスレッドが同時に重みを更新するため、学習し直すと結果がわずかに変わります。

## ライセンス

コードは MIT です。モデルには、元の辞書（IPADIC、SudachiDict）の条件が付きます。モデルを自分のサイトなどで配信するときは、[NOTICE.md](NOTICE.md) と [licenses/](licenses/) の内容も一緒に置き、そこへのリンクを載せてください。

`data/rohan/` は [ROHAN4600](https://github.com/mmorise/rohan4600)（CC0 1.0）です。評価にだけ使い、学習には使っていません。

学習に使った文は [docs/training-data.md](docs/training-data.md) にまとめています。
