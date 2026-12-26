"""Draws the covers of the journal templates, with their small copies for the website and the cards chats show.
Needs Google Chrome, Pillow and a connection for the lettering. Run from the project's folder: python3 scripts/covers/templates.py"""
import pathlib, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFilter

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
IDS = ['gym-progress', 'running-progress', 'coding-notes', 'brain-dump', 'learning-log']
root = pathlib.Path(__file__).resolve().parents[2]
page = (root / 'scripts/covers/templates.html').as_uri()

def card(cover):
    """The cover standing on the desk, like the others in public/cards."""
    big = Image.new('RGB', (2400, 1260), '#d3dee7')
    shade = Image.new('L', big.size, 0)
    ImageDraw.Draw(shade).rounded_rectangle((800, 60, 1628, 1236), 16, 90)
    big.paste('#5b6f9e', mask=shade.filter(ImageFilter.GaussianBlur(12)))
    ImageDraw.Draw(big).rounded_rectangle((810, 56, 1618, 1216), 14, '#e9edf2')
    w, h = 808, 1172
    face = cover.resize((w, h), Image.LANCZOS).convert('RGB')
    dark = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(dark)
    for x in range(64):
        t = x / 64
        d.line((x, 0, x, h), fill=int(255 * (0.15 * (1 - 2 * t) if t < 0.5 else 0.2 * (t - 0.5) / 0.28 if t < 0.78 else 0)))
    face.paste('#000000', mask=dark)
    edge = Image.new('L', (w, h), 0)
    ImageDraw.Draw(edge).rounded_rectangle((0, 0, w - 1, h - 1), 24, 255)
    ImageDraw.Draw(edge).rectangle((0, 0, 30, h), fill=255)
    big.paste(face, (796, 44), edge)
    return big.resize((1200, 630), Image.LANCZOS)

with tempfile.TemporaryDirectory() as folder:
    for name in IDS:
        shot = f'{folder}/{name}.png'
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=828,1200', '--virtual-time-budget=6000', f'--user-data-dir={folder}/chrome', f'--screenshot={shot}', f'{page}#{name}'], check=True, stderr=subprocess.DEVNULL)
        cover = Image.open(shot).convert('RGB')
        cover.save(root / f'assets/covers/guides/{name}.jpg', quality=88, progressive=True, optimize=True)
        cover.resize((520, 754), Image.LANCZOS).save(root / f'assets/landing/template-{name}.webp', quality=84)
        card(cover).save(root / f'public/cards/{name}.jpg', quality=88, optimize=True)
        print(name)
