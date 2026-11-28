export function createSmoke() {
  return [];
}

export function emitPuff(list, x, y, scale) {
  list.push({
    x,
    y,
    r: (7 + Math.random() * 4) * scale,
    a: 0.9,
    vy: (-32 - Math.random() * 14) * scale,
    vx: -8 - Math.random() * 6,
  });
}

export function stepSmoke(list, dt, scale) {
  for (const puff of list) {
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
    puff.r += 14 * scale * dt;
    puff.a -= 0.38 * dt;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].a <= 0) list.splice(i, 1);
}

export function drawSmoke(ctx, list) {
  for (const puff of list) {
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, Math.min(1, puff.a))})`;
    ctx.arc(puff.x, puff.y, Math.max(1, puff.r), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = `rgba(230,236,242,${Math.max(0, puff.a * 0.45)})`;
    ctx.arc(puff.x + puff.r * 0.35, puff.y + puff.r * 0.15, puff.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
}
