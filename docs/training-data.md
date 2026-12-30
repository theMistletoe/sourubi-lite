# 学習に使う文

状態: 2026-12-30 に依頼者が使用を了承しました。

調査日は2026-12-30です。50件を調べ、別の担当がライセンスの原文を開き直して確認しました。法律の専門家による確認ではありません。

## 選んだ基準

- パブリックドメイン、CC0、または出典を示せば自由に使えるもの（CC BY、MIT など）に限る。
- 継承条件（CC BY-SA）、非営利、改変禁止、条件が不明なものは使わない。
- 現代の日本語で書かれている。

## 使うもの

文の数は調査時の値です。除外条件を適用して取り出した数は、次の節にあります。「推定」は一部のファイルから計算しました。


| 出どころ | 条件 | 文の数 | 除くもの・注意 |
|---|---|---|---|
| [日本語版ウィキニュース](https://dumps.wikimedia.org/jawikinews/) | CC BY 2.5 以降（2005年9月25日より前は CC BY 2.1 JP またはパブリックドメイン） | 約62,450 | ウィキペディア由来や転載の疑いがある255ページ、引用、画像の説明 |
| [PHP マニュアル](https://github.com/php/doc-ja) | CC BY 3.0 以降 | 約60,000（推定） | 未翻訳の英文、コード |
| [Ruby リファレンスマニュアル](https://github.com/rurema/doctree) | CC BY 3.0 | 約36,500 | `refm/` は `manual/` と重なるため使わない |
| [OpenTelemetry](https://github.com/open-telemetry/opentelemetry.io) | CC BY 4.0 | 30,505 | 画像の説明。AIの下書きを人が直した文を含む可能性がある |
| [Kubernetes](https://github.com/kubernetes/website) | CC BY 4.0 | 約26,600 | `content/ja/README.md`。機械翻訳の下書きを人が直した文を含む可能性がある |
| [React](https://github.com/reactjs/ja.react.dev) | CC BY 4.0 | 約14,600 | コード |
| [アーキテクチャガイドライン](https://github.com/future-architect/arch-guidelines) | CC BY 4.0 | 約10,500 | 引用と、その出典の近くの行 |
| [Rust の本](https://github.com/rust-lang-ja/book-ja) | MIT または Apache-2.0 | 6,847（重複を含む） | コード |
| [JavaScript Primer](https://github.com/asciidwango/js-primer) | CC BY 4.0（v5.0.0 以降） | 5,823 | コード |
| [Vue.js](https://github.com/vuejs-translations/docs-ja) | CC BY 4.0（画像を除く） | 約4,300 | 画像 |
| [Common Voice の日本語文](https://github.com/common-voice/common-voice) | CC0 | 9,469 | 戦前の哲学書に似た文と、地名だけの行 |

## 実際に使った量

除外条件を適用して、187,535文を取り出しました。内訳は PHP 38,325、ニュース 28,183、Ruby 27,709、OpenTelemetry 26,108、Kubernetes 22,485、React 13,358、設計ガイドライン 7,853、Common Voice 7,653、Rust 6,567、JavaScript Primer 5,219、Vue 4,075 です。

読みは、Sudachi と UniDic の答えが一致した箇所だけに付けました。技術文書に偏らないよう、学習には無作為に選んだ約3割（56,089文）を、弱い重みで使っています。

## 書き下ろしの文

`train/authored/` の4,000文は、この目的のために AI（Claude）が書いた文と読みです。日常会話、物語、一般知識、数え方、文脈で読みが変わる語などを含みます。人による確認はしていません。書くときに評価用データは使っていませんが、重点的に扱う語の一部は、ROHAN4600 の開発用で間違いの多かった語から選びました。

## 使い方

- 文そのものは配布せず、リポジトリにも入れない。取得用のスクリプトと、使った版の番号だけを残す。
- 出典、ライセンス、加工した事実をモデルカードと NOTICE に書く。
- ニュースには事件の当事者の名前が含まれるため、例文としても公開しない。

## 足りないときの追加候補

- [Python 公式文書](https://github.com/python/python-docs-ja)（PSF License v2、約73,000文と推定）: ライセンス全文の同梱と、変更点の要約が必要。
- 法令（著作権法第13条により権利の対象外）: 量は多いが、記事の文体とは大きく違う。

## 使わないもの

| 出どころ | 理由 |
|---|---|
| ウィキペディア、MDN | 継承条件（CC BY-SA）がある |
| CoVoST 2 の日本語訳 | CC0 と表示されているが、著作権のある小説の訳とみられる文と、ウィキペディア由来の可能性がある文を含む |
| 田中コーパスと Tatoeba の全体 | 漫画の台詞など、権利が残る文が混じっているという指摘がある |
| PostgreSQL マニュアル | 機械翻訳の文を含み、その翻訳サービスの利用条件を確認できなかった |
| Docker 文書 | 訳文のライセンス表記が過去に変わっており、曖昧さが残る |
| 国会会議録 | 発言の著作権が各発言者にある |
| Microsoft、GitHub の日本語文書 | 日本語の文に及ぶライセンスを確認できなかった |
