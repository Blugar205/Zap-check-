"""Cut Brad's brass menu sheet and the fire truck / candy car sheet.

Run from the repo root:

    tools/.venv/bin/python -I tools/cut_menu_cars.py
"""

from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from cut_sheet import cut_array, measure, save_webp, trim

ROOT = Path(__file__).resolve().parents[1]
MENU_SRC = Path("/home/ubuntu/.cursor/projects/workspace/uploads/menu_style_7596.png")
CAR_SRC = Path("/home/ubuntu/.cursor/projects/workspace/uploads/firetruck_candy_cars_ef03.png")
UI = ROOT / "assets" / "ui"
CARS = ROOT / "assets" / "cars"
OUT = ROOT / "wheels"


def components(alpha, min_pixels=80):
    mask = alpha > 0.12
    height, width = mask.shape
    seen = np.zeros(mask.shape, dtype=bool)
    found = []
    for y in range(height):
        xs = np.flatnonzero(mask[y] & ~seen[y])
        for x in xs:
            if seen[y, x]:
                continue
            queue = deque([(y, x)])
            seen[y, x] = True
            pixels = []
            minx = maxx = x
            miny = maxy = y
            while queue:
                cy, cx = queue.popleft()
                pixels.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if ny < 0 or nx < 0 or ny >= height or nx >= width or seen[ny, nx] or not mask[ny, nx]:
                        continue
                    seen[ny, nx] = True
                    queue.append((ny, nx))
                    minx = min(minx, nx)
                    maxx = max(maxx, nx)
                    miny = min(miny, ny)
                    maxy = max(maxy, ny)
            if len(pixels) >= min_pixels:
                found.append({
                    "n": len(pixels),
                    "box": (minx, miny, maxx, maxy),
                    "pixels": pixels,
                })
    found.sort(key=lambda item: (item["box"][1], item["box"][0]))
    return found


def rgba_of(cut, alpha):
    return np.dstack([cut.astype(np.uint8), (np.clip(alpha, 0, 1) * 255).astype(np.uint8)])


def crop_component(rgba, comp):
    minx, miny, maxx, maxy = comp["box"]
    piece = rgba[miny : maxy + 1, minx : maxx + 1].copy()
    keep = np.zeros(piece.shape[:2], dtype=bool)
    for y, x in comp["pixels"]:
        keep[y - miny, x - minx] = True
    piece[..., 3] = np.where(keep, piece[..., 3], 0)
    return trim(piece)


def blank_enamel_words(piece):
    """Wipe the painted greeting so the live name can sit on the enamel."""
    height, width = piece.shape[:2]
    rgb = piece[..., :3].astype(np.int16)
    alpha = piece[..., 3]
    enamel = (alpha > 160) & (rgb[..., 0] > 200) & (rgb[..., 1] > 190) & (rgb[..., 2] > 170)
    if enamel.sum() < 50:
        return piece
    color = np.median(piece[enamel][:, :3], axis=0).astype(np.uint8)
    y0, y1 = int(height * 0.22), int(height * 0.78)
    x0, x1 = int(width * 0.055), int(width * 0.945)
    piece[y0:y1, x0:x1, :3] = color
    piece[y0:y1, x0:x1, 3] = 255
    return piece


def blank_coin_count(piece):
    """Cover the painted digits with brass texture from the lower face."""
    height, width = piece.shape[:2]
    src = piece[int(height * 0.62) : int(height * 0.80), int(width * 0.34) : int(width * 0.50)]
    if src.size == 0:
        return piece
    patch = Image.fromarray(src, "RGBA").resize((int(width * 0.34), int(height * 0.42)), Image.Resampling.BILINEAR)
    canvas = Image.fromarray(piece, "RGBA")
    canvas.paste(patch, (int(width * 0.50), int(height * 0.30)), patch)
    return np.asarray(canvas)


