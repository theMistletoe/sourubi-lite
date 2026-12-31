#!/bin/bash
# Hugging Face のモデルページと Space に置くファイルを dist/hf/ にそろえる。アップロードはしない。
# 使い方: huggingface/assemble.sh <Hugging Face の利用者名か組織名>
set -euo pipefail
OWNER=${1:?Hugging Face の利用者名か組織名を指定してください}; R=$(cd "$(dirname "$0")/.." && pwd); D="$R/dist/hf"
rm -rf "$D"; mkdir -p "$D/model" "$D/space/src"
cp "$R/model/sourubi-lite.bin" "$D/model/sourubi-lite.srb"; node -e "const f=require('fs');f.writeFileSync(process.argv[2],require('zlib').gzipSync(f.readFileSync(process.argv[1]),{level:9}))" "$D/model/sourubi-lite.srb" "$D/model/sourubi-lite.srb.gz"
(cd "$D/model" && sha256sum sourubi-lite.srb sourubi-lite.srb.gz > SHA256SUMS)
{ cat "$R/huggingface/LICENSE.head"
  for x in "PART 1: mecab-ipadic|IPADIC-COPYING.txt" "PART 2: Apache License 2.0|Apache-2.0.txt" "PART 3: SudachiDict LEGAL|SudachiDict-LEGAL.txt" "PART 4: MIT License|../LICENSE"; do
    printf '\n==============================\n%s\n==============================\n\n' "${x%%|*}"; cat "$R/licenses/${x##*|}"; done; } > "$D/model/LICENSE"
sed 's#`model/sourubi-lite.bin`#`sourubi-lite.srb`、`sourubi-lite.srb.gz`#' "$R/NOTICE.md" > "$D/model/NOTICE.md"
cp -r "$R/licenses" "$D/model/licenses"
cp -r "$D/model/LICENSE" "$D/model/NOTICE.md" "$D/model/licenses" "$D/model/sourubi-lite.srb.gz" "$D/space/"
cp "$R/src/index.js" "$R/src/counters.js" "$D/space/src/"; cp "$R/LICENSE" "$D/space/src/LICENSE"
sed "s/OWNER/$OWNER/g" "$R/huggingface/model/README.md" > "$D/model/README.md"
for f in README.md index.html; do sed "s/OWNER/$OWNER/g" "$R/huggingface/space/$f" > "$D/space/$f"; done
ls -l "$D/model" "$D/space"
