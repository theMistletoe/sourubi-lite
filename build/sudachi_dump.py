"""SudachiDict の項目のうち、漢字を含み活用形が終止形または活用しないものを書き出す（work/sudachi.tsv）。"""
import re, sys
from sudachipy import Dictionary, SplitMode
d = Dictionary(dict="core"); tok = d.tokenizer(); K = re.compile(r'[\u3400-\u9fff\uf900-\ufaff々〆ヶ]'); OK = re.compile(r'^[\u3400-\u9fff\uf900-\ufaff々〆ヶぁ-ゖァ-ヴー]+$')
seen = set(); n = 0
with open(sys.argv[1], 'w', encoding='utf-8') as f:
    for m in d.entries():
        n += 1; s = m.raw_surface() if callable(getattr(m, 'raw_surface')) else m.raw_surface
        if len(s) > 8 or not OK.match(s) or not K.search(s): continue
        p = m.part_of_speech()
        if p[5] != '*' and not p[5].startswith('終止形-一般'): continue
        y = m.reading_form(); k = (s, y, p[0], p[1], p[2], p[3], p[4])
        if k in seen: continue
        seen.add(k)
        t = tok.tokenize(s, SplitMode.C); best = int(len(t) == 1 and t[0].reading_form() == y)
        f.write('\t'.join([s, y, *p[:5], str(best)]) + '\n')
print('全項目', n, '書き出し', len(seen))
