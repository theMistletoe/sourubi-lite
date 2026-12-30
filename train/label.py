"""Sudachi と UniDic で読みを付ける。使い方: label.py <文 TSV> <出力 JSONL> [並列番号 並列数]"""
import json, sys
from sudachipy import Dictionary, SplitMode
import fugashi
src, dst, k, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
S = Dictionary(dict="core").tokenizer(); U = fugashi.Tagger()
with open(dst, "w", encoding="utf-8") as f:
    for i, l in enumerate(open(src, encoding="utf-8")):
        if i % n != k: continue
        c, s = l.rstrip("\n").split("\t")
        try: a = [[m.surface(), m.reading_form()] for m in S.tokenize(s, SplitMode.C)]
        except Exception: continue
        b = [[w.surface, w.feature.kana if w.feature.kana not in (None, "*") else None] for w in U(s)]
        f.write(json.dumps([c, s, a, b], ensure_ascii=False) + "\n")
