import manifest from "../assets/manifest.json" with { type: "json" };
import { blit, imageReady, loadImage } from "./assets.js";
import { drawBits, drawSmoke } from "./effects.js";
import { drawLegend } from "./legend.js";
import { drawTrain, trainTail } from "./train.js";
import { INK } from "./util.js";
import { arrivalStationBox, bridgeSpans, clipSlice, paintArrivalStation, paintCrossingDeck, paintLevelBack, paintLevelFront, paintRivers, paintTrestles, riverClip, seasonSlices } from "./scenery.js";
import { landmarksNear, layGeom, layoutViewport, sceneryNear } from "./world.js";

function layerFile(kind, season, night) {
  if (kind === "sky") return night ? "layers/sky_night.webp" : `layers/sky_${season}.webp`;
  if (kind === "hills") return `layers/hills_${season}.webp`;
  if (kind === "ground") return `layers/ground_${season}.webp`;
  if (season === "fall") return "layers/track_fall.webp";
  if (season === "winter") return "layers/track_winter.webp";
  return "layers/track_base.webp";
}

const LAY = manifest.layers;
const SKY = [177, 218, 227];

function stripRows(ctx, rec, scroll, y, height, x0, x1, sy0, sy1, mirror) {
  scroll = Math.round(scroll);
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

function paintSky(ctx, width, geom, scale, cam, season, night, time) {
  const sky = LAY.strips.sky;
  const kS = Math.min(geom.skyB / sky.h, 0.95 * scale + 0.15);
  const sh = sky.h * kS;
  const top = geom.skyB - sh;
  const topColor = night ? "rgb(10,16,48)" : "rgb(120,176,214)";
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(1, top));
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, night ? "rgb(28,42,96)" : `rgb(${SKY[0]},${SKY[1]},${SKY[2]})`);
  ctx.fillStyle = grad;
  ctx.fillRect(-2, -2, width + 4, geom.skyB + 8);
  const rec = loadImage(layerFile("sky", season, night));
  if (!strip(ctx, rec, cam * LAY.parallax.sky, top, sh + 1, 0, width, true) && !night) {
    ctx.fillStyle = `rgb(${SKY[0]},${SKY[1]},${SKY[2]})`;
    ctx.fillRect(0, 0, width, geom.skyB);
  }
  if (night) {
    for (let i = 0; i < 48; i++) {
      const sx = (hashStar(i) * width * 1.6 - cam * 0.02) % width;
      const sy = hashStar(i + 9) * geom.skyB * 0.72;
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 3 + i * 1.7));
      ctx.globalAlpha = tw;
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect((sx + width) % width, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  return { top, kS };
}

function hashStar(n) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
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
  const run = LAY.cloudRun;
  run.forEach((cloud, index) => {
    const spec = LAY.clouds[cloud.i];
    const rec = loadImage(`layers/${spec.n}.webp`);
    if (!imageReady(rec)) return;
    let k = kc * (cloud.k || 1);
    let wCloud = spec.w * k;
    const maxW = Math.max(160, width * 0.46);
    if (wCloud > maxW) {
      k *= maxW / wCloud;
      wCloud = maxW;
    }
    const hCloud = spec.h * k;
    const loop = width + wCloud * 2 + 160;
    const slot = (index + 0.45) / run.length;
    let travel = slot * loop - cam * 0.05 - time * (cloud.v || 4) * 0.12;
    travel = ((travel % loop) + loop) % loop;
    const x = travel - wCloud - 80;
    const skyH = LAY.strips.sky.h * Math.max(kS, 0.4);
    const yFrac = [0.02, 0.18, 0.34, 0.1, 0.26, 0.14][index % 6];
    const y = skyTop + yFrac * skyH;
    ctx.drawImage(rec.img, x, y, wCloud, hCloud);
  });
}

function paintMoon(ctx, width, rail, scale) {
  const x = width * 0.84;
  const y = Math.max(54, Math.min(rail * 0.2, 110));
  const r = 30 * scale;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.42, y - r * 0.12, r * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = "#fff4c7";
  ctx.fill("evenodd");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y, r: r + 10 };
}

function starPath(ctx, x, y, r1, r2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? r2 : r1;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
}

function paintOneHill(ctx, width, geom, cam, season) {
  const rec = loadImage(layerFile("hills", season, false));
  if (!strip(ctx, rec, cam * LAY.parallax.hills, geom.hY, geom.hH, 0, width, true)) {
    ctx.fillStyle = "#9ad46f";
    ctx.fillRect(0, geom.hY + 40, width, geom.hH);
  }
}

