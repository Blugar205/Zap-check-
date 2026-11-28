import manifest from "../assets/manifest.json" with { type: "json" };
import { clamp, hash, mulberry32 } from "./util.js";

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
  const spacing = 1600;
  const off = cam * LAY.parallax.hills;
  const keys = night ? manifest.mountains.background.night : manifest.mountains.background[season] || manifest.mountains.background.spring;
  const first = Math.floor((off - 900) / spacing);
  const last = Math.floor((off + viewWidth + 900) / spacing);
  for (let k = first; k <= last; k++) {
    if (hash(k * 3.1 + 1) < 0.2) continue;
    out.push({
      worldX: k * spacing + Math.floor(hash(k + 0.5) * 180),
      key: keys[Math.floor(hash(k + 7) * keys.length) % keys.length],
      lift: 170 + hash(k + 3) * 40,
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

const SEQ = ["spring", "summer", "fall", "winter"];

export function questionStops(index) {
  return index % 4 < 2 ? 2 : 3;
}

function seasonOf(seasons, x) {
  let season = seasons[0].season;
  for (const gate of seasons) if (x >= gate.x) season = gate.season;
  return season;
}

/**
 * One seeded countryside for this ride. Ride 4 of a world, and every night ride,
 * passes a season gate between stations.
 */
export function buildWorld(index) {
  const info = rideInfo(index);
  const rand = mulberry32(index * 7919 + 101);
  const gateRun = info.ride === 4 || info.night;
  const stops = questionStops(index);
  let sIdx = Math.max(0, SEQ.indexOf(info.season));
  const seasons = [{ x: -1e9, season: info.season }];
  const tunnels = [];
  const bridges = [];
  const crossings = [];
  const woods = [];
  const houses = [];
  const gates = [];
  const animals = [];
  const trees = [];
  const stations = [];
  const stars = [];
  let x = 280;

  const variant = (base) => {
    const list = manifest.buildings.variants[base];
    if (!list) return base;
    return list[Math.floor(rand() * list.length) % list.length];
  };
  const now = () => seasons[seasons.length - 1].season;
  const herd = (a, b) => {
    const set = manifest.animals[info.night ? "night" : now()] || manifest.animals.spring;
    const span = Math.max(80, b - a - 40);
    for (let i = 0; i < 2; i++) {
      const animal = set[Math.floor(rand() * set.length)];
      const xAt = a + 36 + (span * (i + 0.5)) / 2;
      animals.push({
        x: xAt,
        emoji: animal[0],
        name: animal[1],
        letter: animal[1].charAt(0).toUpperCase(),
      });
    }
  };

  const stretch = {
    woods() {
      woods.push({ a: x, b: x + 150 });
      herd(x, x + 150);
      x += 180;
    },
    tunnel() {
      const a = x + 40;
      const b = x + 520;
      tunnels.push({ a, b, season: now() });
      houses.push({ x: b + 70, kind: "signal", key: "signal" });
      x += 620;
    },
    bridge() {
      bridges.push({ a: x + 20, b: x + 300 });
      x += 560;
    },
    crossing() {
      const cars = [["🚗", "red car"], ["🚙", "blue car"], ["🚕", "yellow taxi"], ["🚜", "tractor"]];
      const car = cars[Math.floor(rand() * cars.length)];
      let place = x + 80;
      const tooClose = (p) =>
        tunnels.some((t) => p > t.a - 260 && p < t.b + 260) ||
        bridges.some((b) => p > b.a - 260 && p < b.b + 260) ||
        stations.some((s) => Math.abs(p - s.x) < 240);
      while (tooClose(place)) place += 40;
      crossings.push({ x: place, emoji: car[0], name: car[1] });
      x = place + 300;
    },
    farm() {
      houses.push({ x: x + 50, kind: "barn", key: variant("barn") });
      houses.push({ x: x + 150, kind: "house", key: variant("house") });
      herd(x, x + 200);
      x += 220;
    },
  };

  for (let i = 0; i < stops; i++) {
    if (i === 0) {
      stretch.woods();
      stretch.tunnel();
      stretch.bridge();
      stretch.crossing();
      stretch.farm();
    } else {
      stretch[["woods", "farm", "crossing"][i % 3]]();
    }
    if (gateRun) {
      sIdx = (sIdx + 1) % 4;
      gates.push({ x, season: SEQ[sIdx] });
      seasons.push({ x, season: SEQ[sIdx] });
      x += 340;
    }
    const cargo = ["coal", "people", "mail", "milk"][(index + i) % 4];
    const cargoName = { coal: "Coal!", people: "Passengers!", mail: "Mail!", milk: "Milk!" }[cargo];
    stations.push({ x, name: cargoName, done: false, end: false, pickup: cargo, type: null });
    houses.push({ x: x - 40, kind: "station", key: variant("station") });
    x += 420;
    stations.push({
      x,
      name: manifest.stations[(index * 3 + i) % manifest.stations.length],
      done: false,
      end: false,
      type: null,
    });
    houses.push({ x: x - 70, kind: "station", key: variant("station") });
    houses.push({ x: x + 200, kind: "water", key: "water" });
    x += 280;
  }
  stations.push({ x: x + 160, name: "End of the Line", done: false, end: true, type: null });
  const endX = stations[stations.length - 1].x;
  for (let p = 160; p < endX; p += 220) {
    const blocked = tunnels.some((t) => p > t.a - 40 && p < t.b + 40) || bridges.some((b) => p > b.a && p < b.b);
    if (blocked) continue;
    const season = seasonOf(seasons, p);
    trees.push({ x: p, key: treeKey(p, season, false), scale: 0.8 + rand() * 0.35, shake: 0 });
  }
  const birds = [];
  for (let s = 240; s < endX; s += 380) {
    stars.push({ x: s + Math.floor(rand() * 30), h: 86 + Math.floor(rand() * 28), got: false, id: s });
  }
  for (let b = 460; b < endX; b += 640) {
    birds.push({ x: b + Math.floor(rand() * 50), h: 150 + Math.floor(rand() * 36), got: false, id: b + 3 });
  }
  return {
    ...info,
    gateRun,
    seasons,
    tunnels,
    bridges,
    crossings,
    woods,
    houses,
    gates,
    animals,
    trees,
    stations,
    stars,
    birds,
    length: endX + 360,
  };
}

export function featureFocus(level, feature) {
  if (feature === "tunnel" && level.tunnels[0]) return level.tunnels[0].b - 36;
  if (feature === "bridge" && level.bridges[0]) return (level.bridges[0].a + level.bridges[0].b) / 2;
  if (feature === "crossing" && level.crossings[0]) return level.crossings[0].x + 260;
  if (feature === "gate" && level.gates[0]) return level.gates[0].x;
  return level.stations[0] ? level.stations[0].x : 400;
}
