const cache = new Map();

export function assetUrl(rel) {
  const base = (typeof window !== "undefined" && window.WSA_ASSET_BASE) || "assets/";
  return base + rel;
}

export function loadImage(rel) {
  const hit = cache.get(rel);
  if (hit) return hit;
  const img = new Image();
  const rec = { rel, img, ready: false, failed: false };
  img.decoding = "async";
  img.onload = () => {
    rec.ready = true;
  };
  img.onerror = () => {
    rec.failed = true;
  };
  img.src = assetUrl(rel);
  cache.set(rel, rec);
  return rec;
}

export function imageReady(rec) {
  return !!(rec && rec.img && rec.img.complete && rec.img.naturalWidth > 0);
}

export function whenSettled(rec) {
  if (rec.img.complete) return Promise.resolve(rec);
  return new Promise((resolve) => {
    rec.img.addEventListener("load", () => resolve(rec), { once: true });
    rec.img.addEventListener("error", () => resolve(rec), { once: true });
  });
}

/**
 * Clamp the source rectangle inside the image. A source rect past the edge
 * makes some browsers drop the whole draw.
 */
export function blit(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!(iw > 0 && ih > 0) || sw <= 0 || sh <= 0 || dw === 0 || dh === 0) return;
  let nx = sx;
  let ny = sy;
  let nw = sw;
  let nh = sh;
  let ddx = dx;
  let ddy = dy;
  let ddw = dw;
  let ddh = dh;
  if (nx < 0) {
    const cut = -nx / nw;
    ddx += ddw * cut;
    ddw *= 1 - cut;
    nw += nx;
    nx = 0;
  }
  if (ny < 0) {
    const cut = -ny / nh;
    ddy += ddh * cut;
    ddh *= 1 - cut;
    nh += ny;
    ny = 0;
  }
  if (nx + nw > iw) {
    const cut = (nx + nw - iw) / nw;
    ddw *= 1 - cut;
    nw = iw - nx;
  }
  if (ny + nh > ih) {
    const cut = (ny + nh - ih) / nh;
    ddh *= 1 - cut;
    nh = ih - ny;
  }
  if (nw <= 0.5 || nh <= 0.5 || ddw === 0 || ddh === 0) return;
  ctx.drawImage(img, nx, ny, nw, nh, ddx, ddy, ddw, ddh);
}

export function preload(list) {
  const recs = list.map(loadImage);
  return Promise.all(recs.map(whenSettled)).then((done) => {
    const failed = done.filter((rec) => !imageReady(rec)).map((rec) => rec.rel);
    return { failed };
  });
}
