import manifest from "../assets/manifest.json" with { type: "json" };
import { blit, imageReady, loadImage } from "./assets.js";
import { drawSmoke } from "./effects.js";
import { drawTrain } from "./train.js";
import { INK } from "./util.js";
import { landmarksNear, layGeom, layoutViewport, sceneryNear } from "./world.js";

const LAY = manifest.layers;
const SKY = [177, 218, 227];

function stripRows(ctx, rec, scroll, y, height, x0, x1, sy0, sy1, mirror) {
  if (!imageReady(rec)) return false;
  const img = rec.img;
  const iw = img.naturalWidth;
  const topSrc = Math.max(0, sy0);
  const botSrc = Math.min(img.naturalHeight, sy1);
  const sh = botSrc - topSrc;
  const tile = (iw * height) / sh;
  const top = Math.round(y);
  const pxH = Math.round(y + height) - top;
  if (tile < 1 || pxH < 1 || sh < 1) return false;
  for (let k = Math.floor((x0 + scroll) / tile); k * tile - scroll < x1; k++) {
    const dx = k * tile - scroll;
    const left = Math.round(Math.max(x0, dx));
    const right = Math.round(Math.min(x1, dx + tile));
    if (right <= left) continue;
    const src = (edge) => Math.max(0, Math.min(iw, ((edge - dx) / tile) * iw));
    if (mirror && k & 1) {
      const sa = Math.max(0, Math.min(iw, ((dx + tile - right) / tile) * iw));
      const sb = Math.max(0, Math.min(iw, ((dx + tile - left) / tile) * iw));
      ctx.save();
      ctx.translate(left + right, 0);
      ctx.scale(-1, 1);
      blit(ctx, img, sa, topSrc, Math.max(0.5, sb - sa), sh, left, top, right - left, pxH);
      ctx.restore();
    } else {
      const sa = src(left);
      const sb = src(right);
      blit(ctx, img, sa, topSrc, Math.max(0.5, sb - sa), sh, left, top, right - left, pxH);
    }
  }
  return true;
}

function strip(ctx, rec, scroll, y, height, x0, x1, mirror) {
  const ih = rec && rec.img ? rec.img.naturalHeight : 0;
  return stripRows(ctx, rec, scroll, y, height, x0, x1, 0, ih || 1, mirror);
}

function paintSky(ctx, width, geom, scale, cam) {
  const sky = LAY.strips.sky;
  const kS = Math.min(geom.skyB / sky.h, 0.95 * scale + 0.15);
  const sh = sky.h * kS;
  const top = geom.skyB - sh;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(1, top));
  grad.addColorStop(0, "rgb(120,176,214)");
  grad.addColorStop(1, `rgb(${SKY[0]},${SKY[1]},${SKY[2]})`);
  ctx.fillStyle = grad;
  ctx.fillRect(-2, -2, width + 4, geom.skyB + 8);
  const rec = loadImage("layers/sky_spring.webp");
  if (!strip(ctx, rec, cam * LAY.parallax.sky, top, sh + 1, 0, width, true)) {
    ctx.fillStyle = `rgb(${SKY[0]},${SKY[1]},${SKY[2]})`;
    ctx.fillRect(0, 0, width, geom.skyB);
  }
  return { top, kS };
}

