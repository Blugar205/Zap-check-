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

function drawWheels(ctx, car, x0, lengthUnits, gy, unit, dist) {
  const name = wheelName(car);
  const rec = loadImage(manifest.wheelFile[name]);
  const radius = 10 * unit;
  const spin = dist / Math.max(1, radius);
  const spots = [14.5, 35.5, lengthUnits - 35.5, lengthUnits - 14.5];
  for (const spot of spots) {
    const cx = x0 + spot * unit;
    const cy = gy - radius;
    if (imageReady(rec)) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(spin);
      ctx.drawImage(rec.img, -radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.fillStyle = "#39404f";
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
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
  drawWheels(ctx, car, dx + art.bl * unit, art.L, gy, unit, dist);
  const colored = paintedCar(car.type, car.color);
  const rec = loadImage(art.file);
  const source = colored || (imageReady(rec) ? rec.img : null);
  if (source) {
    ctx.drawImage(source, dx, dy, dw, dh);
    paintShine(ctx, source, dx, dy, dw, dh, art.roof, car.shine || 0, time, unit, car.type);
  } else fallbackBody(ctx, dx, dy, dw, dh, manifest.colors[car.color] || manifest.colors[art.nat]);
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
  const rec = loadImage(spec.file);
  if (imageReady(rec)) {
    ctx.drawImage(rec.img, dx, dy, dw, dh);
    paintShine(ctx, rec.img, dx, dy, dw, dh, art.roof, conf.shine || 0, time, unit, id);
  } else fallbackBody(ctx, dx, dy, dw, dh, manifest.colors[conf.color] || "#e53935");
  const stack = art.pts && art.pts.stack ? [dx + art.pts.stack[0] * dw, dy + art.pts.stack[1] * dh] : [dx + dw * 0.7, dy];
  return { x0: dx, x1: fx, y0: dy, y1: gy + 4, name: spec.name, color: conf.color, stack, dist };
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

export function engineLabel(save) {
  const spec = manifest.engines[save.engine] || manifest.engines.puffer;
  return spec.name;
}
