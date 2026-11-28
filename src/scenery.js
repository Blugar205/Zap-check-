import manifest from "../assets/manifest.json" with { type: "json" };
import { blit, imageReady, loadImage } from "./assets.js";
import { INK, clamp, drawSceneEmoji, mulberry32, roundRect } from "./util.js";

const LAY = manifest.layers;
const CREATURES = {
  bunny: "animals/bunny.webp",
  rabbit: "animals/bunny.webp",
  sheep: "animals/sheep.webp",
  cow: "animals/cow.webp",
  chick: "animals/chick.webp",
  duck: "animals/duck.webp",
  horse: "animals/horse.webp",
  pig: "animals/pig.webp",
  fox: "animals/fox.webp",
};

export const CREATURE_FILES = [...new Set(Object.values(CREATURES)), "animals/bird.webp"];
const TUNNEL = manifest.mountains.tunnel;

function artFor(key) {
  if (manifest.buildings.art[key]) return { art: manifest.buildings.art[key], base: key };
  for (const [base, list] of Object.entries(manifest.buildings.variants || {})) {
    if (list.includes(key)) return { art: manifest.buildings.art[base], base };
  }
  return null;
}

function tunnelKey(tunnel, night) {
  if (night) return (tunnel.a % 2 === 0) ? "volcano" : "rocky";
  return TUNNEL[tunnel.season] || "grassy";
}

export function seasonSlices(level, cam, width) {
  if (!level || !level.seasons || level.seasons.length < 2) {
    return [{ season: level ? level.seasons[0].season : "spring", x0: 0, x1: width, alpha: 1 }];
  }
  const fade = LAY.crossfadePx || 320;
  const slices = [];
  const marks = level.seasons;
  for (let i = 0; i < marks.length; i++) {
    const season = marks[i].season;
    const prev = i > 0 ? marks[i - 1].season : season;
    const a = i === 0 ? -1e9 : marks[i].x - cam - fade / 2;
    const b = i === marks.length - 1 ? 1e9 : marks[i + 1].x - cam + fade / 2;
    if (b < 0 || a > width) continue;
    if (i > 0 && season !== prev) {
      const steps = 8;
      for (let j = 0; j < steps; j++) {
        const sa = a + (j * fade) / steps;
        const sb = sa + fade / steps;
        if (sb < 0 || sa > width) continue;
        slices.push({ season, x0: Math.max(0, sa), x1: Math.min(width, sb), alpha: (j + 0.5) / steps });
      }
    }
    const from = i === 0 || season === prev ? a : a + fade;
    const x0 = Math.max(0, from);
    const x1 = Math.min(width, b);
    if (x1 > x0) slices.push({ season, x0, x1, alpha: 1 });
  }
  return slices.length ? slices : [{ season: marks[0].season, x0: 0, x1: width, alpha: 1 }];
}

export function clipSlice(ctx, x0, x1) {
  ctx.beginPath();
  ctx.rect(x0, -40, Math.max(1, x1 - x0), 8000);
  ctx.clip();
}

function drawBuilding(ctx, house, cam, base, scale, lights) {
  const info = artFor(house.key);
  if (!info) return null;
  const sx = house.x - cam;
  const height = (manifest.buildings.height[info.base] || 100) * scale;
  const ww = (height * info.art.w) / info.art.h;
  const x0 = sx - ww / 2;
  const y0 = base - height;
  if (info.base === "station") {
    const deck = base + 4 * scale;
    ctx.fillStyle = "#c4b7a2";
    ctx.fillRect(x0 - 8 * scale, deck - 10 * scale, ww + 16 * scale, 10 * scale);
    ctx.fillStyle = "#f6d32b";
    ctx.fillRect(x0 - 8 * scale, deck - 10 * scale, ww + 16 * scale, 3 * scale);
    ctx.fillStyle = "#8d5a3b";
    ctx.fillRect(x0 - 6 * scale, deck, ww + 12 * scale, 12 * scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 - 8 * scale, deck - 10 * scale, ww + 16 * scale, 22 * scale);
  }
  const rec = loadImage(`buildings/${house.key}.webp`);
  if (!imageReady(rec)) return null;
  ctx.drawImage(rec.img, x0, y0, ww, height);
  const hit = { kind: "house", x0, x1: x0 + ww, y0, y1: base, house };
  if (lights && info.art.win) {
    for (const [wx, wy, w2, h2] of info.art.win) {
      lights.push({ x: x0 + wx * ww, y: y0 + wy * height, w: w2 * ww, h: h2 * height });
    }
  }
  return hit;
}

