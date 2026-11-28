"""Cut a painted sheet on flat gray into a transparent WebP.

Run from the repo root, with the venv packages and nothing else:

    python3 -m venv tools/.venv
    tools/.venv/bin/pip install pillow numpy scipy
    tools/.venv/bin/python -I tools/cut_sheet.py sheet.png name assets/cars

Steps:
  1. Flood from the edges through a color-distance barrier (about 26 to 34).
  2. Clear enclosed background pockets (spokes, balloon gaps, gaps between logs).
  3. Unblend the edge alpha against the fitted background color.
  4. Trim and save WebP at quality 85.
  5. With --measure, write a roof profile, frame line, and paint mask beside the cut.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def _need():
    try:
        import numpy  # noqa: F401
        from PIL import Image  # noqa: F401
    except ImportError:
        print("Install pillow and numpy in tools/.venv, then rerun with python -I.", file=sys.stderr)
        raise SystemExit(2)


def color_distance(rgb, bg):
    import numpy as np

    delta = rgb.astype(np.float32) - bg.reshape(1, 1, 3)
    return np.sqrt((delta * delta).sum(axis=2))


def flood_background(dist, barrier):
    import numpy as np
    from collections import deque

    height, width = dist.shape
    seen = np.zeros(dist.shape, dtype=bool)
    queue = deque()
    for x in range(width):
        queue.append((0, x))
        queue.append((height - 1, x))
    for y in range(height):
        queue.append((y, 0))
        queue.append((y, width - 1))
    while queue:
        y, x = queue.popleft()
        if y < 0 or x < 0 or y >= height or x >= width or seen[y, x]:
            continue
        if dist[y, x] > barrier:
            continue
        seen[y, x] = True
        queue.append((y - 1, x))
        queue.append((y + 1, x))
        queue.append((y, x - 1))
        queue.append((y, x + 1))
    return seen


def clear_pockets(dist, edge, barrier):
    """Background-colored pixels the edge flood never reached are enclosed pockets."""
    return (dist <= barrier) & ~edge


def unblend(rgb, bg, alpha):
    import numpy as np

    a = alpha.astype(np.float32)
    out = rgb.astype(np.float32)
    mask = (a > 0.02) & (a < 0.98)
    if not mask.any():
        return np.clip(out, 0, 255)
    bgf = bg.reshape(1, 1, 3)
    corrected = (out - bgf * (1 - a[..., None])) / np.maximum(a[..., None], 0.05)
    out[mask] = corrected[mask]
    return np.clip(out, 0, 255)


def cut_array(rgb, barrier=30):
    import numpy as np

    corners = np.stack([rgb[0, 0], rgb[0, -1], rgb[-1, 0], rgb[-1, -1]]).astype(np.float32)
    bg = np.median(corners, axis=0)
    dist = color_distance(rgb, bg)
    edge = flood_background(dist, barrier)
    pockets = clear_pockets(dist, edge, barrier)
    gone = edge | pockets
    alpha = np.clip(dist / max(barrier, 1), 0, 1)
    alpha[gone] = 0
    alpha[dist > barrier * 1.6] = 1
    rgb_out = unblend(rgb, bg, alpha)
    return rgb_out, alpha, bg


def trim(rgba):
    import numpy as np

    ys, xs = np.where(rgba[..., 3] > 8)
    if len(xs) == 0:
        return rgba
    return rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def measure(rgba):
    import numpy as np

    alpha = rgba[..., 3]
    height, width = alpha.shape
    roof = []
    for i in range(40):
        x = min(width - 1, int((i + 0.5) / 40 * width))
        column = np.where(alpha[:, x] > 20)[0]
        roof.append(0.99 if len(column) == 0 else round(float(column[0] / height), 3))
    rows = np.where(alpha.max(axis=1) > 20)[0]
    cols = np.where(alpha.max(axis=0) > 20)[0]
    frame = 1 if len(rows) == 0 else round(float(rows[-1] / height), 4)
    rear = 0 if len(cols) == 0 else round(float(cols[0] / width), 4)
    front = 1 if len(cols) == 0 else round(float(cols[-1] / width), 4)
    opaque = rgba[alpha > 40][:, :3]
    if len(opaque) == 0:
        native = [128, 128, 128]
    else:
        native = [int(v) for v in np.median(opaque, axis=0)]
    light = round((0.3 * native[0] + 0.59 * native[1] + 0.11 * native[2]) / 255, 3)
    return {"roof": roof, "frame": frame, "rear": rear, "front": front, "native": native, "lum": light}


def save_webp(rgba, path):
    from PIL import Image

    Image.fromarray(rgba, "RGBA").save(path, "WEBP", quality=85, method=6)


def paint_mask(rgba, native):
    import numpy as np

    color = rgba[..., :3].astype(np.float32)
    target = np.array(native, dtype=np.float32)
    dist = np.sqrt(((color - target) ** 2).sum(axis=2))
    mask = np.zeros(rgba.shape, dtype=np.uint8)
    keep = (rgba[..., 3] > 40) & (dist < 48)
    mask[keep] = 255
    mask[..., 3] = np.where(keep, 255, 0)
    return mask


def cut_file(src, name, dest_dir, barrier=30, measure_out=False):
    import numpy as np
    from PIL import Image

    image = Image.open(src).convert("RGB")
    rgb = np.asarray(image)
    cut_rgb, alpha, _bg = cut_array(rgb, barrier)
    rgba = np.dstack([cut_rgb.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    rgba = trim(rgba)
    dest = Path(dest_dir)
    dest.mkdir(parents=True, exist_ok=True)
    out = dest / f"{name}.webp"
    save_webp(rgba, out)
    info = {"file": str(out), "w": int(rgba.shape[1]), "h": int(rgba.shape[0])}
    if measure_out:
        info.update(measure(rgba))
        native = info["native"]
        mask = paint_mask(rgba, native)
        mask_path = dest / f"{name}_m.webp"
        save_webp(mask, mask_path)
        info["mask"] = str(mask_path)
        (dest / f"{name}.json").write_text(json.dumps(info, indent=2) + "\n")
    return info


def main(argv: list[str]) -> int:
    _need()
    parser = argparse.ArgumentParser(description="Cut a flat-gray painted sheet into a WebP.")
    parser.add_argument("sheet")
    parser.add_argument("name")
    parser.add_argument("dest")
    parser.add_argument("--barrier", type=float, default=30)
    parser.add_argument("--measure", action="store_true")
    args = parser.parse_args(argv)
    info = cut_file(args.sheet, args.name, args.dest, args.barrier, args.measure)
    print(json.dumps(info))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
