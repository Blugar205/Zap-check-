import manifest from "../assets/manifest.json" with { type: "json" };
import { imageReady, loadImage } from "./assets.js";
import { INK, clamp, drawEmoji } from "./util.js";

const LAY = manifest.layers;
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

export function paintLevelBack(ctx, level, cam, geom, scale, width, height, time, seasonPaint) {
  const hits = [];
  if (!level) return hits;
  const base = geom.trY + 8 * scale;
  for (const house of level.houses) {
    const sx = house.x - cam;
    if (sx < -280 || sx > width + 280) continue;
    const hit = drawBuilding(ctx, house, cam, base, scale * 0.9, null);
    if (hit) hits.push(hit);
  }
  for (const tree of level.trees) {
    const sx = tree.x - cam;
    if (sx < -160 || sx > width + 160) continue;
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

function archMouths(ctx, tunnel, cam, geom, scale, stone) {
  const Hh = 150 * scale;
  const base = geom.trB - 2 * scale;
  for (const [px, dir] of [[tunnel.a, 1], [tunnel.b, -1]]) {
    const X = px - cam;
    const fade = ctx.createLinearGradient(X, 0, X + dir * 70 * scale, 0);
    fade.addColorStop(0, "rgba(8,8,16,0.95)");
    fade.addColorStop(0.5, "rgba(8,8,16,0.45)");
    fade.addColorStop(1, "rgba(8,8,16,0)");
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(X, base);
    ctx.lineTo(X, base - Hh + 28 * scale);
    ctx.quadraticCurveTo(X, base - Hh, X + dir * 28 * scale, base - Hh);
    ctx.lineTo(X + dir * 70 * scale, base - Hh);
    ctx.lineTo(X + dir * 70 * scale, base);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(X - dir * 12 * scale, base);
    ctx.lineTo(X - dir * 12 * scale, base - Hh + 24 * scale);
    ctx.quadraticCurveTo(X - dir * 12 * scale, base - Hh - 12 * scale, X + dir * 22 * scale, base - Hh - 12 * scale);
    ctx.lineTo(X + dir * 46 * scale, base - Hh - 12 * scale);
    ctx.lineTo(X + dir * 46 * scale, base - Hh + 6 * scale);
    ctx.lineTo(X + dir * 22 * scale, base - Hh + 6 * scale);
    ctx.quadraticCurveTo(X + dir * 4 * scale, base - Hh + 6 * scale, X + dir * 4 * scale, base - Hh + 26 * scale);
    ctx.lineTo(X + dir * 4 * scale, base);
    ctx.closePath();
    ctx.fillStyle = stone;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * scale;
    ctx.stroke();
  }
}

function paintMountain(ctx, tunnel, cam, geom, scale, width, night, front) {
  const place = tunnelPlacement(tunnel, scale, night);
  if (!place) return;
  const art = manifest.mountains.art[place.key];
  const rec = loadImage(`mountains/${place.key}.webp`);
  if (!art || !imageReady(rec)) return;
  const ww = place.K * art.w;
  const hh = place.K * art.h;
  const left = place.left - cam;
  const foot = geom.trB + 2 * scale;
  const top = foot - hh;
  if (left > width + 40 || left + ww < -40) return;
  if (!front) {
    ctx.drawImage(rec.img, left, top, ww, hh);
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(tunnel.a - cam, top - 8, Math.max(8, tunnel.b - tunnel.a), foot - top + 8);
  ctx.clip();
  ctx.drawImage(rec.img, left, top, ww, hh);
  ctx.restore();
  archMouths(ctx, tunnel, cam, geom, scale, manifest.mountains.stone[place.key] || "#7d7a70");
}

function riverPath(ctx, xa, xb, top, height, scale) {
  ctx.beginPath();
  ctx.moveTo(xa, top);
  ctx.lineTo(xb, top);
  ctx.lineTo(xb - 40 * scale, height + 8);
  ctx.lineTo(xa + 40 * scale, height + 8);
  ctx.closePath();
}

export function paintGroundCut(ctx, level, cam, geom, scale, width, height, drawGround) {
  drawGround(0, width);
  if (!level || !level.bridges.length) return;
  for (const bridge of level.bridges) {
    const xa = bridge.a - cam;
    const xb = bridge.b - cam;
    if (xb < -30 || xa > width + 30) continue;
    const top = geom.trB - 4 * scale;
    ctx.save();
    riverPath(ctx, xa, xb, top, height, scale);
    ctx.clip();
    const water = ctx.createLinearGradient(0, top, 0, height);
    water.addColorStop(0, "#b7e6fb");
    water.addColorStop(0.35, "#3aa0d8");
    water.addColorStop(1, "#1a5f86");
    ctx.fillStyle = water;
    ctx.fillRect(xa - 80 * scale, top, xb - xa + 160 * scale, height - top + 20);
    ctx.restore();
    ctx.strokeStyle = "#5b3d28";
    ctx.lineWidth = Math.max(3, 4 * scale);
    const deckTop = geom.trStub - 2 * scale;
    for (let x = xa + 16 * scale; x < xb - 10 * scale; x += 34 * scale) {
      ctx.beginPath();
      ctx.moveTo(x, deckTop + 8 * scale);
      ctx.lineTo(x, Math.min(height - 8, deckTop + 78 * scale));
      ctx.moveTo(x, deckTop + 14 * scale);
      ctx.lineTo(x + 34 * scale, deckTop + 70 * scale);
      ctx.stroke();
    }
    ctx.fillStyle = "#8a5d3b";
    ctx.fillRect(xa, deckTop, xb - xa, Math.max(10, geom.trB - deckTop));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(xa, deckTop, xb - xa, Math.max(10, geom.trB - deckTop));
  }
}

export function paintLevelFront(ctx, level, cam, geom, scale, width, time, trainHits) {
  const hits = [];
  if (!level) return hits;
  for (const tunnel of level.tunnels) paintMountain(ctx, tunnel, cam, geom, scale, width, level.night, true);
  const gy = geom.gy;
  for (const cross of level.crossings) {
    const x = cross.x - cam;
    if (x < -80 || x > width + 80) continue;
    const top = geom.trB - 2 * scale;
    const bot = Math.min(geom.grassY + 120 * scale, geom.gy + 210 * scale);
    const half = 32 * scale;
    const spread = 16 * scale;
    ctx.beginPath();
    ctx.moveTo(x - half, top);
    ctx.lineTo(x + half, top);
    ctx.lineTo(x + half + spread, bot);
    ctx.lineTo(x - half - spread, bot);
    ctx.closePath();
    ctx.fillStyle = "#8b8f99";
    ctx.fill();
    ctx.strokeStyle = "rgba(27,39,71,0.55)";
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();
    ctx.strokeStyle = "#f6d32b";
    ctx.lineWidth = 4 * scale;
    ctx.setLineDash([12 * scale, 10 * scale]);
    ctx.beginPath();
    ctx.moveTo(x, top + 4 * scale);
    ctx.lineTo(x, bot - 2 * scale);
    ctx.stroke();
    ctx.setLineDash([]);
    const cy = top + 42 * scale;
    const carSize = 36 * scale;
    drawEmoji(ctx, cross.emoji, x, cy, carSize);
    hits.push({
      kind: "crossing",
      x0: x - carSize,
      x1: x + carSize,
      y0: cy - carSize,
      y1: cy + carSize,
      cross,
    });
  }
  for (const animal of level.animals) {
    const x = animal.x - cam;
    if (x < -40 || x > width + 40) continue;
    const y = geom.gTop + 18 * scale;
    drawEmoji(ctx, animal.emoji, x, y, 34 * scale);
    hits.push({ kind: "animal", x0: x - 24 * scale, x1: x + 24 * scale, y0: y - 24 * scale, y1: y + 24 * scale, animal });
  }
  for (const gate of level.gates || []) {
    const x = gate.x - cam;
    if (x < -30 || x > width + 30) continue;
    const post = 8 * scale;
    const top = geom.trY - 118 * scale;
    ctx.fillStyle = "#6d4b33";
    ctx.fillRect(x - 70 * scale, top, post, geom.trY - top);
    ctx.fillRect(x + 62 * scale, top, post, geom.trY - top);
    const board = gate.season === "winter" ? "#9fd3f5" : gate.season === "fall" ? "#ef7d2d" : gate.season === "summer" ? "#ffc928" : "#ff9ccc";
    ctx.fillStyle = board;
    ctx.fillRect(x - 78 * scale, top - 28 * scale, 156 * scale, 36 * scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 78 * scale, top - 28 * scale, 156 * scale, 36 * scale);
    const icon = gate.season === "winter" ? "❄️" : gate.season === "fall" ? "🍁" : gate.season === "summer" ? "☀️" : "🌷";
    drawEmoji(ctx, icon, x, top - 10 * scale, 26 * scale);
  }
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
