import manifest from "../assets/manifest.json" with { type: "json" };
import { imageReady, loadImage } from "./assets.js";
import { paintedCar } from "./recolor.js";
import { paintShine } from "./shine.js";
import { INK, roundRect } from "./util.js";

const WHEELS = manifest.wheels;

export function wheelName(car) {
  if (WHEELS.includes(car.wheel)) return car.wheel;
  if ((car.shine || 0) >= 2) return "gold";
  return manifest.wheelOf[car.color] || "silver";
}

export function consist(save) {
  const engine = manifest.engines[save.engine] ? save.engine : "puffer";
  const cars = save.cars.map((car) => ({ ...car }));
  if (save.caboose && save.caboose.on !== false) {
    cars.push({ type: "caboose", color: save.caboose.color, shine: save.caboose.shine, wheel: save.caboose.wheel });
  }
  return { engine, cars };
}

/** Screen x of the last car's left edge when the nose is at fx. */
export function trainTail(save, fx, scale) {
  const { engine, cars } = consist(save);
  const spec = manifest.engines[engine] || manifest.engines.puffer;
  const unit = scale * (spec.size || 1);
  let cursor = fx - spec.len * unit - 6 * scale;
  for (const car of cars) {
    const art = manifest.carArt[car.type];
    cursor -= ((art && art.len) || 100) * scale + 8 * scale;
  }
  return cursor + 8 * scale;
}

