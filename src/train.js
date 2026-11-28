import manifest from "../assets/manifest.json" with { type: "json" };
import { imageReady, loadImage } from "./assets.js";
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

function drawCar(ctx, car, x0, gy, unit, dist) {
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
  const rec = loadImage(art.file);
  if (imageReady(rec)) ctx.drawImage(rec.img, dx, dy, dw, dh);
  else fallbackBody(ctx, dx, dy, dw, dh, manifest.colors[car.color] || manifest.colors[art.nat]);
  return { x0: dx, x1: dx + dw, y0: dy, y1: gy + 4, type: car.type, color: car.color, name: car.type === "caboose" ? "Caboose" : manifest.cars[car.type]?.name };
}

function drawEngine(ctx, id, conf, fx, gy, unit, dist) {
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
    const stack = art.stack ? [dx + art.stack[0] * dw, dy + art.stack[1] * dh] : null;
    return { x0: dx, x1: dx + dw, y0: dy, y1: gy + 4, name: spec.name, stack };
  }
  const art = manifest.engArt[id];
  const dw = spec.len * unit;
  const dh = (dw * art.h) / art.w;
  const dx = fx - dw;
  const dy = gy + unit - dh;
  const rec = loadImage(spec.file);
  if (imageReady(rec)) ctx.drawImage(rec.img, dx, dy, dw, dh);
  else fallbackBody(ctx, dx, dy, dw, dh, manifest.colors[conf.color] || "#e53935");
  const stack = art.pts && art.pts.stack ? [dx + art.pts.stack[0] * dw, dy + art.pts.stack[1] * dh] : [dx + dw * 0.7, dy];
  return { x0: dx, x1: fx, y0: dy, y1: gy + 4, name: spec.name, color: conf.color, stack, dist };
}

/**
 * Draw the saved train facing right. Hit boxes match the sprites that were painted.
 * `fx` is the nose. Cars trail to the left. Returns hits and the smoke point.
 */
export function drawTrain(ctx, save, fx, gy, scale, dist, hop = 0) {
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
    const box = drawCar(ctx, placed[i].car, placed[i].x0, gy, scale, dist);
    hits.push({ kind: "car", ...box });
  }
  const engineBox = drawEngine(ctx, engine, conf, fx, gy, unit, dist);
  hits.push({ kind: "engine", ...engineBox });
  ctx.restore();
  return { hits, stack: engineBox.stack, nose: fx, tail: cursor };
}

export function engineLabel(save) {
  const spec = manifest.engines[save.engine] || manifest.engines.puffer;
  return spec.name;
}
