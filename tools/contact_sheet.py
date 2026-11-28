"""Lay cut WebPs on one contact sheet.

    tools/.venv/bin/python -I tools/contact_sheet.py assets/cars contact.png
"""

from __future__ import annotations

import sys
from pathlib import Path


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__)
        return 0
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print("Install pillow in tools/.venv, then rerun with python -I.", file=sys.stderr)
        return 2
    folder = Path(argv[0])
    dest = Path(argv[1]) if len(argv) > 1 else Path("contact.png")
    files = sorted(p for p in folder.glob("*.webp") if not p.stem.endswith("_m"))
    if not files:
        print(f"No WebP cuts in {folder}", file=sys.stderr)
        return 2
    cell = 180
    cols = 6
    rows = (len(files) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 24)), (232, 232, 232))
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(files):
        image = Image.open(path).convert("RGBA")
        image.thumbnail((cell - 16, cell - 16))
        col, row = index % cols, index // cols
        x = col * cell + (cell - image.width) // 2
        y = row * (cell + 24) + 8
        plate = Image.new("RGBA", image.size, (255, 255, 255, 255))
        plate.alpha_composite(image)
        sheet.paste(plate.convert("RGB"), (x, y))
        draw.text((col * cell + 8, y + image.height + 2), path.stem[:18], fill=(27, 39, 71))
    sheet.save(dest)
    print(dest)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