function overlapsSpan(sx, span) {
  if (!span) return false;
  return sx > span.left - 24 && sx < span.right + 24;
}

export function paintLevelBack(ctx, level, cam, geom, scale, width, height, time, seasonPaint, cover) {
  const hits = [];
  if (!level) return hits;
  const base = geom.trY + 8 * scale;
  for (const house of level.houses) {
    const sx = house.x - cam;
    if (overlapsSpan(sx, cover)) continue;
    if (sx < -520 || sx > width + 520) continue;
    const hit = drawBuilding(ctx, house, cam, base, scale * 0.9, null);
    if (hit) hits.push(hit);
  }
  for (const tree of level.trees) {
    const sx = tree.x - cam;
    if (overlapsSpan(sx, cover)) continue;
    if (sx < -420 || sx > width + 420) continue;
    const size = manifest.trees.art[tree.key];
    const kind = tree.key.split("_")[0];
    const th = manifest.trees.height[kind];
    if (!size) continue;
    const rec = loadImage(`trees/${tree.key}.webp`);
    if (!imageReady(rec)) continue;
    const hh = th * tree.scale * scale;
    const ww = (hh * size[0]) / size[1];
    ctx.save();
    if (tree.shake > 0) {
      ctx.translate(sx, base);
      ctx.rotate(Math.sin(time * 24) * 0.05 * tree.shake);
      ctx.translate(-sx, -base);
    }
    ctx.drawImage(rec.img, sx - ww / 2, base - hh, ww, hh);
    ctx.restore();
    hits.push({ kind: "tree", x0: sx - ww / 2, x1: sx + ww / 2, y0: base - hh, y1: base, tree });
  }
  for (const tunnel of level.tunnels) {
    paintMountain(ctx, tunnel, cam, geom, scale, width, level.night, false);
  }
  return hits;
}

function mtnProf(art, f) {
  if (!art.prof || f < 0 || f > 1) return 0;
  const n = art.prof.length;
  const i = clamp(f * n - 0.5, 0, n - 1);
  const i0 = Math.floor(i);
  const i1 = Math.min(n - 1, i0 + 1);
  return art.prof[i0] + (art.prof[i1] - art.prof[i0]) * (i - i0);
}

/** Scale and shift the painted mountain so the rock stays taller than the train between both mouths. */
function tunnelPlacement(tunnel, scale, night) {
  const key = tunnelKey(tunnel, night);
  const art = manifest.mountains.art[key];
  if (!art) return null;
  if (tunnel._place && tunnel._place.scale === scale && tunnel._place.key === key) return tunnel._place;
  const need = 190 * scale;
  const mid = (tunnel.a + tunnel.b) / 2;
  const k0 = (tunnel.b - tunnel.a + 280 * scale) / art.w;
  let place = null;
  for (let K = k0; K < k0 * 8 && !place; K *= 1.06) {
    const ww = K * art.w;
    for (const o of [0, -0.08, 0.08, -0.16, 0.16, -0.24, 0.24]) {
      const left = mid - ww / 2 + o * ww;
      let ok = true;
      for (let i = 0; i <= 8 && ok; i++) {
        const f = (tunnel.a + ((tunnel.b - tunnel.a) * i) / 8 - left) / ww;
        if (f < 0.04 || f > 0.96 || mtnProf(art, f) * K * art.h < need) ok = false;
      }
      if (ok) place = { key, K, left, scale };
    }
  }
  if (!place) {
    const K = k0 * 2.4;
    place = { key, K, left: mid - (K * art.w) / 2, scale };
  }
  tunnel._place = place;
  return place;
}

function mountainBox(place, art, cam, geom, scale) {
  const ww = place.K * art.w;
  const hh = place.K * art.h;
  const left = place.left - cam;
  const foot = geom.trB + 2 * scale;
  return { ww, hh, left, foot, top: foot - hh };
}

