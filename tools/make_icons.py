"""Draw the app icons into icons/ (needs Pillow and a CJK font).  python3 tools/make_icons.py [font.ttc]"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
def icon(n, scale, name, radius=0):
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=radius, fill='#cf3427')
    d.text((n / 2, n / 2 + n * .02), '書', font=ImageFont.truetype(FONT, int(n * scale)), fill='white', anchor='mm')
    im.save(os.path.join(ROOT, 'icons', name))
os.makedirs(os.path.join(ROOT, 'icons'), exist_ok=True)
icon(180, .62, 'apple-touch-icon.png')
icon(192, .62, 'icon-192.png', 36)
icon(512, .62, 'icon-512.png', 96)
icon(512, .46, 'icon-maskable-512.png')
icon(64, .66, 'favicon-64.png', 12)
