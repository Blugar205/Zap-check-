import manifest from "../assets/manifest.json" with { type: "json" };
import { clamp, hash } from "./util.js";

const LAY = manifest.layers;

export function layoutViewport(width, height) {
  const portrait = height > width;
  const scale = clamp(
    Math.min(height / manifest.scale.designH, width / manifest.scale.designW),
    manifest.scale.min,
    manifest.scale.max
  );
  const rail = Math.round(height * (portrait ? manifest.scale.railPortrait : manifest.scale.railLandscape));
  const gy = rail + 4 * scale;
  return { width, height, portrait, scale, rail, gy };
}

/** Track, sky, and ground placement. The near rail sits on the rail line. */
export function layGeom(gy, scale, height) {
  const track = LAY.strips.track;
  const ground = LAY.strips.ground;
  const kt = LAY.trackScale * scale;
  const trY = gy - 4 * scale - track.near * kt;
  const trB = trY + track.h * kt;
  const stub = trY + track.stub * kt;
  const gTop = stub - 4 * scale;
  const kg = clamp(((height - gTop) / ground.h) * 0.62, 0.5 * scale, 0.8 * scale);
  return {
    kt,
    trY,
    trB,
    trStub: stub,
    kg,
    gTop,
    grassY: gTop + ground.solid * kg,
    skyB: gy - 62 * scale,
    hY: gy - 164 * scale,
    hH: 168 * scale,
  };
}

const HOUSE_KEYS = ["cottage", "house", "barn"];

export function treeKey(x, season, night) {
  const set = manifest.trees.sets[night ? "spring" : season] || manifest.trees.sets.spring;
  const pines = night ? manifest.trees.sets.winter.pine : set.pine;
  const rounds = set.round;
  if (!rounds || hash(x + 4) < 0.34) return pines[Math.floor(hash(x + 2) * pines.length)];
  return rounds[Math.floor(hash(x + 2) * rounds.length)];
}

export function sceneryNear(cam, viewWidth, season = "spring", night = false) {
  const trees = [];
  const houses = [];
  const spacing = 280;
  const start = Math.floor((cam - 400) / spacing) * spacing;
  for (let x = start; x < cam + viewWidth + 400; x += spacing) {
    const roll = hash(x * 0.17);
    trees.push({
      x,
      key: treeKey(x, season, night),
      scale: 0.82 + roll * 0.4,
    });
  }
  const houseSpacing = 860;
  const houseStart = Math.floor((cam - 500) / houseSpacing) * houseSpacing;
  for (let x = houseStart; x < cam + viewWidth + 500; x += houseSpacing) {
    houses.push({
      x: x + 360,
      key: HOUSE_KEYS[Math.floor(hash(x + 11) * HOUSE_KEYS.length)],
    });
  }
  return { trees, houses };
}

export function landmarksNear(cam, viewWidth, season = "spring", night = false) {
  const out = [];
  const spacing = 1150;
  const parallax = LAY.parallax.landmarks;
  const off = cam * parallax;
  for (let k = Math.floor((off - 700) / spacing); k <= Math.floor((off + viewWidth + 700) / spacing); k++) {
    if (hash(k * 3.1 + 1) < 0.35) continue;
    const keys = night ? manifest.mountains.background.night : manifest.mountains.background[season] || manifest.mountains.background.spring;
    out.push({
      screenX: k * spacing + hash(k + 0.5) * 400 - off,
      key: keys[Math.floor(hash(k + 7) * keys.length)],
      lift: 150 + hash(k + 3) * 70,
    });
  }
  return out;
}

export function rideInfo(index) {
  const worldIndex = Math.max(0, Math.min(4, Math.floor(index / 4)));
  const world = manifest.worlds[worldIndex];
  const ride = (index % 4) + 1;
  return {
    index,
    worldIndex,
    world: world.name,
    season: world.season,
    night: !!world.night,
    ride,
    spoken: `${world.name}, ride ${ride}`,
  };
}

/** Seeded ride plan. Phase 2 and 3 fill the pieces this list names. */
export function planRide(index) {
  const info = rideInfo(index);
  const seasonGate = info.ride === 4 || info.night;
  return { ...info, stations: info.index < 2 ? 2 : 3, seasonGate, pieces: ["meadow", "woods", "tunnel", "bridge", "crossing", "farm"] };
}
