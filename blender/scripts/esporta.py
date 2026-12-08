"""Converte le sequenze rese da Blender (blender/out/film-v, film-o: PNG) in WebP leggeri per il sito
(sito/public/film/forno-v/001.webp …). Si lancia con il Python di sistema (serve Pillow):
  python blender/scripts/esporta.py
"""
import glob, os
from PIL import Image

RADICE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
for verso, qualita in (("v", 74), ("o", 76)):
    pngs = sorted(glob.glob(os.path.join(RADICE, "blender", "out", f"film-{verso}", "*.png")))
    if not pngs:
        print(f"film-{verso}: nessun fotogramma"); continue
    dest = os.path.join(RADICE, "sito", "public", "film", f"forno-{verso}")
    os.makedirs(dest, exist_ok=True)
    for f in glob.glob(os.path.join(dest, "*.webp")):
        os.remove(f)
    peso = 0
    for i, p in enumerate(pngs, 1):
        out = os.path.join(dest, f"{i:03d}.webp")
        Image.open(p).convert("RGB").save(out, "WEBP", quality=qualita, method=6)
        peso += os.path.getsize(out)
    print(f"forno-{verso}: {len(pngs)} fotogrammi, {peso / 1024 / 1024:.1f} MB")
