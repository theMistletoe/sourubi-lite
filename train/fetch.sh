#!/bin/bash
# 学習に使う文の取得。版は固定する。使い方: train/fetch.sh <保存先>
set -eu
mkdir -p "$1"; cd "$1"
get() { # リポジトリ 名前 版 取り出す場所
  [ -d "$2" ] && return
  git clone -q --filter=blob:none --no-checkout "https://github.com/$1" "$2"
  git -C "$2" sparse-checkout set --no-cone "$4"; git -C "$2" checkout -q "$3"
}
get open-telemetry/opentelemetry.io otel b955fe5b65d7072c12c79a7d3ccd1b4f8adfdc42 /content/ja/
get kubernetes/website k8s 206106c5948a76f27beeca13b91716e0de06ec89 /content/ja/
get php/doc-ja php 9bbf5a6a20485fa264285a7885115bdae33f0395 '/*'
get rurema/doctree ruby 5f168ca82837b7b6c1b57344164d3f409a0d8b50 /manual/
get rust-lang-ja/book-ja rust 5092e5395bf32a65b277c3b1cc1a81ba288c7d46 /src/
get js-primer/js-primer jsprimer 08fc6cfab0280af5fd8c4686ab85becdb7d8c8c4 /source/
get reactjs/ja.react.dev react d58449a339c0e06fb735380d321c4d2164471033 /src/content/
get vuejs-translations/docs-ja vue e30f1c4467190d71c699662fe9e7dfe43ce92bbb /src/
get future-architect/arch-guidelines arch 445fb72dda723325b22c1c04afab31b59444e446 /documents/
get common-voice/common-voice cv 12b7bd6df9ee52b594464b0d6664742619d91df1 /server/data/ja/
[ -f jawikinews.xml.bz2 ] || curl -sSf -o jawikinews.xml.bz2 https://dumps.wikimedia.org/jawikinews/20261201/jawikinews-20261201-pages-articles.xml.bz2
