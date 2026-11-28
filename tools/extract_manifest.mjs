// One-time porter: read the published artifact index.html and write assets/manifest.json.
// The old file is a reference. This keeps measurements as data, not copied game code.
// Usage: node tools/extract_manifest.mjs /path/to/old-index.html
import fs from "fs";
import path from "path";

const srcPath = process.argv[2];
if (!srcPath) {
  console.error("Usage: node tools/extract_manifest.mjs old-index.html");
  process.exit(1);
}
const html = fs.readFileSync(srcPath, "utf8");
const at = html.indexOf("const INK=");
if (at < 0) throw new Error("Could not find game data in " + srcPath);
const script = html.slice(at);

function extractExpr(source, marker) {
  const i = source.indexOf(marker);
  if (i < 0) throw new Error("Missing " + marker);
  let j = i + marker.length;
  while (/\s/.test(source[j])) j++;
  const open = source[j];
  if (open !== "{" && open !== "[") {
    // number, string, or other literal up to semicolon
    const end = source.indexOf(";", j);
    return source.slice(j, end);
  }
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let str = null;
  let esc = false;
  for (let k = j; k < source.length; k++) {
    const ch = source[k];
    if (str) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === str) str = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      str = ch;
      continue;
    }
    if (ch === "/" && source[k + 1] === "/") {
      while (k < source.length && source[k] !== "\n") k++;
      continue;
    }
    if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") {
      depth--;
      if (depth === 0) return source.slice(j, k + 1);
    }
  }
  throw new Error("Unclosed " + marker);
}

function evalExpr(code) {
  return Function(`"use strict"; return (${code});`)();
}

function extractAt(source, index) {
  return extractExpr("const X=" + source.slice(index), "const X=");
}

function grab(marker) {
  return evalExpr(extractExpr(script, marker));
}

function dataOnly(v) {
  if (typeof v === "function") return undefined;
  if (Array.isArray(v)) return v.map(dataOnly);
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) {
      if (typeof v[k] === "function") continue;
      o[k] = dataOnly(v[k]);
    }
    return o;
  }
  return v;
}

const INK = evalExpr(extractExpr(script, "const INK="));
const COLORS = grab("const COLORS=");
const LOCOS = grab("const LOCOS=");
const LEGEND_ART = grab("const LEGEND_ART=");
const LEGENDS = grab("const LEGENDS=");
const MTN_ART = grab("const MTN_ART=");
const MTN_TUNNEL = grab("const MTN_TUNNEL=");
const MTN_STONE = grab("const MTN_STONE=");
const MTN_BG = grab("const MTN_BG=");
const LAY = grab("const LAY=");
const LAY_CLOUDS = grab("const LAY_CLOUDS=");
const CLOUD_RUN = grab("const CLOUD_RUN=");
const ENG_ART = grab("const ENG_ART=");
const ENG_H = grab("const ENG_H=");
const CARS = grab("const CARS=");
const CABOOSE = grab("const CABOOSE=");
const UPCOST = grab("const UPCOST=");
const WORLDS = grab("const WORLDS=");
const SEASON = grab("const SEASON=");
const ANIMALS = grab("const ANIMALS=");
const SKILLS = grab("const SKILLS=");
const HORNS = dataOnly(grab("const HORNS="));
const SMOKES = dataOnly(grab("const SMOKES="));
const TREE_ART = grab("const TREE_ART=");
const TREE_H = grab("const TREE_H=");
const TREE_SETS = grab("const TREE_SETS=");
const BLD_ART = grab("const BLD_ART=");
const BLD_H = grab("const BLD_H=");
const BLD_VARS = grab("const BLD_VARS=");
const CAR_ART = grab("const CAR_ART=");
const WHEELS = grab("const WHEELS=");
const WHEEL_OF = grab("const WHEEL_OF=");
const POOLS = grab("const POOLS=");
const LETTER_NAMES = grab("const LETTER_NAMES=");
const FIRST_EASY = grab("const FIRST_EASY=");
const FIRST_ALL = Function(
  "FIRST_EASY",
  `"use strict"; return (${extractExpr(script, "const FIRST_ALL=")});`
)(FIRST_EASY);
const RHYMES = grab("const RHYMES=");
const COUNTABLES = grab("const COUNTABLES=");
const CARGO = grab("const CARGO=");
const STATION_NAMES = grab("const STATION_NAMES=");
const ROYGBIV = grab("const ROYGBIV=");
const layerAt = script.indexOf("['sky_spring'");
if (layerAt < 0) throw new Error("Missing layer file list");
const layerFiles = evalExpr(extractAt(script, layerAt));

