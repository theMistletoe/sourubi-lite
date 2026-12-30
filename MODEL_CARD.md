---
language: ja
license: other
license_name: mit-with-dictionary-notices
license_link: NOTICE.md
tags: [furigana, ruby, japanese, g2p]
---

# sourubi-lite

漢字を含む日本語の文に総ルビを付ける小さなモデルです。使い方と点数は [README](README.md) を参照してください。

## 仕組み

約38.5万語を圧縮した辞書で読みの候補を出し、語のつながりと前後の文字の重みで、最も合う組み合わせを選びます。重みは条件付き確率場（CRF）で学習しました。算用数字の後の助数詞は規則で読みます。

## 学習に使ったもの

- 辞書: IPADIC と SudachiDict
- 公開されている文: 56,089文。読みは、Sudachi と UniDic の答えが一致した箇所だけに付けました。
- AI（Claude）が書いた文と読み: 4,111文。人による確認はしていません。

出典とライセンスは [NOTICE.md](NOTICE.md) と [docs/training-data.md](docs/training-data.md) にあります。文は加工して使いました。

## 限界

- 読みを間違えることがあります。医療や法律など、間違いが許されない用途では人が確認してください。
- 自信度は目安です。正解の確率として調整したものではありません。
- 人名の読みは、本人の読みと違うことがあります。
