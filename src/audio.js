import manifest from "../assets/manifest.json" with { type: "json" };

let ctx = null;
let master = null;

function context() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, { type = "sine", vol = 0.2, at = 0, to = 0 } = {}) {
  const audio = context();
  if (!audio || !master) return;
  const t = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function chord(freqs, dur, { type = "triangle", vol = 0.08, at = 0 } = {}) {
  const audio = context();
  if (!audio || !master) return;
  const t = audio.currentTime + at;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.04);
  gain.gain.linearRampToValueAtTime(0.001, t + dur);
  gain.connect(master);
  for (const freq of freqs) {
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

export const sfx = {
  /** Brass whistle on the painted logo. Classic two-blast train whistle. */
  whistle(save) {
    if (save && save.sound === false) return;
    chord([587, 740, 880], 0.42, { vol: 0.09 });
    chord([587, 740, 880], 0.85, { vol: 0.09, at: 0.5 });
  },
  sparkle(save) {
    if (save && save.sound === false) return;
    tone(1318, 0.08, { type: "sine", vol: 0.08 });
    tone(1568, 0.1, { type: "sine", vol: 0.07, at: 0.06 });
    tone(2093, 0.16, { type: "sine", vol: 0.06, at: 0.12 });
  },
  siren(save) {
    if (save && save.sound === false) return;
    tone(720, 0.26, { type: "sawtooth", vol: 0.045, to: 1080 });
    tone(1080, 0.26, { type: "sawtooth", vol: 0.045, to: 720, at: 0.26 });
    tone(720, 0.26, { type: "sawtooth", vol: 0.04, to: 1080, at: 0.52 });
  },
  pop(save) {
    if (save && save.sound === false) return;
    tone(660, 0.09, { vol: 0.16, to: 990 });
  },
  yes(save) {
    if (save && save.sound === false) return;
    tone(523, 0.2, { type: "triangle", vol: 0.16 });
    tone(659, 0.2, { type: "triangle", vol: 0.16, at: 0.08 });
    tone(784, 0.24, { type: "triangle", vol: 0.15, at: 0.16 });
  },
  collect(save) {
    if (save && save.sound === false) return;
    tone(988, 0.1, { type: "triangle", vol: 0.14 });
    tone(1480, 0.16, { type: "triangle", vol: 0.12, at: 0.07 });
  },
  toot(save) {
    if (save && save.sound === false) return;
    tone(880, 0.12, { type: "triangle", vol: 0.18 });
  },
  click(save) {
    if (save && save.sound === false) return;
    tone(520, 0.05, { type: "sine", vol: 0.06, to: 740 });
  },
  chime(save) {
    if (save && save.sound === false) return;
    tone(659, 0.12, { type: "sine", vol: 0.07 });
    tone(880, 0.16, { type: "sine", vol: 0.06, at: 0.08 });
  },
  chug(save) {
    if (save && save.sound === false) return;
    noise(0.06, { vol: 0.035, freq: 520 });
  },
  brake(save) {
    if (save && save.sound === false) return;
    noise(0.35, { vol: 0.04, freq: 900 });
    tone(220, 0.28, { type: "sine", vol: 0.04, to: 90 });
  },
  bell(save) {
    if (save && save.sound === false) return;
    tone(1560, 0.28, { type: "sine", vol: 0.08 });
    tone(1560, 0.22, { type: "sine", vol: 0.06, at: 0.22 });
  },
  jingle(save) {
    if (save && save.sound === false) return;
    [784, 988, 1175, 1568].forEach((freq, i) => tone(freq, 0.16, { type: "triangle", vol: 0.07, at: i * 0.07 }));
  },
};

function noise(dur, { vol = 0.05, freq = 800, at = 0 } = {}) {
  const audio = context();
  if (!audio || !master) return;
  const length = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = freq;
  const gain = audio.createGain();
  const t = audio.currentTime + at;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

function sweep(f0, f1, dur, opts = {}) {
  tone(f0, dur, { ...opts, to: f1 });
}

const HORN_PLAY = {
  classic() {
    chord([587, 740, 880], 0.45, { type: "triangle", vol: 0.09 });
    chord([587, 740, 880], 1, { type: "triangle", vol: 0.09, at: 0.55 });
  },
  deep() {
    chord([196, 247, 294], 1.4, { type: "triangle", vol: 0.12 });
    noise(1.2, { vol: 0.04, freq: 500 });
  },
  tootoot() {
    tone(1175, 0.16, { type: "triangle", vol: 0.2 });
    tone(1175, 0.22, { type: "triangle", vol: 0.2, at: 0.24 });
  },
  airhorn() {
    chord([277, 330, 415], 0.5, { type: "sawtooth", vol: 0.07 });
    chord([277, 330, 415], 0.9, { type: "sawtooth", vol: 0.07, at: 0.55 });
  },
  bell() {
    [0, 0.32, 0.64].forEach((at) => tone(1760, 0.4, { type: "sine", vol: 0.16, at }));
  },
  duck() {
    [0, 0.26, 0.52].forEach((at) => sweep(520, 260, 0.18, { type: "sawtooth", vol: 0.08, at }));
  },
  elephant() {
    sweep(220, 660, 0.5, { type: "sawtooth", vol: 0.08 });
    chord([660, 880], 0.7, { type: "sawtooth", vol: 0.05, at: 0.45 });
  },
  siren() {
    for (let i = 0; i < 3; i++) {
      sweep(600, 1000, 0.32, { type: "square", vol: 0.05, at: i * 0.64 });
      sweep(1000, 600, 0.32, { type: "square", vol: 0.05, at: i * 0.64 + 0.32 });
    }
  },
  cow() {
    sweep(180, 140, 1.1, { type: "sawtooth", vol: 0.1 });
  },
  spaceship() {
    sweep(1800, 200, 0.35, { type: "square", vol: 0.06 });
    sweep(300, 1600, 0.7, { type: "sine", vol: 0.08, at: 0.4 });
  },
  fanfare() {
    [[523, 0, 0.16], [659, 0.18, 0.16], [784, 0.36, 0.5]].forEach(([f, at, d]) => tone(f, d, { type: "sawtooth", vol: 0.07, at }));
  },
  dino() {
    sweep(90, 160, 0.8, { type: "sawtooth", vol: 0.12 });
    noise(1, { vol: 0.08, freq: 280 });
  },
  party() {
    sweep(400, 900, 0.7, { type: "sawtooth", vol: 0.07 });
    for (let i = 0; i < 6; i++) tone(900 + i * 80, 0.16, { type: "triangle", vol: 0.05, at: 0.7 + i * 0.06 });
  },
  thunder() {
    chord([110, 139, 165], 1.6, { type: "sawtooth", vol: 0.1 });
    noise(1.4, { vol: 0.08, freq: 220 });
  },
};

/** Play one of the 14 horns, or the engine's own voice when the pick is auto. */
export function playHorn(save) {
  if (save && save.sound === false) return;
  const equipped = save && save.horn;
  if (equipped && equipped !== "auto" && HORN_PLAY[equipped]) {
    HORN_PLAY[equipped]();
    return;
  }
  const engine = save && manifest.engines[save.engine];
  if (engine && engine.kind === "legend" && HORN_PLAY[engine.horn]) {
    HORN_PLAY[engine.horn]();
    return;
  }
  if (engine && (engine.kind === "diesel")) {
    chord([311, 370, 466], 0.5, { type: "sawtooth", vol: 0.06 });
    return;
  }
  if (engine && (engine.kind === "electric" || engine.kind === "rocket")) {
    tone(engine.kind === "rocket" ? 660 : 880, 0.28, { type: "square", vol: 0.06 });
    return;
  }
  sfx.whistle(save);
}