function paintHills(ctx, width, geom, cam, season, level) {
  const slices = level ? seasonSlices(level, cam, width) : [{ season, x0: 0, x1: width, alpha: 1 }];
  for (const slice of slices) {
    ctx.save();
    ctx.globalAlpha = slice.alpha;
    clipSlice(ctx, slice.x0, slice.x1);
    paintOneHill(ctx, width, geom, cam, slice.season);
    ctx.restore();
  }
}

function paintLandmarks(ctx, cam, width, gy, scale, season, night) {
  for (const mark of landmarksNear(cam, width, season, night)) {
    const art = manifest.mountains.art[mark.key];
    const rec = loadImage(`mountains/${mark.key}.webp`);
    if (!art || !imageReady(rec)) continue;
    const hh = mark.lift * scale;
    const ww = (hh * art.w) / art.h;
    const x0 = mark.worldX - cam * LAY.parallax.hills - ww / 2;
    if (x0 > width + 80 || x0 + ww < -80) continue;
    ctx.drawImage(rec.img, x0, gy - 26 * scale - hh, ww, hh);
  }
}

function paintProp(ctx, file, artW, artH, heightUnits, x, base, scale) {
  const rec = loadImage(file);
  const hh = heightUnits * scale;
  const ww = (hh * artW) / artH;
  if (!imageReady(rec)) return;
  ctx.drawImage(rec.img, x - ww / 2, base - hh, ww, hh);
}

function paintTreesAndHouses(ctx, cam, width, base, scale, season, night) {
  const { trees, houses } = sceneryNear(cam, width, season, night);
  for (const house of houses) {
    const sx = house.x - cam;
    if (sx < -520 || sx > width + 520) continue;
    const art = manifest.buildings.art[house.key];
    const height = manifest.buildings.height[house.key];
    if (!art) continue;
    paintProp(ctx, `buildings/${house.key}.webp`, art.w, art.h, height, sx, base, scale * 1.05);
  }
  for (const tree of trees) {
    const sx = tree.x - cam;
    if (sx < -420 || sx > width + 420) continue;
    const size = manifest.trees.art[tree.key];
    const kind = tree.key.split("_")[0];
    const height = manifest.trees.height[kind];
    if (!size) continue;
    paintProp(ctx, `trees/${tree.key}.webp`, size[0], size[1], height * tree.scale, sx, base, scale);
  }
}

function paintOneTrack(ctx, width, geom, cam, season) {
  const track = LAY.strips.track;
  const trackRec = loadImage(layerFile("track", season, false));
  if (!strip(ctx, trackRec, cam, geom.trY, track.h * geom.kt, 0, width, false)) {
    ctx.fillStyle = "#6d4b33";
    ctx.fillRect(0, geom.trY, width, track.h * geom.kt);
  }
}

function paintOneGround(ctx, width, height, geom, cam, season) {
  const ground = LAY.strips.ground;
  const groundRec = loadImage(layerFile("ground", season, false));
  const gH = ground.h * geom.kg;
  const drew = strip(ctx, groundRec, cam, geom.gTop, gH, 0, width, true);
  if (!drew) {
    ctx.fillStyle = "#74c44f";
    ctx.fillRect(0, geom.gTop, width, height - geom.gTop + 8);
    return;
  }
  const sy0 = ground.soil + 8;
  const band = Math.max(12, (ground.h - sy0) * geom.kg);
  let y = geom.gTop + gH - 2;
  for (let guard = 0; y < height + 2 && guard < 6; guard++) {
    stripRows(ctx, groundRec, cam + guard * 40, y, band, 0, width, sy0, ground.h, true);
    y += band - 1;
  }
}

function paintTrackPieces(ctx, width, geom, cam, season, spans) {
  const cuts = spans.map((span) => ({ a: Math.max(0, span.a), b: Math.min(width, span.b) })).sort((p, q) => p.a - q.a);
  let x = 0;
  const paint = (x0, x1) => {
    if (x1 - x0 < 1) return;
    ctx.save();
    clipSlice(ctx, x0, x1);
    paintOneTrack(ctx, width, geom, cam, season);
    ctx.restore();
  };
  for (const cut of cuts) {
    paint(x, cut.a);
    x = Math.max(x, cut.b);
  }
  paint(x, width);
}