function fallbackBody(ctx, x, y, w, h, color) {
  ctx.fillStyle = color || "#e53935";
  roundRect(ctx, x, y, Math.max(8, w), Math.max(8, h), 10);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawCar(ctx, car, x0, gy, unit, dist, time) {
  const art = manifest.carArt[car.type];
  const len = (art ? art.len : 100) * unit;
  if (!art) {
    fallbackBody(ctx, x0, gy - 70 * unit, len, 60 * unit, manifest.colors[car.color]);
    return { x0, x1: x0 + len, y0: gy - 70 * unit, y1: gy, type: car.type, color: car.color };
  }
  const dw = art.U * unit;
  const dh = art.V * unit;
  const dx = x0 - 6 * unit;
  const dy = gy - 19 * unit - art.fb * unit;
  const colored = paintedCar(car.type, car.color);
  const rec = loadImage(art.file);
  const source = colored || (imageReady(rec) ? rec.img : null);
  if (source) {
    ctx.drawImage(source, dx, dy, dw, dh);
    paintShine(ctx, source, dx, dy, dw, dh, art.roof, car.shine || 0, time, unit, car.type);
  } else fallbackBody(ctx, dx, dy, dw, dh, manifest.colors[car.color] || manifest.colors[art.nat]);
  if (car.flashUntil && time < car.flashUntil) {
    const life = Math.max(0, (car.flashUntil - time) / 0.75);
    ctx.save();
    ctx.globalAlpha = 0.85 * life;
    if (car.type === "fire") {
      ctx.fillStyle = life > 0.5 ? "#ff3b30" : "#fff4c2";
      ctx.beginPath();
      ctx.arc(dx + dw * 0.78, dy + dh * 0.22, 7 * unit, 0, Math.PI * 2);
      ctx.arc(dx + dw * 0.9, dy + dh * 0.16, 5 * unit, 0, Math.PI * 2);
      ctx.fill();
    } else if (car.type === "candy") {
      ctx.fillStyle = "#fff6c2";
      for (let i = 0; i < 7; i += 1) {
        ctx.fillRect(dx + dw * (0.18 + i * 0.1), dy + dh * (0.08 + (i % 3) * 0.08), 3.2 * unit, 3.2 * unit);
      }
    }
    ctx.restore();
  }
  return { x0: dx, x1: dx + dw, y0: dy, y1: gy + 4, type: car.type, color: car.color, name: car.type === "caboose" ? "Caboose" : manifest.cars[car.type]?.name };
}

function drawEngine(ctx, id, conf, fx, gy, unit, dist, time) {
  const spec = manifest.engines[id];
  if (spec.kind === "legend") {
    const art = manifest.legendArt[spec.art];
    const sc = (spec.len * unit) / ((art.front - art.rear) * art.w);
    const dw = art.w * sc;
    const dh = art.h * sc;
    const dx = fx - art.front * dw;
    const dy = gy - 2 * unit - dh;
    const rec = loadImage(spec.file);
    if (imageReady(rec)) ctx.drawImage(rec.img, dx, dy, dw, dh);
    else fallbackBody(ctx, fx - spec.len * unit, gy - 80 * unit, spec.len * unit, 70 * unit, "#2b3350");
    const at = (pair) => (pair ? [dx + pair[0] * dw, dy + pair[1] * dh] : null);
    const stack = at(art.stack);
    return {
      x0: dx, x1: dx + dw, y0: dy, y1: gy + 4, name: spec.name, stack,
      legend: { fx: spec.fx, stack, fx1: at(art.fx1), fx2: at(art.fx2) },
    };
  }
  const art = manifest.engArt[id];
  const dw = spec.len * unit;
  const dh = (dw * art.h) / art.w;
  const dx = fx - dw;
  const dy = gy + unit - dh;
  const bob = Math.sin(dist / 22) * 1.7 * unit;
  ctx.save();
  ctx.translate(0, bob);
  const rec = loadImage(spec.file);
  if (imageReady(rec)) {
    ctx.drawImage(rec.img, dx, dy, dw, dh);
    paintShine(ctx, rec.img, dx, dy, dw, dh, art.roof, conf.shine || 0, time, unit, id);
  } else fallbackBody(ctx, dx, dy, dw, dh, manifest.colors[conf.color] || "#e53935");
  ctx.restore();
  const stack = art.pts && art.pts.stack ? [dx + art.pts.stack[0] * dw, dy + bob + art.pts.stack[1] * dh] : [dx + dw * 0.7, dy + bob];
  return { x0: dx, x1: fx, y0: dy + bob, y1: gy + 4, name: spec.name, color: conf.color, stack, dist };
}

/**
 * Draw the saved train facing right. Hit boxes match the sprites that were painted.
 * `fx` is the nose. Cars trail to the left. Returns hits and the smoke point.
 */
export function drawTrain(ctx, save, fx, gy, scale, dist, hop = 0, time = 0) {
  const { engine, cars } = consist(save);
  const spec = manifest.engines[engine];
  const unit = scale * (spec.size || 1);
  const conf = (save.engines && save.engines[engine]) || { color: spec.color || "red", shine: 0 };
  const hits = [];
  let cursor = fx - spec.len * unit - 6 * scale;
  const placed = [];
  for (const car of cars) {
    const art = manifest.carArt[car.type];
    const len = (art ? art.len : 100) * scale;
    placed.push({ car, x0: cursor - len });
    cursor -= len + 8 * scale;
  }
  ctx.save();
  if (hop) ctx.translate(0, -hop);
  for (let i = placed.length - 1; i >= 0; i--) {
    const box = drawCar(ctx, placed[i].car, placed[i].x0, gy, scale, dist, time + i * 0.17);
    hits.push({ kind: "car", index: i, ...box });
  }
  const engineBox = drawEngine(ctx, engine, conf, fx, gy, unit, dist, time);
  hits.push({ kind: "engine", ...engineBox });
  ctx.restore();
  return { hits, stack: engineBox.stack, legend: engineBox.legend || null, nose: fx, tail: cursor };
}

export function paintThumb(canvas, piece) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 150;
  const h = canvas.clientHeight || 78;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#d7ecb8";
  ctx.fillRect(0, h * 0.62, w, h);
  ctx.fillStyle = "#7d8696";
  ctx.fillRect(0, h - 12, w, 4);
  let ready = false;
  if (piece.kind === "engine") {
    const spec = manifest.engines[piece.id];
    const rec = loadImage(spec.file);
    ready = imageReady(rec);
    const unit = Math.min((w - 10) / spec.len, (h - 16) / (spec.hU || 100));
    if (piece.locked) ctx.globalAlpha = 0.4;
    drawEngine(ctx, piece.id, piece.conf, w - 4, h - 6, unit, 0, 0);
    ctx.globalAlpha = 1;
  } else {
    const art = manifest.carArt[piece.car.type];
    const file = art ? art.file : "";
    ready = file ? imageReady(loadImage(file)) : false;
    const len = art ? art.len : 100;
    const unit = Math.min((w - 12) / len, (h - 16) / 78);
    if (piece.locked) ctx.globalAlpha = 0.4;
    drawCar(ctx, piece.car, 6, h - 6, unit, 0, 0);
    ctx.globalAlpha = 1;
  }
  return ready;
}

/** A car picture for a question button, using the painted sprite. */
export function paintCarCard(ctx, width, height, car) {
  const type = car.type || "box";
  const art = manifest.carArt[type];
  const painted = paintedCar(type, car.color);
  if (!art || !painted) return false;
  ctx.clearRect(0, 0, width, height);
  const unit = Math.min((width * 0.92) / art.U, (height * 0.62) / art.V);
  const dw = art.U * unit;
  const dh = art.V * unit;
  const gy = height - Math.max(6, 12 * unit);
  const dx = (width - dw) / 2;
  const dy = gy - 16 * unit - art.fb * unit;
  ctx.drawImage(painted, dx, dy, dw, dh);
  return true;
}

export function engineLabel(save) {
  const spec = manifest.engines[save.engine] || manifest.engines.puffer;
  return spec.name;
}
