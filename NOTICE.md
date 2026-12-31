# 第三者の成果物について

MIT License は、このプロジェクトで作った部分（コード、学習した重み、書き下ろしの文、テスト用の一覧）に適用します。モデル（`model/sourubi-lite.bin`）は次の辞書を加工して作ったので、それぞれの条件も適用されます。

モデルだけを自分のサイトなどで配信するときも、このファイルと `licenses/` の内容を一緒に置き、そこへのリンクを載せてください。

- **mecab-ipadic-2.7.0-20070801**: Copyright 2000, 2001, 2002, 2003 Nara Institute of Science and Technology. All Rights Reserved. 条件文は `licenses/IPADIC-COPYING.txt` にあります。npm の `mecab-ipadic-seed` から取得しました。
- **SudachiDict core 20261015**（https://github.com/WorksApplications/SudachiDict ）: Copyright (c) 2017-2023 Works Applications Co., Ltd. Apache License 2.0（`licenses/Apache-2.0.txt`）。UniDic と NEologd に関する表示は `licenses/SudachiDict-LEGAL.txt` にあります。語を選び、読みと品詞だけを取り出して加工しました。

読みを付ける作業には UniDic-lite 1.0.8（https://github.com/polm/unidic-lite ）も使いました。条件文は `licenses/UniDic-BSD.txt` にあります（パッケージの `dicdir/BSD` の写し）。

リポジトリの `build/hard-words.tsv` は、SudachiDict core 20261015 から機械的に選んだ語と読みの一覧です。Apache License 2.0 の条件が適用されます。

## 評価に使った文

リポジトリの `data/rohan/` は ROHAN4600（https://github.com/mmorise/rohan4600 、CC0 1.0）です。学習には使っていません。

## 学習に使った文

文そのものは配布していません。モデルの重みの調整に、次の文を加工して使いました。

- 日本語版ウィキニュース（https://ja.wikinews.org/ ）とその投稿者。2026-12-01 のダンプ。CC BY 2.5、CC BY 4.0（2005-09-25 より前は CC BY 2.1 JP またはパブリックドメイン）
- PHP マニュアル（https://github.com/php/doc-ja ）: Copyright © 1997-present the PHP Documentation Group、PHP マニュアル翻訳プロジェクト。CC BY 3.0 以降
- Ruby リファレンスマニュアル（https://github.com/rurema/doctree ）: rurema project。CC BY 3.0
- OpenTelemetry 文書（https://github.com/open-telemetry/opentelemetry.io ）: © OpenTelemetry Authors。CC BY 4.0
- Kubernetes 文書（https://github.com/kubernetes/website ）: The Kubernetes Authors。CC BY 4.0
- React 文書（https://github.com/reactjs/ja.react.dev ）: react.dev の貢献者と ja.react.dev の翻訳者。CC BY 4.0
- アーキテクチャガイドライン（https://github.com/future-architect/arch-guidelines ）: フューチャー株式会社。CC BY 4.0
- JavaScript Primer（https://github.com/js-primer/js-primer ）: Copyright © 2016-present jsprimer project。CC BY 4.0
- Vue.js 文書（https://github.com/vuejs-translations/docs-ja ）: Copyright © 2019-present, Yuxi (Evan) You and Vue documentation contributors。CC BY 4.0
- The Rust Programming Language 日本語版（https://github.com/rust-lang-ja/book-ja ）: Copyright © 2010-2020 The Rust Project Developers。MIT または Apache-2.0
- Common Voice の日本語文（https://github.com/common-voice/common-voice ）: Mozilla Common Voice。CC0 1.0

ライセンスの場所: [CC BY 2.1 JP](https://creativecommons.org/licenses/by/2.1/jp/)、[CC BY 2.5](https://creativecommons.org/licenses/by/2.5/)、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)、[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
