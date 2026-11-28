import manifest from "../assets/manifest.json" with { type: "json" };
import { imageReady, loadImage } from "./assets.js";
import { clamp } from "./util.js";

const cache = new Map();

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Recolor a painted car through its mask. Screen or multiply shifts the
 * lightness, then a color blend sets the hue. Cached per car and color.
 * Returns null until both images have loaded.
 */
export function paintedCar(type, color) {
  const art = manifest.carArt[type];
  if (!art) return null;
  const key = `${type}|${color}`;
  if (cache.has(key)) return cache.get(key);
  const src = loadImage(art.file);
  const mask = loadImage(art.mask);
  if (!imageReady(src) || !imageReady(mask)) return null;
  const w = src.img.naturalWidth;
  const h = src.img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  g.drawImage(src.img, 0, 0, w, h);
  if (!color || color === art.nat) {
    cache.set(key, canvas);
    return canvas;
  }
  const plate = document.createElement("canvas");
  plate.width = w;
  plate.height = h;
  const pg = plate.getContext("2d");
  const layer = (fill) => {
    pg.globalCompositeOperation = "source-over";
    pg.clearRect(0, 0, w, h);
    pg.drawImage(mask.img, 0, 0, w, h);
    pg.globalCompositeOperation = "source-in";
    pg.fillStyle = fill;
    pg.fillRect(0, 0, w, h);
    return plate;
  };
  const [r, gg, b] = hexRgb(manifest.colors[color] || "#888888");
  let light = (0.3 * r + 0.59 * gg + 0.11 * b) / 255;
  if (color === "white") light = 0.86;
  else if (color === "black") light = 0.2;
  else if (color === "yellow") light = Math.max(light, 0.72);
  const native = art.lum;
  if (light > native + 0.01) {
    const v = Math.round(clamp(1 - (1 - light) / (1 - native), 0, 1) * 255);
    g.globalCompositeOperation = "screen";
    g.drawImage(layer(`rgb(${v},${v},${v})`), 0, 0);
  } else if (light < native - 0.01) {
    const v = Math.round(clamp(light / native, 0, 1) * 255);
    g.globalCompositeOperation = "multiply";
    g.drawImage(layer(`rgb(${v},${v},${v})`), 0, 0);
  }
  g.globalCompositeOperation = "color";
  g.drawImage(layer(manifest.colors[color]), 0, 0);
  g.globalCompositeOperation = "source-over";
  cache.set(key, canvas);
  return canvas;
}