/** Opaque rock under the painted mountain, so the sky holes in the art never show the train. */
function fillRock(ctx, place, art, box, x0, x1) {
  const a = Math.max(x0, box.left);
  const b = Math.min(x1, box.left + box.ww);
  if (b - a < 4) return;
  ctx.beginPath();
  ctx.moveTo(a, box.foot);
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const x = a + ((b - a) * i) / steps;
    const f = (x - box.left) / box.ww;
    ctx.lineTo(x, box.foot - mtnProf(art, f) * box.hh);
  }
  ctx.lineTo(b, box.foot);
  ctx.closePath();
  ctx.fillStyle = manifest.mountains.stone[place.key] || "#6e7568";
  ctx.fill();
}

function darkMouth(ctx, x, railY, scale) {
  const base = railY + 14 * scale;
  const crown = railY - 118 * scale;
  ctx.fillStyle = "#101218";
  ctx.beginPath();
  ctx.moveTo(x - 24 * scale, base);
  ctx.lineTo(x - 22 * scale, railY - 18 * scale);
  ctx.quadraticCurveTo(x, crown, x + 22 * scale, railY - 18 * scale);
  ctx.lineTo(x + 24 * scale, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#2c261f";
  ctx.lineWidth = 3 * scale;
  ctx.stroke();
}

function clipRock(ctx, place, art, box, x0, x1) {
  const a = Math.max(x0, box.left + 2);
  const b = Math.min(x1, box.left + box.ww - 2);
  if (b - a < 4) return false;
  ctx.beginPath();
  ctx.moveTo(a, box.foot);
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const x = a + ((b - a) * i) / steps;
    const f = (x - box.left) / box.ww;
    ctx.lineTo(x, box.foot - mtnProf(art, f) * box.hh);
  }
  ctx.lineTo(b, box.foot);
  ctx.closePath();
  ctx.clip();
  return true;
}

function paintMountain(ctx, tunnel, cam, geom, scale, width, night, front) {
  const place = tunnelPlacement(tunnel, scale, night);
  if (!place) return;
  const art = manifest.mountains.art[place.key];
  const rec = loadImage(`mountains/${place.key}.webp`);
  if (!art || !imageReady(rec)) return;
  const box = mountainBox(place, art, cam, geom, scale);
  if (box.left > width + 40 || box.left + box.ww < -40) return;
  const railY = geom.trY + manifest.layers.strips.track.near * geom.kt;
  if (!front) {
    ctx.save();
    if (clipRock(ctx, place, art, box, box.left, box.left + box.ww)) {
      fillRock(ctx, place, art, box, box.left, box.left + box.ww);
      ctx.drawImage(rec.img, box.left, box.top, box.ww, box.hh);
    }
    ctx.restore();
    darkMouth(ctx, tunnel.a - cam, railY, scale);
    darkMouth(ctx, tunnel.b - cam, railY, scale);
    return;
  }
  const lip = 28 * scale;
  const x0 = tunnel.a - cam + lip;
  const x1 = tunnel.b - cam - lip;
  if (x1 <= x0) return;
  ctx.save();
  if (clipRock(ctx, place, art, box, x0, x1)) {
    fillRock(ctx, place, art, box, x0, x1);
    ctx.drawImage(rec.img, box.left, box.top, box.ww, box.hh);
  }
  ctx.restore();
}

function riverPath(ctx, xa, xb, top, height, scale) {
  const flare = 96 * scale;
  ctx.beginPath();
  ctx.moveTo(xa, top);
  ctx.lineTo(xb, top);
  ctx.lineTo(xb + flare, height + 8);
  ctx.lineTo(xa - flare, height + 8);
  ctx.closePath();
}

export function railLine(geom) {
  return geom.trY + manifest.layers.strips.track.near * geom.kt;
}

