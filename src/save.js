export const SAVE_KEY = "whistle-stop-academy-v1";
export const SAVE_VERSION = 2;

function clampInt(n, lo, hi, fallback) {
  const x = Number(n);
  if (!Number.isFinite(x)) return fallback;
  return Math.max(lo, Math.min(hi, Math.round(x)));
}

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    tickets: 25,
    stars: {},
    unlocked: 0,
    name: "",
    voice: true,
    sound: true,
    voiceName: "",
    engine: "puffer",
    engines: { puffer: { color: "red", shine: 0 } },
    cars: [{ type: "box", color: "blue", shine: 0, wheel: "" }],
    depot: [],
    caboose: null,
    horn: "auto",
    horns: ["auto", "classic"],
    smoke: "plain",
    smokes: ["plain"],
    stats: {},
    seen: 0,
  };
}

function enginePiece(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const color = typeof src.color === "string" && src.color ? src.color : "red";
  return { color, shine: clampInt(src.shine ?? src.lvl, 0, 3, 0) };
}

function carPiece(raw, typeFallback) {
  if (!raw || typeof raw !== "object") return null;
  const type = typeof raw.type === "string" && raw.type ? raw.type : typeFallback;
  if (!type) return null;
  return {
    type,
    color: typeof raw.color === "string" && raw.color ? raw.color : "red",
    shine: clampInt(raw.shine ?? raw.lvl, 0, 3, 0),
    wheel: typeof raw.wheel === "string" ? raw.wheel : "",
  };
}

function starsOf(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const key of Object.keys(raw)) out[String(key)] = clampInt(raw[key], 0, 3, 0);
  return out;
}

function statsOf(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const key of Object.keys(raw)) {
    const st = raw[key];
    if (!st || typeof st !== "object") continue;
    const attempts = clampInt(st.attempts ?? st.a, 0, 100000, 0);
    const firstTry = clampInt(st.firstTry ?? st.c, 0, 100000, 0);
    const weak = Array.isArray(st.weak) ? st.weak.filter((item) => typeof item === "string").slice(0, 8) : [];
    out[key] = {
      firstTry: Math.min(firstTry, Math.max(attempts, firstTry)),
      attempts: Math.max(attempts, firstTry),
      streak: clampInt(st.streak, 0, 4, 0),
      missStreak: clampInt(st.missStreak, 0, 2, 0),
      band: clampInt(st.band, 0, 2, 0),
      weak,
    };
  }
  return out;
}

function stringList(raw, fallback) {
  if (!Array.isArray(raw)) return fallback.slice();
  const list = raw.filter((item) => typeof item === "string" && item);
  return list.length ? list : fallback.slice();
}

/**
 * Accept a v1 whistle-stop-academy-v1 save (locos, lvl, voice flags) or a v2 save
 * and return the current shape. Safe to run more than once.
 */
export function migrate(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;

  const version = Number(raw.version ?? raw.v ?? 1);
  const engSource = version >= 2 && raw.engines ? raw.engines : raw.locos || raw.engines || {};
  const engines = {};
  for (const id of Object.keys(engSource)) engines[id] = enginePiece(engSource[id]);
  if (!engines.puffer) engines.puffer = { color: "red", shine: 0 };

  const cars = Array.isArray(raw.cars) ? raw.cars.map((car) => carPiece(car)).filter(Boolean) : base.cars.map((car) => ({ ...car }));
  const depot = Array.isArray(raw.depot) ? raw.depot.map((car) => carPiece(car)).filter(Boolean) : [];

  let caboose = null;
  if (raw.caboose && typeof raw.caboose === "object") {
    const piece = carPiece(raw.caboose, "caboose");
    caboose = {
      on: raw.caboose.on !== false,
      color: piece.color,
      shine: piece.shine,
      wheel: piece.wheel,
    };
  }

  const selected = raw.engine || raw.loco;
  return {
    version: SAVE_VERSION,
    tickets: clampInt(raw.tickets, 0, 9999, base.tickets),
    stars: starsOf(raw.stars),
    unlocked: clampInt(raw.unlocked, 0, 20, 0),
    name: String(raw.name || "").trim().slice(0, 16),
    voice: raw.voice !== false,
    sound: raw.sound !== false,
    voiceName: typeof raw.voiceName === "string" ? raw.voiceName : "",
    engine: typeof selected === "string" && selected ? selected : "puffer",
    engines,
    cars,
    depot,
    caboose,
    horn: typeof raw.horn === "string" && raw.horn ? raw.horn : "auto",
    horns: stringList(raw.horns, base.horns),
    smoke: typeof raw.smoke === "string" && raw.smoke ? raw.smoke : "plain",
    smokes: stringList(raw.smokes, base.smokes),
    stats: statsOf(raw.stats),
    seen: clampInt(raw.seen, 0, 100000, 0),
  };
}

export function loadSave(storage) {
  const store = storage || globalThis.localStorage;
  try {
    const raw = store.getItem(SAVE_KEY);
    const next = migrate(raw ? JSON.parse(raw) : null);
    store.setItem(SAVE_KEY, JSON.stringify(next));
    return next;
  } catch {
    const next = defaultSave();
    try {
      store.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      /* private mode or a full disk */
    }
    return next;
  }
}

export function writeSave(state, storage) {
  if (state && state.preview) return state;
  const store = storage || globalThis.localStorage;
  const next = migrate(state);
  store.setItem(SAVE_KEY, JSON.stringify(next));
  return next;
}
