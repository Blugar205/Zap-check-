import { hash } from "./util.js";

function push(list, extra) {
  list.push({ g: 0, life: 1, size: 3, rot: Math.random() * 6, ...extra, max: extra.life || 1 });
}

export function emitLegend(list, spec, pts, dt, scale) {
  if (!pts || !spec) return;
  const n0 = (4 + 8 * dt) * dt * 8;
  const n = Math.max(1, Math.floor(n0));
  const stack = pts.stack || [0, 0];
  const a = pts.fx1 || stack;
  const b = pts.fx2 || a;
  const j = (k) => (Math.random() - 0.5) * k * scale;
  for (let i = 0; i < n; i++) {
    if (spec.fx === "gold") {
      push(list, { t: "orb", x: stack[0] + j(10), y: stack[1] + j(8), vx: -40, vy: -50, life: 1.1, size: 3 * scale, col: "#ffe27a" });
    } else if (spec.fx === "fire" || spec.fx === "blaze" || spec.fx === "lava") {
      push(list, { t: "ember", x: stack[0] + j(12), y: stack[1], vx: -50, vy: -60, life: 0.9, size: 3 * scale, col: i % 2 ? "#ff9a1f" : "#ffd34d" });
      if (spec.fx === "fire" && Math.random() < 0.2) push(list, { t: "fireball", x: stack[0], y: stack[1], vx: -90, vy: -40, g: 40, life: 1, size: 7 * scale, col: "#ff7a1a" });
    } else if (spec.fx === "frost") {
      push(list, { t: "flake", x: stack[0] + j(40), y: stack[1], vx: -30, vy: 10, life: 1.4, size: 3 * scale, col: "#fff" });
    } else if (spec.fx === "shadow") {
      push(list, { t: "wisp", x: stack[0], y: stack[1], vx: -24, vy: -20, life: 1.2, size: 8 * scale, col: "#b265ff" });
    } else if (spec.fx === "zap" || spec.fx === "blaze") {
      push(list, { t: "bolt", x: b[0], y: b[1], x2: b[0] - 40 * scale, y2: b[1] + 20 * scale, life: 0.12, col: "#bfeaff", seed: Math.random() * 9 });
    } else if (spec.fx === "sonic") {
      push(list, { t: "ring", x: a[0], y: a[1], vx: -20, life: 0.6, size: 8 * scale, col: "#8fd0ff" });
    } else if (spec.fx === "clock") {
      push(list, { t: "gear", x: a[0] + j(20), y: a[1], vx: -20, vy: -16, life: 1, size: 5 * scale, col: "#4ff5d8" });
    }
  }
}

export function stepLegend(list, dt) {
  for (const p of list) {
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    p.vy = (p.vy || 0) + (p.g || 0) * dt;
    p.life -= dt;
    if (p.t === "ring") p.size += 80 * dt;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) list.splice(i, 1);
}

export function drawLegend(ctx, list, scale) {
  for (const p of list) {
    const a = Math.max(0, Math.min(1, p.life / (p.max || 1)));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = a;
    if (p.t === "flake") {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = k * Math.PI / 3 + p.rot;
        ctx.moveTo(p.x - Math.cos(ang) * p.size, p.y - Math.sin(ang) * p.size);
        ctx.lineTo(p.x + Math.cos(ang) * p.size, p.y + Math.sin(ang) * p.size);
      }
      ctx.stroke();
    } else if (p.t === "bolt") {
      ctx.strokeStyle = p.col;
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      const mx = (p.x + p.x2) / 2 + (hash(p.seed) - 0.5) * 16;
      const my = (p.y + p.y2) / 2;
      ctx.lineTo(mx, my);
      ctx.lineTo(p.x2, p.y2);
      ctx.stroke();
    } else if (p.t === "ring") {
      ctx.strokeStyle = p.col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * 0.4, p.size, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.t === "gear") {
      ctx.strokeStyle = p.col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.t === "wisp") {
      ctx.fillStyle = p.col;
      ctx.globalAlpha = a * 0.45;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.t === "fireball" ? 1.6 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
