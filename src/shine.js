import { hash } from "./util.js";

const BULBS = ["#ff5a5a", "#ffd24a", "#7dff7a", "#6ecbff", "#d08bff"];
let gleamCanvas = null;

function roofAt(roof, f) {
  if (!roof || !roof.length) return null;
  const i = Math.max(0, Math.min(roof.length - 1, Math.round(f * roof.length - 0.5)));
  return roof[i] < 0.95 ? roof[i] : null;
}

function paintGleam(ctx, img, dx, dy, dw, dh, time, key) {
  const phase = (time * 0.45 + hash(key.length * 3)) % 1.8;
  if (phase >= 1 || dw < 2 || dh < 2) return;
  const W = Math.ceil(dw);
  const H = Math.ceil(dh);
  gleamCanvas = gleamCanvas || document.createElement("canvas");
  if (gleamCanvas.width < W) gleamCanvas.width = W;
  if (gleamCanvas.height < H) gleamCanvas.height = H;
  const g = gleamCanvas.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, gleamCanvas.width, gleamCanvas.height);
  g.drawImage(img, 0, 0, W, H);
  g.globalCompositeOperation = "source-in";
  const bx = -0.3 * W + phase * 1.6 * W;
  const grad = g.createLinearGradient(bx, 0, bx + 0.25 * W, H);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  ctx.drawImage(gleamCanvas, 0, 0, W, H, dx, dy, dw, dh);
}

function paintSparkles(ctx, dx, dy, dw, dh, roof, time, scale, key) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    const f = 0.1 + 0.8 * hash(i * 4.1 + key.length);
    const ry = roofAt(roof, f);
    const y = ry == null ? dy + dh * 0.45 : dy + ry * dh + dh * 0.15;
    const tw = Math.max(0, Math.sin(time * 3 + i * 1.7));
    if (tw < 0.08) continue;
    const r = (2.5 + 3 * tw) * Math.max(0.6, scale);
    const x = dx + f * dw;
    ctx.fillStyle = `rgba(255,215,90,${0.85 * tw})`;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.35, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.35, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function paintParty(ctx, dx, dy, dw, dh, roof, time, scale) {
  const n = Math.max(5, Math.round(dw / (16 * Math.max(0.7, scale))));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = 0.06 + (0.88 * i) / n;
    const ry = roofAt(roof, f);
    if (ry == null) continue;
    pts.push([dx + f * dw, dy + ry * dh - 4 * scale]);
  }
  if (pts.length < 2) return;
  ctx.strokeStyle = "#1b2747";
  ctx.lineWidth = Math.max(1, 1.2 * scale);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();
  pts.forEach((p, k) => {
    ctx.beginPath();
    ctx.arc(p[0], p[1] + 3 * scale, 3.2 * scale, 0, Math.PI * 2);
    ctx.fillStyle = BULBS[(k + Math.floor(time * 3)) % BULBS.length];
    ctx.fill();
    ctx.strokeStyle = "#1b2747";
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

/** Shine 1 gleam, shine 2 sparkles, shine 3 party lights. Lights skip roof gaps. */
export function paintShine(ctx, img, dx, dy, dw, dh, roof, shine, time, scale, key = "car") {
  if (!shine) return;
  if (shine >= 1) paintGleam(ctx, img, dx, dy, dw, dh, time, key);
  if (shine >= 2) paintSparkles(ctx, dx, dy, dw, dh, roof, time, scale, key);
  if (shine >= 3) paintParty(ctx, dx, dy, dw, dh, roof, time, scale);
}
