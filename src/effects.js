import { drawSceneEmoji } from "./util.js";

const ROYGBIV = ["#ff3b30", "#ff9500", "#ffd60a", "#34c759", "#1e88e5", "#5856d6", "#af52de"];
let rainbowIdx = 0;
const NOVELTY = {
  hearts: "❤️",
  pickle: "🥒",
  butter: "🧈",
  stars: "⭐",
  llama: "🦙",
  unicorn: "🦄",
  dino: "🦕",
  snow: "❄️",
};

export function createSmoke() {
  return [];
}

export function burst(list, x, y, count, kind) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random();
    const speed = 40 + Math.random() * 90;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      g: kind === "star" ? 80 : 140,
      life: 1.1 + Math.random() * 0.4,
      max: 1.4,
      size: kind === "star" ? 7 : 5,
      rot: Math.random() * 6,
      kind,
      col: ["#ffd740", "#ff8a65", "#81c784", "#64b5f6", "#f06292", "#fff"][i % 6],
    });
  }
}

export function stepBits(list, dt) {
  for (const bit of list) {
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.vy += (bit.g || 0) * dt;
    bit.life -= dt;
    bit.rot += dt * 3;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) list.splice(i, 1);
}

export function drawBits(ctx, list) {
  for (const bit of list) {
    const a = Math.max(0, bit.life / (bit.max || 1));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(bit.x, bit.y);
    ctx.rotate(bit.rot);
    ctx.fillStyle = bit.col;
    ctx.strokeStyle = "#1b2747";
    ctx.lineWidth = 1;
    if (bit.kind === "star") {
      ctx.beginPath();
      ctx.moveTo(0, -bit.size);
      ctx.lineTo(bit.size * 0.35, 0);
      ctx.lineTo(0, bit.size);
      ctx.lineTo(-bit.size * 0.35, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-bit.size, -bit.size * 0.4, bit.size * 2, bit.size * 0.8);
      ctx.strokeRect(-bit.size, -bit.size * 0.4, bit.size * 2, bit.size * 0.8);
    }
    ctx.restore();
  }
}

export function emitPuff(list, x, y, scale, style = "plain") {
  const puff = {
    x,
    y,
    r: (7 + Math.random() * 4) * scale,
    a: 0.92,
    vy: (-32 - Math.random() * 14) * scale,
    vx: -8 - Math.random() * 6,
    style,
    col: ROYGBIV[rainbowIdx++ % ROYGBIV.length],
    emoji: NOVELTY[style] || "",
    rot: Math.random() * 6,
  };
  if (style === "water" || style === "confetti") {
    puff.vy = (-80 - Math.random() * 40) * scale;
    puff.vx = (Math.random() - 0.5) * 70;
    puff.g = 160 * scale;
    puff.r = (style === "water" ? 4 : 5) * scale;
  }
  list.push(puff);
}

export function stepSmoke(list, dt, scale) {
  for (const puff of list) {
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
    puff.vy += (puff.g || 0) * dt;
    puff.r += (puff.style === "plain" || puff.style === "rainbow" ? 14 : 6) * scale * dt;
    puff.a -= (puff.g ? 0.55 : 0.34) * dt;
    puff.rot += dt * 2;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].a <= 0) list.splice(i, 1);
}

function cloud(ctx, puff) {
  const { x, y, r } = puff;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x - r * 0.6, y + r * 0.2, r * 0.7, 0, Math.PI * 2);
  ctx.arc(x + r * 0.55, y + r * 0.25, r * 0.65, 0, Math.PI * 2);
}

export function drawSmoke(ctx, list) {
  for (const puff of list) {
    const a = Math.max(0, Math.min(1, puff.a));
    ctx.save();
    ctx.globalAlpha = a;
    if (puff.style === "rainbow") {
      cloud(ctx, puff);
      ctx.fillStyle = puff.col;
      ctx.fill();
      ctx.strokeStyle = "rgba(27,39,71,0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (puff.style === "fire") {
      cloud(ctx, puff);
      ctx.fillStyle = puff.a > 0.5 ? "#ffd34d" : "#ff6a1a";
      ctx.fill();
    } else if (puff.style === "bubbles") {
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(180,220,255,0.85)";
      ctx.fill();
      ctx.strokeStyle = "#1b2747";
      ctx.stroke();
    } else if (puff.style === "confetti") {
      ctx.translate(puff.x, puff.y);
      ctx.rotate(puff.rot);
      ctx.fillStyle = puff.col;
      ctx.fillRect(-puff.r, -puff.r * 0.4, puff.r * 2, puff.r);
    } else if (puff.style === "water") {
      ctx.fillStyle = "#4fb3ea";
      ctx.beginPath();
      ctx.ellipse(puff.x, puff.y, puff.r, puff.r * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1b2747";
      ctx.stroke();
    } else if (puff.emoji) {
      drawSceneEmoji(ctx, puff.emoji, puff.x, puff.y, puff.r * 2.2);
    } else {
      cloud(ctx, puff);
      ctx.fillStyle = `rgba(246,248,251,${a})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(27,39,71,0.2)";
      ctx.stroke();
    }
    ctx.restore();
  }
}
