"""stdin の JSON 配列（文）を [表層, 読み] の並びにして stdout に返す。"""
import json, sys
name = sys.argv[1]
texts = json.load(sys.stdin)
if name.startswith("sudachi"):
    from sudachipy import Dictionary, SplitMode
    tok = Dictionary(dict="core").tokenizer()
    mode = getattr(SplitMode, name[-1])
    out = [[[m.surface(), m.reading_form() or None] for m in tok.tokenize(s, mode)] for s in texts]
else:
    import fugashi
    tok = fugashi.Tagger()
    out = [[[w.surface, w.feature.kana if w.feature.kana not in (None, "*") else None] for w in tok(s)] for s in texts]
json.dump(out, sys.stdout, ensure_ascii=False)
