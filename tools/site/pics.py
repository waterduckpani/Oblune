#!/usr/bin/env python3
"""Smaller copies of the pictures on the project pages, for small screens: <name>-s.webp beside every <name>.webp in
site/assets/case/<id>/, and <id>/cover-s.webp from the project's first screen.   python3 tools/site/pics.py   (needs Pillow)"""
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2] / 'site/assets'
def small(src, out, w):
    if out.exists() and out.stat().st_mtime >= src.stat().st_mtime: return
    im = Image.open(src).convert('RGB'); im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(out, 'WEBP', quality=80, method=6); print(out.relative_to(R), w)
for d in sorted((R / 'case').iterdir()):
    if not d.is_dir(): continue
    for f in sorted(d.glob('*.webp')):
        if f.stem.endswith('-s'): continue
        w = Image.open(f).width; small(f, f.with_name(f.stem + '-s.webp'), 480 if w < 1000 else 1000)
    own = d / 'cover.webp'; shot = R / 'glass' / f'{d.name}.webp'
    if not own.exists() and shot.exists(): small(shot, d / 'cover-s.webp', 1000)
