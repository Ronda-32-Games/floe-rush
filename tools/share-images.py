"""Draws the Loopix share card (640x360) and story (1080x1920) with Pillow, no assets.
Run: python tools/share-images.py"""
from PIL import Image, ImageDraw
import re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / 'src/rules/pictures.ts').read_text(encoding='utf-8')
PAL = dict(re.findall(r"(\w): '(#[0-9A-Fa-f]{6})'", src.split('export const COLOR_KEYS')[0]))
def pic(name):
    block = src.split(f"name: '{name}'")[1].split('] }')[0]
    return re.findall(r"'([a-z.]{12})'", block)

BG, INK, PINK, TEAL, BELT = '#FFF1CF', '#3A2747', '#FF4F9A', '#19B8A8', '#5B4A66'
FONT = {  # 5x7 pixel letters
 'L': ['1....','1....','1....','1....','1....','1....','11111'],
 'O': ['.111.','1...1','1...1','1...1','1...1','1...1','.111.'],
 'P': ['1111.','1...1','1...1','1111.','1....','1....','1....'],
 'I': ['11111','..1..','..1..','..1..','..1..','..1..','11111'],
 'X': ['1...1','1...1','.1.1.','..1..','.1.1.','1...1','1...1'],
}

def word(d, text, x, y, px, fill, shadow):
    for dx, dy, col in ((px // 2, px // 2, shadow), (0, 0, fill)):
        cx = x
        for ch in text:
            for r, row in enumerate(FONT[ch]):
                for c, v in enumerate(row):
                    if v == '1':
                        d.rectangle([cx + c * px + dx, y + r * px + dy, cx + (c + 1) * px - 1 + dx, y + (r + 1) * px - 1 + dy], fill=col)
            cx += 6 * px

def picture(d, rows, x, y, cell, ring=True):
    n = 12
    if ring:
        d.rounded_rectangle([x - cell * 1.1, y - cell * 1.1, x + (n + 1.1) * cell, y + (n + 1.1) * cell], radius=cell * 0.6, fill=INK)
        d.rounded_rectangle([x - cell * 0.95, y - cell * 0.95, x + (n + 0.95) * cell, y + (n + 0.95) * cell], radius=cell * 0.5, fill=BELT)
    d.rounded_rectangle([x - 4, y - 4, x + n * cell + 4, y + n * cell + 4], radius=8, fill='#FFFFFF', outline=INK, width=3)
    for ry, row in enumerate(rows):
        for rx, ch in enumerate(row):
            if ch != '.':
                d.rounded_rectangle([x + rx * cell + 2, y + ry * cell + 2, x + (rx + 1) * cell - 2, y + (ry + 1) * cell - 2], radius=cell // 5, fill=PAL[ch], outline=INK, width=2)

def shooter(d, x, y, r, col):
    d.ellipse([x - r, y - r + 4, x + r, y + r + 4], fill='#00000030')
    d.ellipse([x - r, y - r, x + r, y + r], fill=col, outline=INK, width=3)
    d.ellipse([x - r * 0.55, y - r * 0.6, x - r * 0.05, y - r * 0.1], fill='#FFFFFF90')

def dots(d, w, h, step):
    for y in range(step // 2, h, step):
        for x in range((step // 2) if (y // step) % 2 else step, w, step):
            d.ellipse([x - 3, y - 3, x + 3, y + 3], fill='#EADBB8')

# card 640x360
im = Image.new('RGB', (640, 360), BG); d = ImageDraw.Draw(im, 'RGBA'); dots(d, 640, 360, 32)
picture(d, pic('Strawberry'), 400, 70, 17)
word(d, 'LOOPIX', 40, 120, 9, PINK, INK)
for i, c in enumerate(['#F0435A', '#4CC35A', '#FFD23F']): shooter(d, 80 + i * 70, 250, 24, c)
im.save(ROOT / 'src/client/pages/share-card.jpg', quality=90)

# story 1080x1920
im = Image.new('RGB', (1080, 1920), BG); d = ImageDraw.Draw(im, 'RGBA'); dots(d, 1080, 1920, 60)
word(d, 'LOOPIX', 160, 260, 22, PINK, INK)
picture(d, pic('Cat'), 240, 640, 50)
for i, c in enumerate(['#FF9A2E', '#FFFFFF', '#FF4F9A']): shooter(d, 300 + i * 240, 1560, 70, c)
im.save(ROOT / 'src/client/pages/share-story.jpg', quality=90)
print('ok')