def paint_yard_icon(piece):
    """Add room on the left and paint a locomotive ahead of the words."""
    height, width = piece.shape[:2]
    border = 34
    extra = 92
    out = np.zeros((height, width + extra, 4), dtype=np.uint8)
    out[:, :border] = piece[:, :border]
    enamel = piece[:, border : border + 6]
    for x in range(border, extra + border):
        out[:, x] = enamel[:, min(enamel.shape[1] - 1, (x // 2) % enamel.shape[1])]
    out[:, extra + border :] = piece[:, border:]
    image = Image.fromarray(out, "RGBA")
    draw = ImageDraw.Draw(image)
    left = border + 8
    top = int(height * 0.18)
    iw = extra - 24
    ih = int(height * 0.64)
    ink = (27, 39, 71, 255)
    fill = (255, 250, 243, 255)
    outline = 3

    def blob(box):
        draw.rounded_rectangle([int(v) for v in box], radius=6, fill=fill, outline=ink, width=outline)

    blob([left, top + ih * 0.34, left + iw * 0.58, top + ih * 0.78])
    blob([left + iw * 0.42, top + ih * 0.08, left + iw * 0.74, top + ih * 0.78])
    blob([left + iw * 0.62, top + ih * 0.36, left + iw * 0.96, top + ih * 0.78])
    blob([left + iw * 0.12, top, left + iw * 0.28, top + ih * 0.4])
    wheel_r = max(4, ih // 7)
    for cx in (left + iw * 0.24, left + iw * 0.5, left + iw * 0.76):
        cy = top + ih * 0.84
        draw.ellipse([cx - wheel_r, cy - wheel_r, cx + wheel_r, cy + wheel_r], fill=ink)
        inner = wheel_r * 0.45
        draw.ellipse([cx - inner, cy - inner, cx + inner, cy + inner], fill=fill)
    return np.asarray(image)


def slice_frame(button, fill_rgb, name):
    """9-slice from the Ride button's riveted brass corners, with a flat enamel center."""
    edge = 28
    size = edge * 4
    tile = np.zeros((size, size, 4), dtype=np.uint8)
    tile[..., :3] = np.array(fill_rgb, dtype=np.uint8)
    tile[..., 3] = 255
    tile[:edge, :edge] = button[:edge, :edge]
    tile[:edge, -edge:] = button[:edge, -edge:]
    tile[-edge:, :edge] = button[-edge:, :edge]
    tile[-edge:, -edge:] = button[-edge:, -edge:]
    top_edge = button[:edge, edge : edge + 8]
    bot_edge = button[-edge:, edge : edge + 8]
    left_edge = button[edge : edge + 8, :edge]
    right_edge = button[edge : edge + 8, -edge:]
    for x in range(edge, size - edge):
        tile[:edge, x] = top_edge[:, (x // 2) % top_edge.shape[1]]
        tile[-edge:, x] = bot_edge[:, (x // 2) % bot_edge.shape[1]]
    for y in range(edge, size - edge):
        tile[y, :edge] = left_edge[(y // 2) % left_edge.shape[0]]
        tile[y, -edge:] = right_edge[(y // 2) % right_edge.shape[0]]
    path = UI / f"{name}.webp"
    save_webp(tile, path)
    return {"file": str(path.relative_to(ROOT)), "edge": edge, "size": size}


def fire_mask(piece):
    """Recolor the gray flatcar deck and frame. Leave the red engine alone."""
    rgb = piece[..., :3].astype(np.int16)
    alpha = piece[..., 3]
    red = rgb[..., 0].astype(np.int16)
    gray = (
        (alpha > 40)
        & (np.abs(rgb[..., 0] - rgb[..., 1]) < 28)
        & (np.abs(rgb[..., 1] - rgb[..., 2]) < 28)
        & (red < 190)
        & (red > 40)
    )
    # The ladder and straps are gray too, but they belong to the truck. Keep the lower deck.
    height = piece.shape[0]
    deck = np.zeros(piece.shape[:2], dtype=bool)
    deck[int(height * 0.62) :] = True
    keep = gray & deck
    mask = np.zeros_like(piece)
    mask[keep] = 255
    mask[..., 3] = np.where(keep, 255, 0)
    return mask


def candy_mask(piece):
    """The striped pink body can be recolored. Candy on the roof stays as painted."""
    rgb = piece[..., :3].astype(np.float32)
    alpha = piece[..., 3]
    height = piece.shape[0]
    body = np.zeros(piece.shape[:2], dtype=bool)
    body[int(height * 0.42) : int(height * 0.86)] = True
    pink = (rgb[..., 0] > 180) & (rgb[..., 0] > rgb[..., 2] + 20) & (rgb[..., 1] > 80) & (rgb[..., 1] < 210)
    keep = body & (alpha > 40) & pink
    mask = np.zeros_like(piece)
    mask[keep] = 255
    mask[..., 3] = np.where(keep, 255, 0)
    return mask


def art_record(piece, kind):
    info = measure(piece)
    height, width = piece.shape[:2]
    alpha = piece[..., 3]
    # Sill: the lowest row that is mostly the car, used to sit the sprite on the rail.
    row_fill = (alpha > 20).mean(axis=1)
    solid = np.where(row_fill > 0.25)[0]
    sill = int(solid[-1]) if len(solid) else height - 1
    scale = 5
    info.update({
        "U": round(width / scale, 1),
        "V": round(height / scale, 1),
        "bl": round(width * 0.04 / scale, 1),
        "fb": round(sill / scale, 1),
        "L": round(width * 0.9 / scale, 1),
        "len": round(width / scale, 1),
        "w": width,
        "h": height,
        "kind": kind,
    })
    native = info["native"]
    # measure() reports native as the median of all opaque pixels.
    if kind == "fire":
        info["nat"] = "red"
    elif kind == "candy":
        info["nat"] = "pink"
    info["native_rgb"] = native
    return info


def contact(rows, path):
    pad = 16
    label_h = 28
    width = pad
    height = pad
    placed = []
    y = pad
    for title, images in rows:
        row_h = max(image.shape[0] for image in images) if images else 0
        x = pad
        row_w = pad
        for image in images:
            placed.append((x, y + label_h, image))
            x += image.shape[1] + pad
            row_w = x
        placed.append((pad, y, title))
        y += label_h + row_h + pad
        width = max(width, row_w)
        height = y
    sheet = Image.new("RGBA", (width, height), (196, 196, 196, 255))
    draw = ImageDraw.Draw(sheet)
    for item in placed:
        if isinstance(item[2], str):
            draw.text((item[0], item[1]), item[2], fill=(20, 24, 40, 255))
        else:
            image = Image.fromarray(item[2], "RGBA")
            sheet.paste(image, (item[0], item[1]), image)
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(path)
    print("contact", path, sheet.size)


def separate_steam(logo):
    """Lift the little steam puffs off the whistle so they can drift on their own."""
    alpha = logo[..., 3]
    rgb = logo[..., :3].astype(np.int16)
    # Steam is the pale cloud to the right of the whistle, near the top.
    height, width = alpha.shape
    steam = (alpha > 80) & (rgb.min(axis=2) > 210) & (np.arange(height)[:, None] < height * 0.42)
    steam[:, : int(width * 0.45)] = False
    if steam.sum() < 30:
        return logo, None
    puff = np.zeros_like(logo)
    puff[steam] = logo[steam]
    puff = trim(puff)
    cleaned = logo.copy()
    cleaned[steam, 3] = 0
    return cleaned, puff


def main():
    UI.mkdir(parents=True, exist_ok=True)
    menu = Image.open(MENU_SRC).convert("RGB")
    cut, alpha, _bg = cut_array(np.asarray(menu), 26)
    full = rgba_of(cut, alpha)
    parts = components(alpha, 200)
    print("menu parts", [(item["n"], item["box"]) for item in parts])
    big = [item for item in parts if item["n"] > 20000]
    big.sort(key=lambda item: item["box"][1])
    logo_item = big[0]
    rest = sorted(big[1:], key=lambda item: item["box"][0])
    # plate is the wide short piece. Buttons are wide. The coin is the squarer one on the right.
    plate_item = max(rest, key=lambda item: item["box"][2] - item["box"][0])
    buttons = [item for item in rest if item is not plate_item]
    buttons.sort(key=lambda item: item["box"][0])
    ride_item, yard_item, coin_item = buttons
    named = {
        "logo": crop_component(full, logo_item),
        "plate": crop_component(full, plate_item),
        "ride": crop_component(full, ride_item),
        "yard": crop_component(full, yard_item),
        "coin": crop_component(full, coin_item),
    }
    puffs = []
    for item in parts:
        if item["n"] > 20000:
            continue
        puff = crop_component(full, item)
        ox = item["box"][0] - logo_item["box"][0]
        oy = item["box"][1] - logo_item["box"][1]
        puffs.append({"image": puff, "x": int(ox), "y": int(oy)})
    logo, steam = separate_steam(named["logo"])
    named["logo"] = logo
    if steam is not None:
        named["steam"] = steam
    named["plate"] = blank_enamel_words(named["plate"])
    named["coin"] = blank_coin_count(named["coin"])
    named["yard"] = paint_yard_icon(named["yard"])
    puff_meta = []
    for index, puff in enumerate(puffs):
        path = UI / f"steam{index}.webp"
        save_webp(puff["image"], path)
        puff_meta.append({"file": f"ui/steam{index}.webp", "x": puff["x"], "y": puff["y"], "w": int(puff["image"].shape[1]), "h": int(puff["image"].shape[0])})
        named[f"steam{index}"] = puff["image"]
    (OUT / "steam.json").write_text(json.dumps({"logo": [int(v) for v in named["logo"].shape[:2]], "puffs": puff_meta}, indent=2) + "\n")

    menu_files = {
        "logo": UI / "logo.webp",
        "plate": UI / "plate.webp",
        "ride": UI / "ride.webp",
        "yard": UI / "yard.webp",
        "coin": UI / "coin.webp",
    }
    if "steam" in named:
        menu_files["steam"] = UI / "steam.webp"
    for key, path in menu_files.items():
        save_webp(named[key], path)
        print(key, named[key].shape, path)

    frames = {
        "frame-navy": (27, 42, 74),
        "frame-green": (36, 122, 64),
        "frame-gold": (212, 168, 74),
        "frame-paper": (255, 250, 243),
    }
    frame_info = {name: slice_frame(named["ride"], color, name) for name, color in frames.items()}

    cars = Image.open(CAR_SRC).convert("RGB")
    cut, alpha, _bg = cut_array(np.asarray(cars), 26)
    full = rgba_of(cut, alpha)
    parts = components(alpha, 400)
    print("car parts", [(item["n"], item["box"]) for item in parts])
    car_pieces = []
    for item in parts:
        minx, miny, maxx, maxy = item["box"]
        if (maxy - miny) < 40:
            print("skip rail", item["box"])
            continue
        car_pieces.append(crop_component(full, item))
    car_pieces.sort(key=lambda piece: -piece[..., 3].sum())
    fire, candy = car_pieces[0], car_pieces[1]
    # Left piece is the fire truck.
    if fire.shape[1] > 0 and candy.shape[1] > 0:
        # crop_component lost original x. Sort by redness of the left half of the sheet instead.
        pass
    # Re-associate by original box x.
    kept = []
    for item in parts:
        minx, miny, maxx, maxy = item["box"]
        if (maxy - miny) < 80:
            continue
        kept.append((minx, crop_component(full, item)))
    kept.sort()
    fire = kept[0][1]
    candy = kept[1][1]
    save_webp(fire, CARS / "fire.webp")
    save_webp(candy, CARS / "candy.webp")
    save_webp(fire_mask(fire), CARS / "fire_m.webp")
    save_webp(candy_mask(candy), CARS / "candy_m.webp")
    records = {"fire": art_record(fire, "fire"), "candy": art_record(candy, "candy")}
    (OUT / "car-measure.json").write_text(json.dumps(records, indent=2) + "\n")
    print(json.dumps({key: {k: records[key][k] for k in ("U", "V", "fb", "L", "len", "nat", "lum", "w", "h")} for key in records}, indent=2))

    contact([
        ("logo plate", [named["logo"], named["plate"]]),
        ("ride yard coin", [named["ride"], named["yard"], named["coin"]] + [puff["image"] for puff in puffs]),
        ("frames", [np.asarray(Image.open(UI / f"{name}.webp").convert("RGBA")) for name in frames]),
        ("cars", [fire, candy]),
    ], OUT / "menu-car-contact.png")
    print("frames", json.dumps(frame_info))


if __name__ == "__main__":
    sys.exit(main())
