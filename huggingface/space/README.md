---
title: sourubi-lite
sdk: static
app_file: index.html
colorFrom: gray
colorTo: blue
pinned: false
short_description: 日本語の文にルビを付けます。文は送信しません。
license: other
license_name: sourubi-lite-model-terms
license_link: LICENSE
models:
- OWNER/sourubi-lite
tags:
- japanese
- furigana
---

# sourubi-lite デモ

入力した日本語の文に、ブラウザの中でルビを付けます。入力した文は送信しません。

- モデル: [OWNER/sourubi-lite](https://huggingface.co/OWNER/sourubi-lite)
- コード: [theMistletoe/sourubi-lite](https://github.com/theMistletoe/sourubi-lite)（MIT License）

モデルのファイルは、このリポジトリに入れたものを相対パスで読みます。読む場所を変えるときは、`index.html` の `MODEL_URL` を書き換えてください。

モデルには IPADIC と SudachiDict の条件が付きます。`LICENSE`、`NOTICE.md`、`licenses/` を見てください。