function paintSun(ctx, width, rail, scale, time) {
  const x = width * 0.86;
  const y = Math.max(54, Math.min(rail * 0.22, 120));
  const r = 34 * scale;
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3);
  glow.addColorStop(0, "rgba(255,230,120,0.55)");
  glow.addColorStop(1, "rgba(255,230,120,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = "#ffd84d";
  ctx.lineWidth = 5 * scale;
  ctx.lineCap = "round";
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r + 6 * scale), Math.sin(a) * (r + 6 * scale));
    ctx.lineTo(Math.cos(a) * (r + 18 * scale), Math.sin(a) * (r + 18 * scale));
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.fillStyle = "#ffd84d";
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x - 10 * scale, y - 4 * scale, 3.2 * scale, 0, Math.PI * 2);
  ctx.arc(x + 10 * scale, y - 4 * scale, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.lineWidth = 2.4 * scale;
  ctx.arc(x, y + 4 * scale, 11 * scale, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  return { x, y, r: r + 8 };
}

function paintClouds(ctx, width, skyTop, kS, scale, cam, time) {
  const kc = Math.min(kS, 0.95 * scale);
  for (const cloud of LAY.cloudRun) {
    const spec = LAY.clouds[cloud.i];
    const rec = loadImage(`layers/${spec.n}.webp`);
    if (!imageReady(rec)) continue;
    const k = kc * (cloud.k || 1);
    const span = width + 900 * kc;
    const x = ((cloud.f * span - cam * LAY.parallax.clouds - time * cloud.v) % span + span) % span - 400 * kc;
    ctx.drawImage(rec.img, x, skyTop + cloud.y * kS, spec.w * k, spec.h * k);
  }
}

function paintHills(ctx, width, geom, cam) {
  const rec = loadImage("layers/hills_spring.webp");
  if (!strip(ctx, rec, cam * LAY.parallax.hills, geom.hY, geom.hH, 0, width, true)) {
    ctx.fillStyle = "#9ad46f";
    ctx.fillRect(0, geom.hY + 40, width, geom.hH);
  }
}

function paintLandmarks(ctx, cam, width, gy, scale) {
  for (const mark of landmarksNear(cam, width)) {
    const art = manifest.mountains.art[mark.key];
    const rec = loadImage(`mountains/${mark.key}.webp`);
    if (!art || !imageReady(rec)) continue;
    const hh = mark.lift * scale;
    const ww = (hh * art.w) / art.h;
    ctx.drawImage(rec.img, mark.screenX - ww / 2, gy - 26 * scale - hh, ww, hh);
  }
}

function paintProp(ctx, file, artW, artH, heightUnits, x, base, scale) {
  const rec = loadImage(file);
  const hh = heightUnits * scale;
  const ww = (hh * artW) / artH;
  if (!imageReady(rec)) return;
  ctx.drawImage(rec.img, x - ww / 2, base - hh, ww, hh);
}

function paintTreesAndHouses(ctx, cam, width, base, scale) {
  const { trees, houses } = sceneryNear(cam, width);
  for (const house of houses) {
    const sx = house.x - cam;
    if (sx < -220 || sx > width + 220) continue;
    const art = manifest.buildings.art[house.key];
    const height = manifest.buildings.height[house.key];
    if (!art) continue;
    paintProp(ctx, `buildings/${house.key}.webp`, art.w, art.h, height, sx, base, scale * 1.05);
  }
  for (const tree of trees) {
    const sx = tree.x - cam;
    if (sx < -140 || sx > width + 140) continue;
    const size = manifest.trees.art[tree.key];
    const kind = tree.key.split("_")[0];
    const height = manifest.trees.height[kind];
    if (!size) continue;
    paintProp(ctx, `trees/${tree.key}.webp`, size[0], size[1], height * tree.scale, sx, base, scale);
  }
}

function paintTrackAndGround(ctx, width, height, geom, cam) {
  const track = LAY.strips.track;
  const ground = LAY.strips.ground;
  const trackRec = loadImage("layers/track_base.webp");
  if (!strip(ctx, trackRec, cam, geom.trY, track.h * geom.kt, 0, width, false)) {
    ctx.fillStyle = "#6d4b33";
    ctx.fillRect(0, geom.trY, width, track.h * geom.kt);
    ctx.fillStyle = "#c5c9d1";
    ctx.fillRect(0, geom.trY + track.near * geom.kt, width, 6);
  }
  const groundRec = loadImage("layers/ground_spring.webp");
  const gH = ground.h * geom.kg;
  const drewGround = strip(ctx, groundRec, cam, geom.gTop, gH, 0, width, true);
  if (!drewGround) {
    ctx.fillStyle = "#74c44f";
    ctx.fillRect(0, geom.gTop, width, height - geom.gTop + 8);
    ctx.fillStyle = "#6b4a2b";
    ctx.fillRect(0, geom.gTop + gH * 0.45, width, height);
    return;
  }
  // Keep the soil cutaway going to the bottom of the screen instead of a flat band.
  const sy0 = ground.soil + 8;
  const sy1 = ground.h;
  const band = Math.max(12, (sy1 - sy0) * geom.kg);
  let y = geom.gTop + gH - 2;
  let guard = 0;
  while (y < height + 2 && guard < 8) {
    stripRows(ctx, groundRec, cam + guard * 40, y, band, 0, width, sy0, sy1, true);
    y += band - 1;
    guard += 1;
  }
}

/**
 * Paint the whole frame. Nothing is left from the previous frame.
 * Images that are still loading get a flat color instead of a stall.
 */
export function paintFrame(ctx, view, game) {
  const { width, height, scale, gy, rail } = layoutViewport(view.width, view.height);
  const geom = layGeom(gy, scale, height);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  // Grass first. Sky is painted over the top, so a gap under the rails stays green.
  ctx.fillStyle = "#6ea344";
  ctx.fillRect(-4, -4, width + 8, height + 8);

  const sky = paintSky(ctx, width, geom, scale, game.cam);
  const sun = paintSun(ctx, width, rail, scale, game.t);
  paintClouds(ctx, width, sky.top, sky.kS, scale, game.cam, game.t);
  paintLandmarks(ctx, game.cam, width, gy, scale);
  paintHills(ctx, width, geom, game.cam);
  paintTreesAndHouses(ctx, game.cam, width, gy - 18 * scale, scale);
  paintTrackAndGround(ctx, width, height, geom, game.cam);

  const fx = Math.round(width * (height > width ? 0.8 : 0.7));
  const hop = game.hopUntil && game.t < game.hopUntil ? Math.sin(((game.hopUntil - game.t) / 0.45) * Math.PI) * 12 * scale : 0;
  const train = drawTrain(ctx, game.save, fx, gy, scale, game.dist, hop);
  if (train.stack) drawSmoke(ctx, game.smoke);
  game.hits = train.hits;
  game.sun = sun;
  game.stack = train.stack;
  game.view = { width, height, scale, gy, rail, fx };
}

export function resizeCanvas(canvas) {
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  const dpr = Math.min(manifest.scale.maxDpr, window.devicePixelRatio || 1);
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  return { width, height, dpr };
}

export const HOME_FILES = [
  "layers/sky_spring.webp",
  "layers/hills_spring.webp",
  "layers/track_base.webp",
  "layers/ground_spring.webp",
  "layers/cloud0.webp",
  "layers/cloud1.webp",
  "mountains/grassy.webp",
  "trees/oak.webp",
  "trees/pine.webp",
  "buildings/cottage.webp",
  "engines/puffer.webp",
  "cars/box.webp",
  "cars/caboose.webp",
  "wheels/wheel_blue.webp",
  "wheels/wheel_gold.webp",
  "wheels/wheel_silver.webp",
];