function paintBridge(ctx, xa, xb, geom, scale, height) {
  const top = railLine(geom) + 4 * scale;
  const deckTop = top - 16 * scale;
  const deckBot = top + 8 * scale;
  const legBot = Math.min(height - 6, deckBot + 110 * scale);
  const step = 36 * scale;
  for (let x = xa + 18 * scale; x < xb - 12 * scale; x += step) {
    const wood = ctx.createLinearGradient(x, deckBot, x + 7 * scale, deckBot);
    wood.addColorStop(0, "#a56b3e");
    wood.addColorStop(0.45, "#6d4324");
    wood.addColorStop(1, "#4a2c16");
    ctx.fillStyle = wood;
    ctx.fillRect(x, deckBot, 7 * scale, legBot - deckBot);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, deckBot, 7 * scale, legBot - deckBot);
    ctx.beginPath();
    ctx.moveTo(x + 7 * scale, deckBot + 6 * scale);
    ctx.lineTo(x + step, legBot - 8 * scale);
    ctx.moveTo(x + step, deckBot + 6 * scale);
    ctx.lineTo(x + 7 * scale, legBot - 8 * scale);
    ctx.strokeStyle = "#3d2414";
    ctx.lineWidth = 3 * scale;
    ctx.stroke();
    ctx.strokeStyle = "#c48955";
    ctx.lineWidth = 1.4 * scale;
    ctx.stroke();
  }
  const deckH = Math.max(12 * scale, deckBot - deckTop);
  const deck = ctx.createLinearGradient(0, deckTop, 0, deckBot);
  deck.addColorStop(0, "#e0b07a");
  deck.addColorStop(0.35, "#a56b3e");
  deck.addColorStop(1, "#5c3a22");
  ctx.fillStyle = deck;
  ctx.fillRect(xa, deckTop, xb - xa, deckH);
  ctx.strokeStyle = "rgba(90,50,24,0.45)";
  ctx.lineWidth = 1;
  for (let x = xa + 14 * scale; x < xb; x += 16 * scale) {
    ctx.beginPath();
    ctx.moveTo(x, deckTop + 2);
    ctx.lineTo(x, deckBot - 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,236,210,0.35)";
  ctx.fillRect(xa, deckTop, xb - xa, 3 * scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(xa, deckTop, xb - xa, deckH);
  const near = railLine(geom);
  const far = geom.trY + manifest.layers.strips.track.far * geom.kt;
  for (const ry of [far, near]) {
    ctx.fillStyle = "#5e6774";
    ctx.fillRect(xa, ry, xb - xa, 4.5 * scale);
    ctx.fillStyle = "#e8eef6";
    ctx.fillRect(xa, ry, xb - xa, 1.4 * scale);
  }
}

export function riverClip(ctx, spans, geom, scale, height) {
  const top = railLine(geom) + 4 * scale;
  const flare = 96 * scale;
  for (const span of spans) {
    ctx.moveTo(span.a, top);
    ctx.lineTo(span.b, top);
    ctx.lineTo(span.b + flare, height + 8);
    ctx.lineTo(span.a - flare, height + 8);
    ctx.closePath();
  }
}

export function bridgeSpans(level, cam, width) {
  if (!level || !level.bridges) return [];
  return level.bridges
    .map((bridge) => ({ a: bridge.a - cam, b: bridge.b - cam }))
    .filter((span) => span.b > -80 && span.a < width + 80);
}

const tileCache = new Map();

function paintedTile(key, size, seed, draw) {
  const id = `${key}:${size}:${seed}`;
  const cached = tileCache.get(id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext("2d"), size, mulberry32(seed));
  tileCache.set(id, canvas);
  return canvas;
}

function waterTile() {
  return paintedTile("water", 192, 11, (g, size, rand) => {
    g.clearRect(0, 0, size, size);
    for (let i = 0; i < 22; i++) {
      g.fillStyle = rand() > 0.4 ? "rgba(255,255,255,0.22)" : "rgba(6,42,74,0.14)";
      g.beginPath();
      g.ellipse(rand() * size, rand() * size, 10 + rand() * 22, 1.8 + rand() * 2.2, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function roadTile() {
  return paintedTile("road", 160, 23, (g, size, rand) => {
    g.clearRect(0, 0, size, size);
    for (let i = 0; i < 64; i++) {
      g.fillStyle = rand() > 0.55 ? "rgba(255,246,226,0.18)" : "rgba(36,28,22,0.13)";
      g.beginPath();
      g.ellipse(rand() * size, rand() * size, 2 + rand() * 5, 1.3 + rand() * 2.2, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** A cached tile, scrolled so one world pixel always hits the same dab. The offset steps by whole pixels. */
function stampTile(ctx, tile, cam, top, height, left, right) {
  const tw = tile.width;
  const th = tile.height;
  const originX = -(((Math.round(cam) % tw) + tw) % tw);
  const yStart = Math.round(top);
  for (let y = yStart; y < top + height; y += th) {
    for (let x = originX; x < right; x += tw) {
      if (x + tw < left) continue;
      ctx.drawImage(tile, Math.round(x), Math.round(y));
    }
  }
}

export function paintRivers(ctx, spans, geom, scale, height, time, cam = 0) {
  const top = railLine(geom) + 4 * scale;
  const flare = 96 * scale;
  const drift = Math.round(Math.sin(time * 0.45) * 8);
  for (const span of spans) {
    ctx.save();
    riverPath(ctx, span.a, span.b, top, height, scale);
    ctx.clip();
    const water = ctx.createLinearGradient(0, top, 0, height);
    water.addColorStop(0, "#e9f8ff");
    water.addColorStop(0.12, "#9ed8f2");
    water.addColorStop(0.4, "#3aa0d4");
    water.addColorStop(0.72, "#1d6fa3");
    water.addColorStop(1, "#0e3d5c");
    ctx.fillStyle = water;
    ctx.fillRect(span.a - 180 * scale, top, span.b - span.a + 360 * scale, height - top + 24);
    stampTile(ctx, waterTile(), cam - drift, top, height - top + 24, span.a - 220 * scale, span.b + 220 * scale);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8;
      const y = top + (height - top) * t;
      const widen = t * flare;
      const wave = Math.sin(time * 0.7 + i * 0.8) * 5 * scale;
      ctx.beginPath();
      ctx.moveTo(span.a - widen + 8 * scale, y + wave);
      ctx.quadraticCurveTo(span.a + (span.b - span.a) * 0.5, y - 4 * scale + wave, span.b + widen - 8 * scale, y + wave);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    riverPath(ctx, span.a, span.b, top, height, scale);
    ctx.stroke();
    ctx.restore();
  }
}

export function paintTrestles(ctx, spans, geom, scale, height) {
  for (const span of spans) paintBridge(ctx, span.a, span.b, geom, scale, height);
}

export function paintGroundCut(ctx, level, cam, geom, scale, width, height, drawGround, time = 0) {
  const spans = bridgeSpans(level, cam, width);
  paintRivers(ctx, spans, geom, scale, height, time, cam);
  drawGround(0, width);
  paintTrestles(ctx, spans, geom, scale, height);
}

function paintWaitingCar(ctx, x, y, scale, emoji) {
  const w = 86 * scale;
  const h = 34 * scale;
  const color = emoji === "🚕" ? "#f6d32b" : emoji === "🚙" ? "#1e88e5" : emoji === "🚜" ? "#43a047" : "#e53935";
  ctx.fillStyle = "rgba(27,39,71,0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.42, w * 0.46, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x - w / 2, y - h * 0.35, w, h * 0.7, 8 * scale);
  ctx.fill();
  ctx.fillStyle = emoji === "🚕" ? "#f4f4f4" : "#d7e6f5";
  roundRect(ctx, x - w * 0.22, y - h * 0.85, w * 0.48, h * 0.55, 6 * scale);
  ctx.fill();
  ctx.fillStyle = "#9fd0ea";
  roundRect(ctx, x - w * 0.16, y - h * 0.75, w * 0.16, h * 0.32, 3 * scale);
  ctx.fill();
  roundRect(ctx, x + w * 0.04, y - h * 0.75, w * 0.16, h * 0.32, 3 * scale);
  ctx.fill();
  ctx.fillStyle = "#1b2747";
  for (const wx of [-w * 0.32, w * 0.28]) {
    ctx.beginPath();
    ctx.arc(x + wx, y + h * 0.28, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d0d6e0";
    ctx.beginPath();
    ctx.arc(x + wx, y + h * 0.28, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1b2747";
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  roundRect(ctx, x - w / 2, y - h * 0.35, w, h * 0.7, 8 * scale);
  ctx.stroke();
  roundRect(ctx, x - w * 0.22, y - h * 0.85, w * 0.48, h * 0.55, 6 * scale);
  ctx.stroke();
  return { x0: x - w / 2, x1: x + w / 2, y0: y - h * 0.9, y1: y + h * 0.55 };
}

function roadPath(ctx, x, top, bot, halfTop, halfBot) {
  ctx.beginPath();
  ctx.moveTo(x - halfTop, top);
  ctx.lineTo(x + halfTop, top);
  ctx.lineTo(x + halfBot, bot);
  ctx.lineTo(x - halfBot, bot);
  ctx.closePath();
}

function paintRoad(ctx, worldX, cam, top, bot, scale) {
  const x = Math.round(worldX - cam);
  const y0 = Math.round(top);
  const y1 = Math.round(bot);
  const halfTop = Math.round(22 * scale);
  const halfBot = Math.round(78 * scale);
  const shoulder = Math.round(14 * scale);
  ctx.fillStyle = "#c6a36a";
  roadPath(ctx, x, y0, y1, halfTop + shoulder, halfBot + shoulder);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  roadPath(ctx, x, y0, y1, halfTop, halfBot);
  ctx.clip();
  const road = ctx.createLinearGradient(x - halfBot, 0, x + halfBot, 0);
  road.addColorStop(0, "#8a7d70");
  road.addColorStop(0.18, "#6e6258");
  road.addColorStop(0.5, "#574e48");
  road.addColorStop(0.82, "#6e6258");
  road.addColorStop(1, "#8a7d70");
  ctx.fillStyle = road;
  ctx.fillRect(x - halfBot - 8, y0, (halfBot + 8) * 2, Math.max(1, y1 - y0));
  stampTile(ctx, roadTile(), cam, y0, y1 - y0, x - halfBot - 4, x + halfBot + 4);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  roadPath(ctx, x, y0, y1, halfTop, halfBot);
  ctx.stroke();
  ctx.strokeStyle = "#f6d32b";
  ctx.lineWidth = Math.max(2, 3 * scale);
  ctx.setLineDash([Math.round(10 * scale), Math.round(8 * scale)]);
  ctx.beginPath();
  ctx.moveTo(x, y0 + 4);
  ctx.lineTo(x, y1 - 4);
  ctx.stroke();
  ctx.setLineDash([]);
}

function seasonAt(level, worldX) {
  let season = (level.seasons && level.seasons[0] && level.seasons[0].season) || "spring";
  for (const mark of level.seasons || []) if (worldX >= mark.x) season = mark.season;
  return season;
}

function trackFile(season) {
  if (season === "fall") return "layers/track_fall.webp";
  if (season === "winter") return "layers/track_winter.webp";
  return "layers/track_base.webp";
}

/** Paint the real rail art back over the road so the street runs underneath. */
function paintTrackBand(ctx, level, cam, geom, worldX) {
  const track = manifest.layers.strips.track;
  const rec = loadImage(trackFile(seasonAt(level, worldX)));
  if (!imageReady(rec)) return;
  const img = rec.img;
  const iw = img.naturalWidth;
  const sy0 = Math.max(0, track.far - 10);
  const sy1 = Math.min(track.h, track.near + 18);
  const sh = sy1 - sy0;
  const y = geom.trY + sy0 * geom.kt;
  const height = sh * geom.kt;
  const scroll = Math.round(cam);
  const tile = (iw * height) / sh;
  const center = worldX - cam;
  const x0 = center - 160;
  const x1 = center + 160;
  const top = Math.round(y);
  const pxH = Math.round(y + height) - top;
  if (tile < 1 || pxH < 1) return;
  for (let k = Math.floor((x0 + scroll) / tile); k * tile - scroll < x1; k++) {
    const dx = k * tile - scroll;
    const left = Math.round(Math.max(x0, dx));
    const right = Math.round(Math.min(x1, dx + tile));
    if (right <= left) continue;
    const sa = Math.max(0, Math.min(iw, ((left - dx) / tile) * iw));
    const sb = Math.max(0, Math.min(iw, ((right - dx) / tile) * iw));
    blit(ctx, img, sa, sy0, Math.max(0.5, sb - sa), sh, left, top, right - left, pxH);
  }
}

function paintCrossbuck(ctx, x, geom, scale, width) {
  const rail = railLine(geom);
  const arm = 22 * scale;
  const left = x - 108 * scale;
  const right = x + 168 * scale;
  let postX = left;
  if (postX - arm < 6) postX = right;
  if (postX + arm > width - 6) postX = left;
  postX = Math.max(arm + 4, Math.min(width - arm - 4, postX));
  const foot = Math.round(rail + 62 * scale);
  const head = Math.round(foot - 82 * scale);
  ctx.fillStyle = "#f4efe4";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(postX - 3 * scale, head, 6 * scale, Math.max(8, foot - head));
  ctx.strokeRect(postX - 3 * scale, head, 6 * scale, Math.max(8, foot - head));
  ctx.save();
  ctx.translate(postX, head + 18 * scale);
  for (const angle of [0.78, -0.78]) {
    ctx.save();
    ctx.rotate(angle);
    roundRect(ctx, -arm, -4.5 * scale, arm * 2, 9 * scale, 2 * scale);
    ctx.fillStyle = "#fffef8";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * The end station can sit off the left edge on a phone, because the train
 * grows with scale and the stop does not. Park a station in the gap beside
 * the stopped train so the arrival still reads as a station.
 */
export function arrivalStationBox(level, cam, trainLeft, scale) {
  if (!level || level.state !== "done") return null;
  const art = manifest.buildings.art.station;
  if (!art) return null;
  const drawScale = scale * 0.9;
  const naturalH = (manifest.buildings.height.station || 135) * drawScale;
  const naturalW = (naturalH * art.w) / art.h;
  const onScreen = (level.houses || []).some((house) => {
    if (house.kind !== "station") return false;
    const sx = house.x - cam;
    return sx + naturalW * 0.35 > 16 && sx < trainLeft;
  });
  if (onScreen) return null;
  const room = trainLeft - 12 * scale;
  const ww = Math.min(naturalW, room - 8);
  if (ww < 72 * scale) return null;
  const cx = Math.max(ww * 0.5 + 6, room - ww * 0.5);
  return { cx, fit: ww / naturalW, drawScale, left: cx - ww / 2, right: cx + ww / 2 };
}

export function paintArrivalStation(ctx, box, geom, scale) {
  if (!box) return;
  const base = geom.trY + 8 * scale;
  drawBuilding(ctx, { x: box.cx, key: "station", kind: "station" }, 0, base, box.drawScale * box.fit, null);
}

export function paintCrossingDeck(ctx, level, cam, geom, scale, width) {
  const track = manifest.layers.strips.track;
  const far = geom.trY + track.far * geom.kt;
  const top = far - 34 * scale;
  const bot = railLine(geom) + 120 * scale;
  for (const cross of level.crossings || []) {
    const x = cross.x - cam;
    if (x < -220 || x > width + 220) continue;
    paintRoad(ctx, cross.x, cam, top, bot, scale);
    paintTrackBand(ctx, level, cam, geom, cross.x);
    paintCrossbuck(ctx, Math.round(x), geom, scale, width);
  }
}

function paintCrossing(ctx, cross, cam, geom, scale, width) {
  const x = cross.x - cam;
  if (x < -160 || x > width + 160) return null;
  const car = paintWaitingCar(ctx, x + 64 * scale, railLine(geom) + 54 * scale, scale, cross.emoji);
  return { kind: "crossing", ...car, cross };
}

function paintSeasonGate(ctx, gate, cam, geom, scale, width) {
  const x = gate.x - cam;
  if (x < -160 || x > width + 160) return;
  const season = gate.season === "winter" ? "#9fd3f5" : gate.season === "fall" ? "#ef7d2d" : gate.season === "summer" ? "#ffc928" : "#ff9ccc";
  const icon = gate.season === "winter" ? "❄️" : gate.season === "fall" ? "🍁" : gate.season === "summer" ? "☀️" : "🌷";
  const base = geom.trY + 6 * scale;
  const top = base - 132 * scale;
  for (const px of [x - 48 * scale, x + 40 * scale]) {
    const wood = ctx.createLinearGradient(px, 0, px + 10 * scale, 0);
    wood.addColorStop(0, "#c48955");
    wood.addColorStop(1, "#5c3a22");
    ctx.fillStyle = wood;
    ctx.fillRect(px, top, 10 * scale, base - top);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(px, top, 10 * scale, base - top);
  }
  ctx.fillStyle = "#6d4b33";
  ctx.beginPath();
  ctx.moveTo(x - 58 * scale, top + 8 * scale);
  ctx.quadraticCurveTo(x, top - 28 * scale, x + 58 * scale, top + 8 * scale);
  ctx.lineTo(x + 52 * scale, top + 18 * scale);
  ctx.quadraticCurveTo(x, top - 12 * scale, x - 52 * scale, top + 18 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#f6f1e6";
  ctx.beginPath();
  ctx.arc(x, top + 36 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = season;
  ctx.beginPath();
  ctx.arc(x, top + 36 * scale, 16 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawSceneEmoji(ctx, icon, x, top + 36 * scale, 22 * scale);
  ctx.fillStyle = "#8a5d3b";
  ctx.fillRect(x - 70 * scale, base - 8 * scale, 140 * scale, 10 * scale);
  ctx.strokeStyle = INK;
  ctx.strokeRect(x - 70 * scale, base - 8 * scale, 140 * scale, 10 * scale);
}

export function paintLevelFront(ctx, level, cam, geom, scale, width, time, trainHits, cover) {
  const hits = [];
  if (!level) return hits;
  for (const tunnel of level.tunnels) paintMountain(ctx, tunnel, cam, geom, scale, width, level.night, true);
  for (const cross of level.crossings) {
    const hit = paintCrossing(ctx, cross, cam, geom, scale, width);
    if (hit) hits.push(hit);
  }
  for (const animal of level.animals) {
    const x = animal.x - cam;
    if (overlapsSpan(x, cover)) continue;
    if (x < -160 || x > width + 160) continue;
    const y = geom.gTop + 6 * scale;
    const file = CREATURES[animal.name];
    const rec = file ? loadImage(file) : null;
    const size = 78 * scale;
    if (rec && imageReady(rec)) {
      const hh = size;
      const ww = hh * (rec.img.naturalWidth / Math.max(1, rec.img.naturalHeight));
      ctx.drawImage(rec.img, x - ww / 2, y - hh * 0.92, ww, hh);
      hits.push({ kind: "animal", x0: x - ww * 0.42, x1: x + ww * 0.42, y0: y - hh * 0.9, y1: y + hh * 0.08, animal });
    } else {
      drawSceneEmoji(ctx, animal.emoji, x, y - size * 0.35, 46 * scale);
      hits.push({ kind: "animal", x0: x - size * 0.4, x1: x + size * 0.4, y0: y - size, y1: y, animal });
    }
  }
  for (const gate of level.gates || []) paintSeasonGate(ctx, gate, cam, geom, scale, width);
  for (const bit of level.bits || []) {
    const x = bit.x - cam;
    ctx.globalAlpha = Math.max(0, bit.life);
    if (bit.kind === "snow") {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, bit.y, 3 * scale, 0, 7);
      ctx.fill();
    } else {
      ctx.fillStyle = bit.kind === "leaf" ? "#d35400" : "#ff9ec8";
      ctx.beginPath();
      ctx.ellipse(x, bit.y, 5 * scale, 3 * scale, bit.life, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.font = `700 ${Math.round(28 * scale)}px "Lilita One", "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  for (const item of level.floats || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, item.until - time));
    ctx.strokeText(item.text, item.x - cam, item.y);
    ctx.fillStyle = "#ffd740";
    ctx.fillText(item.text, item.x - cam, item.y);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (level.night) paintGlow(ctx, level, cam, geom, scale, width, trainHits);
  return hits;
}

function paintGlow(ctx, level, cam, geom, scale, width, trainHits) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.beginPath();
  ctx.rect(-10, -10, width + 20, geom.gy + 400);
  for (const hit of trainHits || []) {
    ctx.rect(hit.x0, hit.y0, hit.x1 - hit.x0, hit.y1 - hit.y0);
  }
  ctx.clip("evenodd");
  const base = geom.trY + 8 * scale;
  for (const house of level.houses) {
    const info = artFor(house.key);
    if (!info || !info.art.win) continue;
    const sx = house.x - cam;
    if (sx < -300 || sx > width + 300) continue;
    const height = (manifest.buildings.height[info.base] || 100) * scale * 0.9;
    const ww = (height * info.art.w) / info.art.h;
    const x0 = sx - ww / 2;
    const y0 = base - height;
    ctx.fillStyle = "rgba(255,214,120,0.85)";
    for (const [wx, wy, w2, h2] of info.art.win) {
      ctx.fillRect(x0 + wx * ww, y0 + wy * height, w2 * ww, h2 * height);
    }
  }
  ctx.restore();
}