function paintTrackAndGround(ctx, width, height, geom, cam, season, level, scale, time) {
  const slices = level ? seasonSlices(level, cam, width) : [{ season, x0: 0, x1: width, alpha: 1 }];
  const spans = bridgeSpans(level, cam, width);
  for (const slice of slices) {
    ctx.save();
    ctx.globalAlpha = slice.alpha;
    clipSlice(ctx, slice.x0, slice.x1);
    paintTrackPieces(ctx, width, geom, cam, slice.season, spans);
    ctx.restore();
  }
  paintRivers(ctx, spans, geom, scale, height, time, cam);
  for (const slice of slices) {
    ctx.save();
    ctx.globalAlpha = slice.alpha;
    ctx.beginPath();
    ctx.rect(slice.x0, -40, Math.max(1, slice.x1 - slice.x0), height + 80);
    riverClip(ctx, spans, geom, scale, height);
    ctx.clip("evenodd");
    paintOneGround(ctx, width, height, geom, cam, slice.season);
    ctx.restore();
  }
  paintTrestles(ctx, spans, geom, scale, height);
  if (level) paintCrossingDeck(ctx, level, cam, geom, scale, width);
}

/**
 * Paint the whole frame. Nothing is left from the previous frame.
 * Images that are still loading get a flat color instead of a stall.
 */
function paintStations(ctx, stations, cam, base, scale, width) {
  if (!stations) return;
  for (const station of stations) {
    const sx = station.x - cam;
    if (sx < -260 || sx > width + 260) continue;
    const art = manifest.buildings.art.station;
    const height = manifest.buildings.height.station;
    if (!art) continue;
    const hh = height * scale * 0.85;
    const ww = (hh * art.w) / art.h;
    const rec = loadImage("buildings/station.webp");
    if (imageReady(rec)) ctx.drawImage(rec.img, sx - ww / 2, base - hh, ww, hh);
  }
}

function paintSkyStars(ctx, stars, cam, gy, scale, time) {
  const hits = [];
  if (!stars) return hits;
  for (const star of stars) {
    if (star.got) continue;
    const x = star.x - cam;
    const y = gy - star.h * scale + Math.sin(time * 2.5 + star.id) * 6 * scale;
    if (x < -40 || x > 4000) continue;
    starPath(ctx, x, y, 26 * scale, 11 * scale);
    ctx.fillStyle = "#ffd740";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    hits.push({ x, y, r: Math.max(32, 34 * scale), star });
  }
  return hits;
}

function paintBirds(ctx, birds, cam, gy, scale, time) {
  const hits = [];
  if (!birds) return hits;
  const rec = loadImage("animals/bird.webp");
  for (const bird of birds) {
    if (bird.got) continue;
    const x = bird.x - cam;
    const y = gy - bird.h * scale + Math.sin(time * 1.6 + bird.id) * 8 * scale;
    if (x < -80 || x > 4000) continue;
    const hh = 54 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 7 + bird.id) * 0.18);
    if (imageReady(rec)) {
      const ww = hh * (rec.img.naturalWidth / Math.max(1, rec.img.naturalHeight));
      ctx.drawImage(rec.img, -ww / 2, -hh / 2, ww, hh);
    } else {
      ctx.fillStyle = "#3d7ec4";
      ctx.beginPath();
      ctx.ellipse(0, 0, 18 * scale, 10 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.restore();
    hits.push({ x, y, r: Math.max(32, 30 * scale), star: bird });
  }
  return hits;
}

function paintYardStage(ctx, view, game) {
  const { width, height, scale } = layoutViewport(view.width, view.height);
  const gy = Math.round(height * 0.32);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, "#8fd0f2");
  sky.addColorStop(1, "#e7f6c9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#7fbe58";
  ctx.fillRect(0, gy - 18 * scale, width, height);
  ctx.fillStyle = "#6d4b33";
  for (let x = 0; x < width; x += 22) ctx.fillRect(x, gy - 2, 12 * scale, 7 * scale);
  ctx.fillStyle = "#7d8696";
  ctx.fillRect(0, gy - 6 * scale, width, 5 * scale);
  ctx.fillStyle = "#e4e9f0";
  ctx.fillRect(0, gy - 6 * scale, width, 1.6 * scale);
  const drawSave = game.benchSave || game.save;
  const train = drawTrain(ctx, drawSave, width * 0.72, gy, Math.min(scale, 0.9), game.dist, 0, game.t);
  if (train.stack) drawSmoke(ctx, game.smoke);
  if (game.legendFx && game.legendFx.length) drawLegend(ctx, game.legendFx, scale);
  game.legend = train.legend;
  game.hits = train.hits;
  game.stack = train.stack;
  game.view = { width, height, scale, gy, rail: gy, fx: width * 0.72, cam: 0 };
}

