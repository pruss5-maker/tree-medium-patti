"""Turn the KELA 2027 calendar's tree art (white backgrounds) into transparent WebP watermarks for the site.

Run with any Python that has Pillow + numpy:
  ~/kela-donation-card/.venv/bin/python tools/make-branch-watermarks.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

CAL = Path.home() / "treemedium-calendar"
OUT = Path(__file__).resolve().parent.parent / "assets/web/branches"
OUT.mkdir(parents=True, exist_ok=True)

SOURCES = {name: CAL / f"art/month-trees/{name}-color.jpg"
           for name in ["cherry", "ponderosa-pine", "willow", "oak", "holly", "madrona", "birch", "rowan"]}
SOURCES["tree-of-life"] = CAL / "art-src/chatgpt-tree/tree-original.png"


def white_to_alpha(img):
    """Like GIMP's color-to-alpha with white: paper becomes see-through, ink keeps its color."""
    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    a = (255 - rgb).max(axis=2) / 255.0
    a = np.clip((a - 0.04) / 0.96, 0, 1)          # drop faint paper texture
    safe = np.maximum(a, 1e-3)[..., None]
    color = np.clip((rgb - 255 * (1 - safe)) / safe, 0, 255)
    out = np.dstack([color, a * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


for name, src in SOURCES.items():
    im = Image.open(src)
    if name == "tree-of-life":
        im = im.resize((720, 720), Image.LANCZOS)
    rgba = white_to_alpha(im)
    rgba = rgba.crop(rgba.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    rgba.save(OUT / f"{name}.webp", "WEBP", quality=72 if name == "tree-of-life" else 80, method=6)
    print(name, rgba.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
