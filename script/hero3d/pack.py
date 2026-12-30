"""Crops render.py's frames, writes WebP files and scene.json for the site.

  python pack.py RENDER_DIR ../../client/src/assets/hero
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
ORDER = ["base", "cloud", "blob", "phone", "gear", "loop", "ball"]


def box(im, t):
    return im.getchannel("A").point(lambda a: 255 if a > t else 0).getbbox()


ims = {n: Image.open(src / f"{n}.png").convert("RGBA") for n in ORDER}
W, H = ims["base"].size
bb = [box(i, 14) for i in ims.values()]
X0, Y0, X1, Y1 = min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb)
SW, SH = X1 - X0, Y1 - Y0
scene = {"ratio": round(SW / SH, 4), "layers": {}}
for n, im in ims.items():
    b = box(im, 3); b = (max(b[0], X0), max(b[1], Y0), min(b[2], X1), min(b[3], Y1))
    im = im.crop(b)
    if n == "base":  # the crop cuts through the soft floor shadow: dissolve it before the edge
        a = np.asarray(im).astype(np.float32).copy(); h, w = a.shape[:2]
        ramp = lambda k: np.clip(np.minimum(np.arange(k), np.arange(k)[::-1]) / (k * .12), 0, 1)
        m = np.outer(ramp(h), ramp(w)); m = m * m * (3 - 2 * m)
        a[..., 3] = np.where(a[..., 3] < 247, a[..., 3] * m, a[..., 3])
        im = Image.fromarray(a.astype(np.uint8), "RGBA")
    im.save(dst / f"{n}.webp", quality=82, method=6, alpha_quality=88)
    scene["layers"][n] = [round(v, 3) for v in ((b[0] - X0) / SW * 100, (b[1] - Y0) / SH * 100, (b[2] - b[0]) / SW * 100, (b[3] - b[1]) / SH * 100)]
pts = [((x * W - X0) / SW * 100, (y * H - Y0) / SH * 100) for x, y in json.load(open(src / "path.json"))["path"]]
x0, y0 = pts[0]
scene["path"] = [[round(x - x0, 2), round(y - y0, 2)] for x, y in pts]
json.dump(scene, open(dst / "scene.json", "w"))
for f in sorted([*src.glob("s-*.png"), *src.glob("p-*.png")]):
    im = Image.open(f).convert("RGBA"); im.crop(box(im, 3)).save(dst / f"{f.stem}.webp", quality=82, method=6, alpha_quality=88)
print(scene["ratio"], {f.name: f.stat().st_size // 1024 for f in sorted(dst.glob("*.webp"))})