// Lengths the old game derived from the measured art, kept here so later phases match.
for (const id of Object.keys(LEGENDS)) {
  const A = LEGEND_ART[id];
  const bodyPx = (A.front - A.rear) * A.w;
  const len = Math.round((115 * bodyPx) / ((1 - A.top) * A.h));
  LOCOS[id] = Object.assign(
    {
      kind: "legend",
      art: id,
      len,
      size: 1.15,
      unlock: 0,
      color: "legend",
      hU: Math.round((A.h * len) / bodyPx),
      bodyU: 125,
      file: `trains/${id}.webp`,
    },
    LEGENDS[id]
  );
}
for (const id of Object.keys(ENG_ART)) {
  const D = LOCOS[id];
  const A = ENG_ART[id];
  D.sprite = id;
  D.size = 1;
  D.len = Math.round((ENG_H[id] * A.w) / A.h);
  D.hU = ENG_H[id];
  D.bodyU = ENG_H[id];
  D.file = `engines/${id}.webp`;
}

const carFiles = [];
for (const id of Object.keys(CAR_ART)) {
  CAR_ART[id].len = Math.round(CAR_ART[id].U - 12);
  CAR_ART[id].file = `cars/${id}.webp`;
  CAR_ART[id].mask = `cars/${id}_m.webp`;
  carFiles.push(CAR_ART[id].file, CAR_ART[id].mask);
}

const bldFiles = [];
for (const base of Object.keys(BLD_VARS)) {
  for (const v of BLD_VARS[base]) bldFiles.push(`buildings/${v}.webp`);
}
for (const id of Object.keys(BLD_ART)) {
  if (!bldFiles.includes(`buildings/${id}.webp`)) bldFiles.push(`buildings/${id}.webp`);
}

