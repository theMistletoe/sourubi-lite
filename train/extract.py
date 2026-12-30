"""取得した文書から学習用の文を取り出す。使い方: extract.py <取得先> <出力 TSV>。出力は Git に入れない。"""
import bz2, collections, html, pathlib, re, sys, unicodedata
import xml.etree.ElementTree as ET
root, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
repo = pathlib.Path(__file__).resolve().parent.parent
KANJI = re.compile(r'[\u3400-\u9fff\uf900-\ufaff々〆ヶ]'); HIRA = re.compile(r'[ぁ-ん]')

def md(t):
    t = re.sub(r'\A(---|\+\+\+)\n.*?\n\1\n', '', t, flags=re.S)
    t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    t = re.sub(r'^([ \t]*)(```+|~~~+).*?^[ \t]*\2', '', t, flags=re.S | re.M)
    t = re.sub(r'\n[^\n]+\n+(?=::: *\w* *引用元)', '\n\n', t)  # 引用元の示された段落
    keep = []
    for l in t.split('\n'):
        if re.match(r'\s*(>|\||//emlist|import |export |\{\{|\}\}|!\[|    )', l) or re.search('引用|出典', l): keep.append(''); continue
        keep.append(re.sub(r'^\s*([-*+]|\d+\.|#+|:)\s*', '', l) + ('\n' if re.match(r'\s*([-*+]|\d+\.|#+|:)\s', l) else ''))
    t = '\n'.join(keep)
    t = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', t)
    t = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', t); t = re.sub(r'\[([^\]]*)\]\[[^\]]*\]', r'\1', t)
    t = re.sub(r'\{\{[<%].*?[%>]\}\}|\{[/*#][^}]*\}', '', t, flags=re.S)
    t = re.sub(r'\[\[(?:[a-z]+:)?([^\]]*)\]\]', r'\1', t)
    return re.sub(r'<[^>\n]+>', '', t).replace('`', '').replace('**', '').replace('__', '')
def php(t):
    t = re.sub(r'<!--.*?-->|<(programlisting|screen|methodsynopsis|classsynopsis|blockquote|mediaobject)\b.*?</\1>|<!\[CDATA\[.*?\]\]>', '', t, flags=re.S)
    t = re.sub(r'</?(para|simpara|title|entry|listitem|term|refpurpose|member|note|row)\b[^>]*>', '\n\n', t)
    t = re.sub(r'&(?!lt;|gt;|amp;|quot;)[\w.\-]+;', '', re.sub(r'<[^>]+>', '', t))
    return html.unescape(t)
NG = re.compile(r'ウィキペディア|Wikipedia|CC[ -]BY-SA|GFDL|転載', re.I)
def wiki(t):
    t = re.sub(r'<!--.*?-->|<ref[^>]*/>|<ref.*?</ref>|<(gallery|table|blockquote|math)\b.*?</\1>', '', t, flags=re.S | re.I)
    for _ in range(6): t = re.sub(r'\{\{[^{}]*\}\}|\{\|[^{}]*?\|\}', '', t, flags=re.S)
    t = re.split(r'^==+\s*(?:情報源|出典|関連|外部|参考|脚注|ソース)', t, flags=re.M)[0]
    for _ in range(3): t = re.sub(r'\[\[(?:ファイル|画像|File|Image|Category|カテゴリ)[^\[\]]*(?:\[\[[^\[\]]*\]\][^\[\]]*)*\]\]', '', t, flags=re.I)
    t = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', t); t = re.sub(r'\[https?://\S+\s*([^\]]*)\]', r'\1', t)
    t = re.sub(r"'{2,}|<[^>]+>", '', t); t = re.sub(r'「[^」]{40,}」', '「」', t)
    return html.unescape('\n'.join(l for l in t.split('\n') if not re.match(r'\s*[|!{}*#:;=]', l)))

def split(t):
    # 日本語どうしの改行はつなぎ、空行で段落を分ける
    for p in re.split(r'\n\s*\n', t):
        p = re.sub(r'(?<=[^\x00-\x7f])\s*\n\s*(?=[^\x00-\x7f])', '', p); p = re.sub(r'\s+', ' ', p)
        yield from re.findall(r'[^。！？]*[。！？]', p)
seen, count = set(), collections.Counter()
for f in ['rohan/Rohan4600_transcript_utf8.txt']: # 評価用の文は学習に入れない
    for l in (repo / 'data' / f).read_text('utf-8').split('\n'):
        if ':' in l: seen.add(re.sub(r'\([^)]*\)', '', l.split(':', 1)[1].split(',')[0]))
fh = out.open('w', encoding='utf-8')
def emit(src, s):
    s = unicodedata.normalize('NFC', s).strip(' 　\t-*・').replace('\t', ' ')
    if not 6 <= len(s) <= 140 or not KANJI.search(s) or not HIRA.search(s) or s in seen: return
    if len(re.findall(r'[\x21-\x7e]', s)) > len(s) * .5 or re.search(r'https?:|[{}<>|\\]', s): return
    seen.add(s); count[src] += 1; fh.write(f'{src}\t{s}\n')
for src, pat, fn in [('otel', 'content/ja/**/*.md', md), ('k8s', 'content/ja/**/*.md', md), ('ruby', 'manual/**/*', md), ('rust', 'src/**/*.md', md), ('jsprimer', 'source/**/*.md', md),
                     ('react', 'src/content/**/*.md', md), ('vue', 'src/**/*.md', md), ('arch', 'documents/**/*.md', md), ('php', '**/*.xml', php)]:
    for p in sorted((root / src).glob(pat)):
        if not p.is_file() or '.git' in p.parts or '.claude' in p.parts or p.name == 'CLAUDE.md' or (src != 'jsprimer' and p.name == 'README.md'): continue
        for s in split(fn(p.read_text('utf-8', 'replace'))): emit(src, s)
OLD = re.compile(r'矛盾的|的自己|絶対無|ノエシス|ノエマ|弁証法|一般者|自覚的|表現的|我々の自己|行為的|といふ|であらう|ゐ|ゑ')
for s in (root / 'cv/server/data/ja/sentence-collector.txt').read_text('utf-8').split('\n'):
    if not OLD.search(s) and not re.fullmatch(r'[^ぁ-ん]*[市区町村]', s.strip()): emit('cv', s)
ns = '{http://www.mediawiki.org/xml/export-0.11/}'; skipped = 0
for _, e in ET.iterparse(bz2.open(root / 'jawikinews.xml.bz2')):
    if not e.tag.endswith('}page'): continue
    q = lambda t: next((x for x in e.iter() if x.tag.endswith('}' + t)), None)
    title, n, text = q('title').text, q('ns').text, (q('text').text or '')
    if (n == '0' or title.startswith('短信')) and not re.match(r'\s*#(redirect|転送)', text, re.I):
        # 姉妹サイトへの案内テンプレートだけなら除かない
        if NG.search(re.sub(r'\{\{\s*(?:Wikipedia|ウィキペディア)[^{}]*\}\}', '', text, flags=re.I)): skipped += 1
        else:
            for s in split(wiki(text)): emit('news', s)
    e.clear()
fh.close(); print(dict(count), '計', sum(count.values()), '除いたニュースのページ', skipped)
