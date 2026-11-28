import manifest from "../assets/manifest.json" with { type: "json" };
import { imageReady, loadImage } from "./assets.js";
import { INK, clamp, drawSceneEmoji, roundRect } from "./util.js";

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

function darkMouth(ctx, x, geom, scale) {
  const base = geom.trB + 2 * scale;
  const crown = geom.trY - 150 * scale;
  ctx.fillStyle = "#101218";
  ctx.beginPath();
  ctx.moveTo(x - 26 * scale, base);
  ctx.lineTo(x - 24 * scale, geom.trY - 20 * scale);
  ctx.quadraticCurveTo(x, crown, x + 24 * scale, geom.trY - 20 * scale);
  ctx.lineTo(x + 26 * scale, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#2a241e";
  ctx.lineWidth = 3 * scale;
  ctx.stroke();
}

function paintMountain(ctx, tunnel, cam, geom, scale, width, night, front) {
  const mid = (tunnel.a + tunnel.b) / 2 - cam;
  if (mid < 60 || mid > width - 40) return;
  const place = tunnelPlacement(tunnel, scale, night);
  if (!place) return;
  const art = manifest.mountains.art[place.key];
  const rec = loadImage(`mountains/${place.key}.webp`);
  if (!art || !imageReady(rec)) return;
  const box = mountainBox(place, art, cam, geom, scale);
  const span0 = tunnel.a - cam - 70 * scale;
  const span1 = tunnel.b - cam + 70 * scale;
  if (!front) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(span0, box.top - 8, span1 - span0, box.foot - box.top + 16);
    ctx.clip();
    fillRock(ctx, place, art, box, span0, span1);
    ctx.drawImage(rec.img, box.left, box.top, box.ww, box.hh);
    ctx.restore();
    darkMouth(ctx, tunnel.a - cam, geom, scale);
    darkMouth(ctx, tunnel.b - cam, geom, scale);
    return;
  }
  const lip = 22 * scale;
  const x0 = tunnel.a - cam + lip;
  const x1 = tunnel.b - cam - lip;
  if (x1 <= x0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, box.top - 8, x1 - x0, box.foot - box.top + 16);
  ctx.clip();
  fillRock(ctx, place, art, box, x0, x1);
  ctx.drawImage(rec.img, box.left, box.top, box.ww, box.hh);
  ctx.restore();
}

function riverPath(ctx, xa, xb, top, height, scale) {
  ctx.beginPath();
  ctx.moveTo(xa, top);
  ctx.lineTo(xb, top);
  ctx.lineTo(xb - 40 * scale, height + 8);
  ctx.lineTo(xa + 40 * scale, height + 8);
  ctx.closePath();
}

function paintBridge(ctx, xa, xb, geom, scale, height, time) {
  const top = geom.trB - 6 * scale;
  const deckTop = geom.trStub - 2 * scale;
  const deckBot = geom.trB + 4 * scale;
  ctx.save();
  riverPath(ctx, xa, xb, top, height, scale);
  ctx.clip();
  const water = ctx.createLinearGradient(0, top, 0, height);
  water.addColorStop(0, "#d7f4ff");
  water.addColorStop(0.18, "#7ec8ea");
  water.addColorStop(0.55, "#2f8ec4");
  water.addColorStop(1, "#143e5c");
  ctx.fillStyle = water;
  ctx.fillRect(xa - 80 * scale, top, xb - xa + 160 * scale, height - top + 24);
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const rx = xa + 12 * scale + ((i * 47 + time * (12 + (i % 3) * 4)) % Math.max(20, xb - xa - 16));
    const ry = top + 18 * scale + (i % 5) * 16 * scale;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx + 10 * scale, ry - 3 * scale, rx + 22 * scale, ry);
    ctx.stroke();
  }
  ctx.restore();
  const bank = ctx.createLinearGradient(0, top, 0, top + 70 * scale);
  bank.addColorStop(0, "#6a4a32");
  bank.addColorStop(1, "rgba(58,36,22,0)");
  ctx.fillStyle = bank;
  ctx.beginPath();
  ctx.moveTo(xa, top);
  ctx.lineTo(xa + 36 * scale, top + 64 * scale);
  ctx.lineTo(xa - 8 * scale, top + 64 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(xb, top);
  ctx.lineTo(xb - 36 * scale, top + 64 * scale);
  ctx.lineTo(xb + 8 * scale, top + 64 * scale);
  ctx.closePath();
  ctx.fill();
  const legBot = Math.min(height - 6, deckBot + 92 * scale);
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
}

