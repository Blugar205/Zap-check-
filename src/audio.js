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
};

/**
 * Horn recipes live in the manifest. Phase 4 plays all 14.
 * Phase 1 only needs the logo whistle, which uses the classic chord.
 */
export function playHorn(id, save) {
  if (id === "classic" || id === "auto" || !id) sfx.whistle(save);
  else sfx.toot(save);
}
