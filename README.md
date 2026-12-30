# sourubi-lite

漢字を含む日本語の文に総ルビを付ける、1.5MB以下のモデルです。ブラウザと Node.js の中だけで動く形を目指して開発中で、まだ公開していません。

経過と点数は [results/progress.md](results/progress.md) にあります。

## 再現方法

```bash
npm install
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
node --test
node eval/baselines.mjs   # 比較対象の点数
node build/step2.mjs      # 段階2: IPADIC の全候補を使う基準
node build/pack.mjs       # 段階3: バイナリを書き出し、復元して採点
```

## データ

- `data/rohan/`: [ROHAN4600](https://github.com/mmorise/rohan4600)（CC0）。評価にだけ使い、学習には使いません。
- IPADIC（npm の `mecab-ipadic-seed`）: 辞書の元です。配布時に著作権表示と条件文を同梱します。