export function paintGroundCut(ctx, level, cam, geom, scale, width, height, drawGround, time = 0) {
  drawGround(0, width);
  if (!level || !level.bridges.length) return;
  for (const bridge of level.bridges) {
    const xa = bridge.a - cam;
    const xb = bridge.b - cam;
    if (xb < -30 || xa > width + 30) continue;
    paintBridge(ctx, xa, xb, geom, scale, height, time);
  }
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

function paintCrossing(ctx, cross, cam, geom, scale, width) {
  const x = cross.x - cam;
  if (x < -140 || x > width + 140) return null;
  const track = manifest.layers.strips.track;
  const top = geom.trY + track.far * geom.kt - 2 * scale;
  const bot = geom.trB + 56 * scale;
  const half = 28 * scale;
  const spread = 22 * scale;
  const road = ctx.createLinearGradient(x, top, x, bot);
  road.addColorStop(0, "#b7bec8");
  road.addColorStop(0.4, "#8d939e");
  road.addColorStop(1, "#6a707a");
  ctx.beginPath();
  ctx.moveTo(x - half, top);
  ctx.lineTo(x + half, top);
  ctx.lineTo(x + half + spread, bot);
  ctx.lineTo(x - half - spread, bot);
  ctx.closePath();
  ctx.fillStyle = road;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "#f6d32b";
  ctx.lineWidth = 4 * scale;
  ctx.setLineDash([10 * scale, 8 * scale]);
  ctx.beginPath();
  ctx.moveTo(x, top + 2 * scale);
  ctx.lineTo(x, bot - 4 * scale);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const row of [track.far, track.near]) {
    const ry = geom.trY + row * geom.kt;
    const hw = (row === track.near ? 40 : 32) * scale;
    ctx.fillStyle = "#5c6572";
    ctx.fillRect(x - hw, ry, hw * 2, 5 * scale);
    ctx.fillStyle = "#e4e9f0";
    ctx.fillRect(x - hw, ry, hw * 2, 1.6 * scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x - hw, ry, hw * 2, 5 * scale);
  }
  const postX = x - 62 * scale;
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(postX - 3 * scale, geom.trY - 78 * scale, 6 * scale, 78 * scale + (geom.trB - geom.trY));
  ctx.strokeStyle = INK;
  ctx.strokeRect(postX - 3 * scale, geom.trY - 78 * scale, 6 * scale, 78 * scale + (geom.trB - geom.trY));
  ctx.save();
  ctx.translate(postX, geom.trY - 70 * scale);
  for (const angle of [0.7, -0.7]) {
    ctx.save();
    ctx.rotate(angle);
    roundRect(ctx, -22 * scale, -4 * scale, 44 * scale, 8 * scale, 2 * scale);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  const car = paintWaitingCar(ctx, x + 6 * scale, geom.trB + 28 * scale, scale, cross.emoji);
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

export function paintLevelFront(ctx, level, cam, geom, scale, width, time, trainHits) {
  const hits = [];
  if (!level) return hits;
  for (const tunnel of level.tunnels) paintMountain(ctx, tunnel, cam, geom, scale, width, level.night, true);
  for (const cross of level.crossings) {
    const hit = paintCrossing(ctx, cross, cam, geom, scale, width);
    if (hit) hits.push(hit);
  }
  for (const animal of level.animals) {
    const x = animal.x - cam;
    if (x < -40 || x > width + 40) continue;
    const y = geom.gTop + 8 * scale;
    const size = 40 * scale;
    drawSceneEmoji(ctx, animal.emoji, x, y, size);
    hits.push({ kind: "animal", x0: x - size * 0.55, x1: x + size * 0.55, y0: y - size * 0.55, y1: y + size * 0.55, animal });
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
