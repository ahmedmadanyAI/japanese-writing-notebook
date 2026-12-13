"""Build data/strokes.json from KanjiVG for every character in data/content.json.

KanjiVG (https://kanjivg.tagaini.net) by Ulrich Apel, CC BY-SA 3.0. Each entry is
the list of SVG path strings of one character, in stroke order, in KanjiVG's
109x109 coordinate space.  Run:  python3 tools/build_strokes.py [kanjivg-main.zip]
"""
import io, json, os, re, sys, urllib.request, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'https://github.com/KanjiVG/kanjivg/releases/download/r20250816/kanjivg-20250816-main.zip'

def main():
    data = open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 else urllib.request.urlopen(URL, timeout=120).read()
    z = zipfile.ZipFile(io.BytesIO(data))
    content = json.load(open(os.path.join(ROOT, 'data', 'content.json'), encoding='utf8'))
    out = {}
    for script in content['scripts'].values():
        for it in script['chars']:
            ch = it['c']
            svg = z.read(f'kanji/{ord(ch):05x}.svg').decode('utf8')
            paths = re.findall(r'<path id="kvg:[0-9a-f]+-s(\d+)"[^>]*?\sd="([^"]+)"', svg)
            if not paths:
                raise SystemExit(f'No strokes for {ch}')
            out[ch] = [re.sub(r'\s+', ' ', d.strip()) for _, d in sorted(paths, key=lambda p: int(p[0]))]
    path = os.path.join(ROOT, 'data', 'strokes.json')
    json.dump(out, open(path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{len(out)} characters -> {path}')

if __name__ == '__main__':
    main()
