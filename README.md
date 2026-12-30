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

| 方式 | サイズ | 朗読用の文（ROHAN4600 の最終テスト用） | 一般の文（300文） | 技術記事の要約文（300文） | ITA コーパス（文全体が正しい数） |
|---|---|---|---|---|---|
| sourubi-lite | 1.45MB（brotli） | 96.69% | 99.31% | 99.62%（調整前 98.93%） | 380/424 |
| Sudachi core | 202MB（展開後） | 95.90% | 97.65% | 97.69% | 359/424 |
| UniDic-lite | 260MB（展開後） | 95.41% | 96.79% | 98.28%（正解の元なので参考値） | 347/424 |
| kuromoji.js | 約18MB（gzip） | 94.41% | 97.02% | 96.13% | 359/424 |

割合は、漢字が続くまとまりごとに読みが完全に一致したものです。比べるときは次の点に注意してください。

- 技術記事の点数は、この300文の間違いを参考に規則や語を足した後の値なので、高めに出ます。
- 差の多くは「2人」「10日」のような数字の後の読みです。技術記事で数字の直後を除くと、sourubi-lite 99.58%、Sudachi 99.52% で、ほぼ同じです。
- 一般の文と、技術記事の読みの正解は AI が付けたもので、人による確認はしていません。
- ITA コーパスは「私」を「わたし」と読む前提の正解です。「わたくし」も正解にすると、Sudachi は 378、UniDic-lite は 370 です。

測り方と注意は [results/progress.md](results/progress.md) にあります。

## 苦手なもの

- 文の意味から判断する読み（「人気のない夜道」の「ひとけ」を「にんき」と読むなど）
- 人名と、珍しい地名
- 語が続くときの濁り（「人手不足」の「ぶそく」を「ふそく」と読むなど）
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
node --max-old-space-size=6000 build/mklex.mjs 40000 1200
node --max-old-space-size=8000 train/train.mjs '{"corpora":"/path/to/corpora","sample":0.3,"tw":0.3,"epochs":2,"l2":0.01}'
node --max-old-space-size=4000 build/export.mjs
```

4つのスレッドが同時に重みを更新するため、学習し直すと結果がわずかに変わります。

## ライセンス

コードは MIT です。モデルには、元の辞書（IPADIC、SudachiDict）の条件が付きます。モデルを自分のサイトなどで配信するときは、[NOTICE.md](NOTICE.md) と [licenses/](licenses/) の内容も一緒に置き、そこへのリンクを載せてください。

`data/general-sentences.tsv` は、AI（Claude）が評価のために書いた文です。学習には使っていません。

`data/rohan/` は [ROHAN4600](https://github.com/mmorise/rohan4600)（CC0 1.0）です。評価にだけ使い、学習には使っていません。

学習に使った文は [docs/training-data.md](docs/training-data.md) にまとめています。
