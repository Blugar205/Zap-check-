"""Make fall and winter variants of a cut WebP.

Fall shifts the hue toward orange. Winter lifts the lightest greens toward snow.
Run with tools/.venv/bin/python -I tools/season_variants.py tree.webp
"""

from __future__ import annotations

import colorsys
import sys
from pathlib import Path


def main(argv: list[str]) -> int:
    if len(argv) < 1:
        print(__doc__)
        return 0
    try:
        import numpy as np
        from PIL import Image
    except ImportError:
        print("Install pillow and numpy in tools/.venv, then rerun with python -I.", file=sys.stderr)
        return 2
    src = Path(argv[0])
    image = Image.open(src).convert("RGBA")
    rgba = np.asarray(image).astype(np.float32)
    rgb = rgba[..., :3] / 255
    fall = rgb.copy()
    winter = rgb.copy()
    for y in range(rgb.shape[0]):
        for x in range(rgb.shape[1]):
            if rgba[y, x, 3] < 8:
                continue
            r, g, b = rgb[y, x]
            h, s, v = colorsys.rgb_to_hsv(float(r), float(g), float(b))
            fh = (h * 0.55 + 0.06) % 1
            fall[y, x] = colorsys.hsv_to_rgb(fh, min(1, s * 1.05), v)
            if 0.18 < h < 0.45 and s > 0.15:
                lift = min(1, v + (1 - v) * 0.85)
                winter[y, x] = (lift, lift, min(1, lift + 0.04))
    stem = src.with_suffix("")
    for label, pixels in (("fall", fall), ("winter", winter)):
        out = np.dstack([(pixels * 255).astype(np.uint8), rgba[..., 3].astype(np.uint8)])
        dest = stem.parent / f"{stem.name}_{label}.webp"
        Image.fromarray(out, "RGBA").save(dest, "WEBP", quality=85, method=6)
        print(dest)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
