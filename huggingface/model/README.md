---
language:
- ja
license: other
license_name: sourubi-lite-model-terms
license_link: LICENSE
library_name: sourubi-lite
pipeline_tag: token-classification
tags:
- japanese
- furigana
- ruby
- yomi
- g2p
- crf
- javascript
- browser
---

# sourubi-lite

漢字を含む日本語の文に、ひらがなのルビを付けるモデルです。JavaScript のライブラリ [`sourubi-lite`](https://github.com/theMistletoe/sourubi-lite) で読み込みます。ブラウザ、Node.js、Cloudflare Workers の中で動き、推論用のサーバーは要りません。

- 入力: 日本語の文
- 出力: 文を区切った並び。漢字の部分には、ひらがなの読みが付きます。
- ダウンロードする大きさ: 1.59MB（gzip）
- 試す: [デモ](https://huggingface.co/spaces/OWNER/sourubi-lite)

```
4月1日に、友達と二人で京都へ行った。
→ 4月（がつ）1日（ついたち）に、友達（ともだち）と二人（ふたり）で京都（きょうと）へ行（い）った。
```

**English summary.** sourubi-lite adds furigana (hiragana readings) to kanji in Japanese text. It is a dictionary-based lattice model with CRF-trained weights, not a neural network. It runs in browsers, Node.js and Cloudflare Workers through the `sourubi-lite` JavaScript library; it does not work with Transformers. The download is 1.59 MB gzipped. Some training sentences, and the reference readings for two of the four test sets, were written or corrected by an AI and have not been checked by a person. The score on technical articles was measured after fixing errors found in that same test set. The model file is covered by the terms of the IPADIC and SudachiDict dictionaries; see [LICENSE](LICENSE).

## ファイル

| ファイル | 大きさ | 用途 |
|---|---:|---|
| `sourubi-lite.srb.gz` | 1,585,518 バイト | ブラウザ向け。gzip で圧縮したもの |
| `sourubi-lite.srb` | 3,893,041 バイト | Node.js など向け。圧縮していないもの |
| `SHA256SUMS` | | 上の2つの検査値 |
| `LICENSE`、`NOTICE.md`、`licenses/` | | 辞書の条件、著作権表示、学習に使った文の出典 |

`.srb` はこのライブラリだけで使う形式です。Python の pickle ではなく、読み込んでもコードは実行されません。

## 使い方

ライブラリを入れます。

```bash
npm install sourubi-lite
```

### ブラウザ

`sourubi-lite.srb.gz` を自分のサイトに置き、その場所を渡します。gzip は読み込むときに、ブラウザの `DecompressionStream`（Chrome 80、Safari 16.4、Firefox 113 以降）で展開します。Vite などの道具を使うときの書き方は [GitHub の README](https://github.com/theMistletoe/sourubi-lite#readme) にあります。

```js
import { load } from 'sourubi-lite';

const model = await load('/sourubi-lite.srb.gz');

model.ruby('取り消された変更');
// [{ text: '取', ruby: 'と' }, { text: 'り' }, { text: '消', ruby: 'け' }, { text: 'された' }, { text: '変更', ruby: 'へんこう' }]
```

`text` をつなぐと、必ず元の文に戻ります。

### Node.js

```bash
hf download OWNER/sourubi-lite sourubi-lite.srb --local-dir .
```

```js
import { readFileSync } from 'node:fs';
import { loadSync } from 'sourubi-lite';

const model = loadSync(readFileSync('sourubi-lite.srb'));
model.ruby('取り消された変更');
```

利用者の多いサイトから、このページのファイルを直接読むことは勧めません。Hugging Face には回数と転送量の制限があります。

### 自信度

```js
model.ruby('人気のない夜道', { confidence: true });
// [{ text: '人気', ruby: 'ひとけ', confidence: 0.777 }, { text: 'のない' }, { text: '夜道', ruby: 'よみち', confidence: 1 }]

model.ruby('人気のない夜道', { minConfidence: 0.9 });
// [{ text: '人気のない' }, { text: '夜道', ruby: 'よみち' }]
```

自信度は目安です。正解の確率に合わせた調整はしていません。間違った読みに高い値が付くこともあります。

## 正解率

漢字が続くまとまりごとに、読みが完全に一致した割合です。ITA コーパスだけは、文全体の読みが正しい文の数です。

| 方式 | 朗読用の文 | 一般の文 | 技術記事の要約文 | ITA コーパス |
|---|---:|---:|---:|---:|
| sourubi-lite | 96.69% | 99.54%（調整後の値。調整前は 99.31%） | 99.62%（調整後の値。調整前は 98.93%） | 388/424 |
| Sudachi core | 95.90% | 97.65% | 97.69% | 359/424 |
| UniDic-lite | 95.41% | 96.79% | 98.28%（参考値） | 347/424 |
| kuromoji.js | 94.41% | 97.02% | 96.13% | 359/424 |

それぞれの測り方と、点数を読むときの注意です。

- **朗読用の文**: [ROHAN4600](https://github.com/mmorise/rohan4600) の半分、8,600か所です。sourubi-lite の95%区間は 96.29〜97.04% です。設定や重点的に扱う語は、もう半分の開発用の点数と間違いを見て選びました。
- **一般の文**: 300文、1,744か所です。文も正解も AI が作り、人は確認していません。学習に使った書き下ろし文も AI が書いたので、点数が高めに出ている可能性があります。調整前の値は、前の版のモデルで最初に測ったものです。その後、この文の間違いを見て語と例文を足したので、今の値は高めに出ます。
- **技術記事の要約文**: 300文、1,862か所です。この300文の間違いを参考に規則、例文、語を直した後の値なので、高めに出ます。正解は UniDic-lite の読みを元に AI が43か所を見直したもので、人の確認は済んでいません。文は公開していません。
- 技術記事での差の多くは、「2人」「10日」のような数字の後の読みです。数字の直後を除くと、sourubi-lite 99.58%、Sudachi 99.52%、UniDic-lite 99.46% で、ほぼ同じです。
- **ITA コーパス**: 「私」を「わたし」と読む前提の正解です。「わたくし」も正解にすると、Sudachi は 378、UniDic-lite は 370 になります。

比べた相手は、辞書を使う形態素解析器だけです。ニューラルネットを使う読み推定モデルとは比べていません。

採点の手順は [results/progress.md](https://github.com/theMistletoe/sourubi-lite/blob/main/results/progress.md) にあります。

## 速さ

Chromium の CPU を4倍遅くして測った値です。

| 項目 | 結果 |
|---|---|
| 起動 | 86〜204ms（10回測り、各回5度起動した50回の範囲） |
| 60字の変換（95パーセンタイル） | 10回測って 0.8〜1.0ms |
| 450字の変換（95パーセンタイル） | 2.1〜4.0ms |
| 増えるメモリ（V8 のヒープ） | 約9.3MB |

起動の時間に、ダウンロードと gzip の展開は含みません。自信度も返す場合、60字の変換は95パーセンタイルで 4.2〜7.1ms です。Safari の製品版では確認していません。

## 苦手なもの

次の例は、このモデルが実際に間違えるものです。

| 文 | 正しい読み | モデルの読み |
|---|---|---|
| 最中を食べる。 | もなか | さいちゅう |
| 一行で書く。 | いちぎょう | いっこう |
| 心中を察する。 | しんちゅう | しんじゅう |
| 小鳥遊さんに会う。 | たかなし | ことりゆう |

- 人名と珍しい地名は、よく間違えます。本人の読みと違うことがあります。
- 古い文章と旧仮名遣いには向きません。
- 医療や法律のように、間違いが許されない用途では、人が読みを確認してください。
- 読み上げ用の発音やアクセントは出しません。

## 仕組み

約38.9万語の辞書で読みの候補を出し、語のつながりと前後の文字の重みを足して、最も合う組み合わせを選びます。重みは条件付き確率場（CRF）で学習しました。数と助数詞は規則で読みます。ニューラルネットは使っていません。

## 学習に使ったもの

- **辞書**: IPADIC と SudachiDict から語を選び、読みと品詞を取り出しました。
- **公開されている文**: 1回の学習に約5.6万文を使い、選ぶ文を変えて4回学習した重みを平均しました。日本語版ウィキニュース、PHP・Ruby・Kubernetes・React などの技術文書、Common Voice の日本語文から取りました。読みは人が付けたものではありません。Sudachi と UniDic の答えが一致した箇所だけに、その読みを付けています。
- **AI が書いた文**: 4,274文です。文も読みも AI（Claude）が書き、人は確認していません。

ROHAN4600 の文は学習に使っていません。学習に使った文そのものは配布していません。すべての出典は [NOTICE.md](NOTICE.md) にあります。

## ライセンス

モデルのファイルには、元の辞書の条件が付きます。

- IPADIC: 奈良先端科学技術大学院大学（NAIST）の条件
- SudachiDict: Apache License 2.0。この辞書に含まれる UniDic の部分は BSD 3-Clause

モデルを配布したり、自分のサイトに置いたりするときは、`LICENSE`、`NOTICE.md`、`licenses/` も一緒に置き、そこへのリンクを載せてください。辞書に由来しない部分（学習した重みなど）と JavaScript のライブラリは MIT License です。

## 問い合わせ

読みの間違いや不具合は、[GitHub の Issues](https://github.com/theMistletoe/sourubi-lite/issues) に書いてください。