export function paintFrame(ctx, view, game) {
  if (game.screen === "yard") {
    paintYardStage(ctx, view, game);
    return;
  }
  const riding = game.screen === "ride" && game.ride;
  const season = riding ? game.ride.season : "spring";
  const night = riding ? !!game.ride.night : false;
  const { width, height, scale, gy, rail } = layoutViewport(view.width, view.height);
  const geom = layGeom(gy, scale, height);
  geom.gy = gy;
  const level = riding ? game.ride : null;
  const fx = Math.round(width * (height > width ? 0.78 : 0.68));
  const cam = Math.round(riding ? game.ride.x - fx : game.cam);
  const drawSave = game.benchSave || game.save;
  const arrival = level && level.state === "done" ? arrivalStationBox(level, cam, trainTail(drawSave, fx, scale), scale) : null;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = night ? "#1a2848" : "#6ea344";
  ctx.fillRect(-4, -4, width + 8, height + 8);

  const sky = paintSky(ctx, width, geom, scale, cam, season, night, game.t);
  const sun = night ? paintMoon(ctx, width, rail, scale) : paintSun(ctx, width, rail, scale, game.t);
  if (!night) paintClouds(ctx, width, sky.top, sky.kS, scale, cam, game.t);
  paintLandmarks(ctx, cam, width, gy, scale, season, night);
  paintHills(ctx, width, geom, cam, season, level);
  const levelHits = level ? paintLevelBack(ctx, level, cam, geom, scale, width, height, game.t, null, arrival) : [];
  if (!level) paintTreesAndHouses(ctx, cam, width, gy - 18 * scale, scale, season, night);
  paintTrackAndGround(ctx, width, height, geom, cam, season, level, scale, game.t);

  if (arrival) paintArrivalStation(ctx, arrival, geom, scale);
  const dist = riding ? game.ride.dist : game.dist;
  const hop = game.hopUntil && game.t < game.hopUntil ? Math.sin(((game.hopUntil - game.t) / 0.45) * Math.PI) * 12 * scale : 0;
  const train = drawTrain(ctx, drawSave, fx, gy, scale, dist, hop, game.t);
  if (train.stack) drawSmoke(ctx, game.smoke);
  if (night) {
    ctx.fillStyle = "rgba(8,14,48,0.42)";
    ctx.fillRect(0, 0, width, height);
  }
  const frontHits = level ? paintLevelFront(ctx, level, cam, geom, scale, width, game.t, train.hits, arrival) : [];
  if (night && train.hits) {
    const engine = train.hits.find((hit) => hit.kind === "engine");
    if (engine) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const mid = (engine.y0 + engine.y1) / 2;
      const beam = ctx.createLinearGradient(engine.x1, mid, engine.x1 + 220 * scale, mid);
      beam.addColorStop(0, "rgba(255,244,190,0.7)");
      beam.addColorStop(1, "rgba(255,244,190,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(engine.x1, mid - 6 * scale);
      ctx.lineTo(engine.x1 + 220 * scale, mid - 48 * scale);
      ctx.lineTo(engine.x1 + 220 * scale, mid + 56 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  const starHits = paintSkyStars(ctx, riding ? game.ride.stars : null, cam, gy, scale, game.t).concat(
    paintBirds(ctx, riding ? game.ride.birds : null, cam, gy, scale, game.t)
  );
  if (game.legendFx && game.legendFx.length) drawLegend(ctx, game.legendFx, scale);
  if (game.fest && game.fest.length) drawBits(ctx, game.fest);
  game.legend = train.legend;
  game.hits = train.hits;
  game.worldHits = levelHits.concat(frontHits);
  game.starHits = starHits;
  game.sun = sun;
  game.stack = train.stack;
  game.view = { width, height, scale, gy, rail, fx, cam };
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
  "layers/sky_summer.webp",
  "layers/sky_fall.webp",
  "layers/sky_winter.webp",
  "layers/sky_night.webp",
  "layers/hills_summer.webp",
  "layers/hills_fall.webp",
  "layers/hills_winter.webp",
  "layers/ground_summer.webp",
  "layers/ground_fall.webp",
  "layers/ground_winter.webp",
  "layers/track_fall.webp",
  "layers/track_winter.webp",
  "trees/oak.webp",
  "trees/pine.webp",
  "trees/pine_snow.webp",
  "trees/maple.webp",
  "trees/apple_spring.webp",
  "buildings/cottage.webp",
  "buildings/station.webp",
  "buildings/barn.webp",
  "buildings/house.webp",
  "buildings/water.webp",
  "buildings/signal.webp",
  "mountains/grassy.webp",
  "mountains/rocky.webp",
  "mountains/volcano.webp",
  "mountains/snowy.webp",
  "mountains/mesa.webp",
  "engines/puffer.webp",
  "cars/box.webp",
  "cars/box_m.webp",
  "cars/caboose.webp",
  "wheels/wheel_blue.webp",
  "wheels/wheel_gold.webp",
  "wheels/wheel_silver.webp",
];