function webpSize(file) {
  const buf = fs.readFileSync(file);
  const tag = buf.toString("ascii", 12, 16);
  if (tag === "VP8X") {
    return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  }
  if (tag === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (tag === "VP8 ") {
    // Lossy keyframe: width/height are 14-bit little-endian at a small offset past the frame tag.
    const start = buf.indexOf(Buffer.from([0x9d, 0x01, 0x2a]));
    if (start > 0) {
      const w = buf.readUInt16LE(start + 3) & 0x3fff;
      const h = buf.readUInt16LE(start + 5) & 0x3fff;
      return { w, h };
    }
  }
  return null;
}

const assetRoot = path.resolve("assets");
const files = [];
function addFile(rel) {
  const abs = path.join(assetRoot, rel);
  if (!fs.existsSync(abs)) throw new Error("Missing asset " + rel);
  const dim = webpSize(abs);
  files.push({ path: rel, bytes: fs.statSync(abs).size, w: dim && dim.w, h: dim && dim.h });
}
for (const id of Object.keys(ENG_ART)) addFile(`engines/${id}.webp`);
for (const id of Object.keys(LEGEND_ART)) addFile(`trains/${id}.webp`);
for (const f of carFiles) addFile(f);
for (const w of WHEELS) addFile(`wheels/wheel_${w}.webp`);
for (const n of layerFiles) addFile(`layers/${n}.webp`);
for (const id of Object.keys(MTN_ART)) addFile(`mountains/${id}.webp`);
for (const id of Object.keys(TREE_ART)) addFile(`trees/${id}.webp`);
for (const f of bldFiles) addFile(f);
for (const n of ["logo", "plate", "coin", "ride", "yard", "ticket"]) addFile(`ui/${n}.webp`);

const lessons = [
  { id: "color", skill: "colors", say: "Which car is {color}?", choices: "four painted cars", note: "Praise names the color: Yes! That car is red!" },
  { id: "count", skill: "counting", say: "How many {things} can you count?", choices: "numerals", hint: "count along, one at a time" },
  { id: "shape", skill: "shapes", say: "Can you find the {shape}?", choices: "circle square triangle star, then heart rectangle, then oval diamond" },
  { id: "bigSmall", skill: "sizes", say: "Tap the biggest or smallest {animal}!", choices: "same picture at four sizes" },
  { id: "cargo", skill: "counting", say: "Load {n} {things} onto the train. Tap them!", choices: "tap pictures into the wagon until the count matches" },
  { id: "letter", skill: "letters", say: "Can you find the letter {letter}?", choices: "big capital letters", phonetic: true },
  { id: "season", skill: "seasons", say: "Which picture shows {season}?", choices: "spring summer fall winter pictures" },
  { id: "number", skill: "numbers", say: "Can you find the number {n}?", choices: "numerals, up to 10 then 20" },
  { id: "firstLetter", skill: "phonics", say: "{Word}. {Word}. What letter does {word} start with?", letterFirst: false, show: "picture, then the letter revealed in the word", note: "New rides say the letter first: T is for turkey." },
  { id: "moreLess", skill: "sizes", say: "Which side has more or fewer {things}?", choices: "two groups" },
  { id: "letterPic", skill: "phonics", say: "This is the letter {letter}. Which picture starts with {letter}?", letterFirst: true, choices: "pictures" },
  { id: "pattern", skill: "patterns", say: "Look at the pattern. What comes next?", choices: "colors or pictures, AB AAB ABB ABC AABB" },
  { id: "add", skill: "math", say: "{a} {things} plus {b} more. How many altogether?", choices: "numerals", hint: "count the pictures" },
  { id: "nextNumber", skill: "order", say: "{n}, {n+1}, {n+2}... What number comes next?", choices: "numerals" },
  { id: "lowerLetter", skill: "letters", say: "This is big {letter}. Find the little {letter}!", choices: "confusable lowercase sets", phonetic: true },
  { id: "subtract", skill: "math", say: "There are {a} birds. {b} fly away. How many are left?", choices: "numerals" },
  { id: "rhyme", skill: "rhymes", say: "{Word}. What rhymes with {word}?", choices: "pictures", note: "Pictures and sounds only. No word reading." },
];

const manifest = {
  title: "Whistle Stop Academy",
  source: {
    artifact: "https://claude.ai/artifact/LHSworYcjYdKzay6WvhcgH",
    frame: "https://9c298625-9786-4fbb-bf19-cd5fec0760c2.frame.claudeusercontent.com",
    version: "1794179179-7196",
    note: "Measurements ported from the published index.html. Art files copied as-is.",
  },
  ink: INK,
  brass: "#f6b93b",
  paper: "#fffaf0",
  fonts: { display: "Lilita One", read: "Andika", plate: "Bitter" },
  scale: { designH: 560, designW: 640, min: 0.5, max: 1.15, railLandscape: 0.64, railPortrait: 0.66, maxDpr: 2 },
  colors: COLORS,
  engines: LOCOS,
  engArt: ENG_ART,
  engH: ENG_H,
  legendArt: LEGEND_ART,
  cars: CARS,
  caboose: CABOOSE,
  carArt: CAR_ART,
  wheels: WHEELS,
  wheelOf: WHEEL_OF,
  wheelFile: Object.fromEntries(WHEELS.map((w) => [w, `wheels/wheel_${w}.webp`])),
  shine: {
    costs: UPCOST,
    carNames: ["a shiny polish", "gold wheels and sparkles", "party lights"],
    engineNames: ["a shiny polish", "gold sparkles", "party lights"],
    speedPerLamp: 0.14,
    lamps: 5,
  },
  mountains: { art: MTN_ART, tunnel: MTN_TUNNEL, stone: MTN_STONE, background: MTN_BG },
  trees: { art: TREE_ART, height: TREE_H, sets: TREE_SETS },
  buildings: {
    art: BLD_ART,
    height: BLD_H,
    variants: BLD_VARS,
    note: "Color variants reuse the base building's roof profile and window rects.",
  },
  layers: {
    strips: LAY,
    files: layerFiles,
    clouds: LAY_CLOUDS,
    cloudRun: CLOUD_RUN,
    crossfadePx: 320,
    parallax: { sky: 0.03, clouds: 0.06, hills: 0.4, landmarks: 0.25, groundFront: 1 },
    trackScale: 0.42,
    seasons: ["spring", "summer", "fall", "winter"],
    skyTop: {
      spring: [178, 218, 227],
      summer: [129, 196, 231],
      fall: [155, 201, 226],
      winter: [171, 202, 223],
      night: [12, 23, 65],
    },
  },
  seasonPalette: SEASON,
  worlds: WORLDS.map((w, i) => ({ ...w, index: i, rides: 4 })),
  animals: ANIMALS,
  stations: STATION_NAMES,
  skills: SKILLS,
  lessons: {
    types: lessons,
    pools: POOLS,
    excluded: ["readWord"],
    rules: {
      noWordReading: true,
      letterFirst: "Say the letter before the picture: T is for turkey.",
      wrongAnswer: "Give a hint, then a different question of the same skill. No buzzer and no game over.",
      firstTryPower: "Five lamps. Each lamp makes the train 14 percent faster.",
    },
    banks: { firstEasy: FIRST_EASY, firstAll: FIRST_ALL, rhymes: RHYMES, countables: COUNTABLES, cargo: CARGO },
  },
  horns: HORNS,
  smokes: SMOKES,
  rainbow: ROYGBIV,
  letterNames: LETTER_NAMES,
  ui: {
    logo: "ui/logo.webp",
    plate: "ui/plate.webp",
    coin: "ui/coin.webp",
    ride: "ui/ride.webp",
    yard: "ui/yard.webp",
    ticket: "ui/ticket.webp",
    plateAspect: [1012, 175],
    plateText: { left: 0.104, right: 0.096, top: 0.274, bottom: 0.246 },
  },
  save: {
    key: "whistle-stop-academy-v1",
    legacyVersion: 1,
    version: 2,
    legacyFields: {
      loco: "engine",
      locos: "engines",
      lvl: "shine",
      voice: "voice",
      sound: "sound",
      voiceName: "voiceName",
      stats: "stats.c first tries, stats.a attempts",
    },
  },
  files,
};

const out = path.resolve("assets/manifest.json");
fs.writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n");
console.log("wrote", out, "files", files.length, "bytes", fs.statSync(out).size);
