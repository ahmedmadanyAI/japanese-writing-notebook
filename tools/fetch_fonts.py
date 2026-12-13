"""Download self-hosted font files into fonts/ (run again after adding characters).

Klee One (textbook-style Japanese) is subset to every character in
data/content.json plus the full kana blocks; Nunito (UI text) is the Latin subset.
Both fonts are SIL Open Font License. Run:  python3 tools/fetch_fonts.py
"""
import json, os, re, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60).read()

def used_text():
    c = json.load(open(os.path.join(ROOT, 'data', 'content.json'), encoding='utf8'))
    s = set(chr(i) for i in range(0x3041, 0x3097)) | set(chr(i) for i in range(0x30A1, 0x30FD)) | set('書ー・゛゜、。！？「」')
    for sc in c['scripts'].values():
        s |= set(sc['name'])
        for it in sc['chars']:
            for k in ('c', 'on', 'kun', 'say'):
                s |= set(it.get(k) or '')
            ex = it.get('example') or {}
            s |= set(ex.get('word', '')) | set(ex.get('reading', ''))
    for st in c['stages']:
        for l in st['lessons']:
            s |= set(l['title'])
    return ''.join(sorted(ch for ch in s if ord(ch) > 0x2000))

def fetch(css_url, name_for, latin_only):
    css = get(css_url).decode()
    for block in re.findall(r'@font-face\s*{[^}]+}', css):
        weight = re.search(r'font-weight:\s*(\d+)', block).group(1)
        rng = re.search(r'unicode-range:\s*([^;]+);', block)
        if latin_only and rng and 'U+0000-00FF' not in rng.group(1):
            continue  # Latin only for the UI font
        url = re.search(r'url\(([^)]+)\)', block).group(1)
        path = os.path.join(ROOT, 'fonts', name_for(weight))
        open(path, 'wb').write(get(url))
        print(path, os.path.getsize(path))

def main():
    os.makedirs(os.path.join(ROOT, 'fonts'), exist_ok=True)
    text = urllib.parse.quote(used_text())
    fetch(f'https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&display=swap&text={text}', lambda w: f'klee-one-{w}.woff2', False)
    # Nunito is a variable font: one file covers weights 400-800.
    fetch('https://fonts.googleapis.com/css2?family=Nunito:wght@400..800&display=swap', lambda w: 'nunito.woff2', True)

if __name__ == '__main__':
    main()
