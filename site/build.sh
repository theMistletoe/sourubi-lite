#!/bin/bash
# デモのページを組み立てる。GitHub Pages と Hugging Face の Space で同じものを使う。
# 使い方: site/build.sh <出力先>
set -euo pipefail
D=${1:?出力先を指定してください}; R=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$D/src"; cp "$R"/site/*.html "$R"/site/*.js "$D/"; cp "$R/src/index.js" "$R/src/counters.js" "$R/LICENSE" "$D/src/"
cp "$R/NOTICE.md" "$D/"; cp -r "$R/licenses" "$D/"
node -e "const f=require('fs');f.writeFileSync(process.argv[2],require('zlib').gzipSync(f.readFileSync(process.argv[1]),{level:9}))" "$R/model/sourubi-lite.bin" "$D/sourubi-lite.srb.gz"
