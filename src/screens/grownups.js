import manifest from "../../assets/manifest.json" with { type: "json" };
import { sfx } from "../audio.js";
import { el } from "../dom.js";
import { defaultSave, writeSave } from "../save.js";
import { pickBestVoice, speak } from "../speech.js";

const SKILL_LABELS = {
  colors: "Colors",
  counting: "Counting",
  shapes: "Shapes",
  sizes: "Big and small",
  letters: "Letters",
  seasons: "Seasons",
  numbers: "Numbers",
  phonics: "First letters",
  patterns: "Patterns",
  math: "Adding and taking away",
  order: "What comes next",
  rhymes: "Rhymes",
};

export function makePreview(real) {
  const preview = defaultSave();
  preview.preview = true;
  preview.name = real.name || "";
  preview.voice = real.voice !== false;
  preview.sound = real.sound !== false;
  preview.voiceName = real.voiceName || "";
  preview.unlocked = 20;
  preview.tickets = 9999;
  const stars = {};
  for (let i = 0; i < 20; i++) stars[String(i)] = 3;
  preview.stars = stars;
  preview.horns = Object.keys(manifest.horns);
  preview.smokes = Object.keys(manifest.smokes);
  preview.horn = "classic";
  preview.smoke = "rainbow";
  preview.engines = {};
  for (const [id, spec] of Object.entries(manifest.engines)) {
    preview.engines[id] = { color: spec.color || "legend", shine: spec.kind === "legend" ? 0 : 3 };
  }
  preview.engine = "lava";
  preview.cars = [
    { type: "box", color: "red", shine: 3, wheel: "gold" },
    { type: "coach", color: "green", shine: 3, wheel: "gold" },
    { type: "circus", color: "red", shine: 3, wheel: "gold" },
  ];
  preview.caboose = { on: true, color: "red", shine: 3, wheel: "gold" };
  return preview;
}

export function mountGrownups(root, game) {
  const banner = el("div", { id: "previewBanner", class: "preview-banner", hidden: "hidden", text: "Preview mode. Nothing is saved." });
  const name = el("input", { id: "kidName", type: "text", maxlength: "16", autocomplete: "off", placeholder: "Sam", "aria-label": "Engineer's name" });
  const voiceOn = el("input", { id: "optVoice", type: "checkbox" });
  const soundOn = el("input", { id: "optSound", type: "checkbox" });
  const voiceSel = el("select", { id: "voiceSel", class: "vsel", "aria-label": "Voice" });
  const report = el("div", { id: "report", class: "report" });
  const close = el("button", { class: "round", type: "button", "aria-label": "Close", text: "×" });
  const tryVoice = el("button", { class: "mini", type: "button", text: "Try" });
  const previewBtn = el("button", { class: "mini", type: "button", text: "Preview everything" });
  const openBtn = el("button", { class: "mini", type: "button", text: "Open every ride" });
  const resetBtn = el("button", { class: "mini hold danger", type: "button" }, [
    el("span", { class: "ring" }),
    el("span", { text: "Hold 2 seconds to reset" }),
  ]);
  const screen = el("section", { id: "grown", class: "screen dim", hidden: "hidden" }, [
    el("div", { class: "sheet grown-sheet" }, [
      el("div", { class: "bar" }, [el("h2", { text: "Grown-ups" }), close]),
      el("div", { class: "grown-body" }, [
        el("label", { for: "kidName", text: "Engineer's name. The voice will use it." }),
        name,
        el("label", { class: "check", text: " Read everything out loud" }, [voiceOn]),
        el("label", { class: "check", text: " Train sounds" }, [soundOn]),
        el("label", { for: "voiceSel", text: "Voice. The best one on this device is picked first." }),
        el("div", { class: "row" }, [voiceSel, tryVoice]),
        el("div", { class: "row wrap" }, [previewBtn, openBtn, resetBtn]),
        el("h3", { text: "Learning report" }),
        el("p", { class: "note", text: "First-try answers at each station. A skill steps up after four first tries in a row, and steps down after two misses. Missed letters come back until they are right." }),
        report,
        el("h3", { text: "This tablet" }),
        el("p", { class: "note", text: "On an iPad, turn on Guided Access: Settings, Accessibility, Guided Access. Open this game, triple-click the side button, and start. The Home button stays quiet until you end it." }),
        el("p", { class: "note", text: "On Android, open this game, then pull down the quick settings and tap Screen pinning. The child stays in the game until you unpin it." }),
        el("p", { class: "note", text: "Voices come from the device. On an iPad, download an Enhanced or Premium English voice in Settings, Accessibility, Spoken Content, Voices. Chrome on Android and Edge on Windows include natural voices that show up here." }),
        el("p", { class: "note", text: "Preview everything opens every ride with all 60 stars and every engine, car, horn, and smoke. It is only for looking. Nothing is saved, and his real progress comes back when you tap it again." }),
      ]),
    ]),
  ]);
  root.append(banner, screen);

  function voices() {
    return window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  }

  function fillVoices() {
    const ranked = pickBestVoice(voices(), game.save.voiceName).list;
    voiceSel.replaceChildren();
    for (const voice of ranked) {
      const option = el("option", { value: voice.name, text: `${voice.name} (${voice.lang})` });
      if (voice.name === game.save.voiceName) option.selected = true;
      voiceSel.append(option);
    }
    if (!voiceSel.options.length) voiceSel.append(el("option", { text: "This device has no English voice yet", value: "" }));
  }

  function renderReport() {
    const rows = Object.keys(game.save.stats || {}).filter((key) => game.save.stats[key] && game.save.stats[key].attempts);
    report.replaceChildren();
    if (!rows.length) {
      report.append(el("p", { class: "note", text: "No station stops yet. Finish a ride and results show up here." }));
      return;
    }
    for (const key of rows) {
      const stat = game.save.stats[key];
      const pct = stat.attempts ? Math.round((stat.firstTry / stat.attempts) * 100) : 0;
      const bar = el("i");
      bar.style.width = `${pct}%`;
      report.append(
        el("div", { class: "rep-row" }, [
          el("span", { text: SKILL_LABELS[key] || key }),
          el("span", { text: `${stat.firstTry} of ${stat.attempts} first try` }),
          el("span", { class: "bar2" }, [bar]),
        ])
      );
    }
  }

  function sync() {
    name.value = game.save.name || "";
    voiceOn.checked = game.save.voice !== false;
    soundOn.checked = game.save.sound !== false;
    fillVoices();
    renderReport();
    previewBtn.textContent = game.realSave ? "Stop preview" : "Preview everything";
    banner.hidden = !game.realSave;
  }

  function setPreview(on) {
    if (on && !game.realSave) {
      game.realSave = game.save;
      game.save = makePreview(game.realSave);
      window.__WSA.save = game.save;
    } else if (!on && game.realSave) {
      game.save = game.realSave;
      game.realSave = null;
      window.__WSA.save = game.save;
    }
    if (game.refitHome) game.refitHome();
    sync();
  }

  close.addEventListener("click", () => {
    sfx.pop(game.save);
    game.go("home");
  });
  name.addEventListener("input", () => {
    game.save.name = name.value.slice(0, 16);
    writeSave(game.save);
  });
  voiceOn.addEventListener("change", () => {
    game.save.voice = voiceOn.checked;
    writeSave(game.save);
  });
  soundOn.addEventListener("change", () => {
    game.save.sound = soundOn.checked;
    writeSave(game.save);
  });
  voiceSel.addEventListener("change", () => {
    game.save.voiceName = voiceSel.value;
    writeSave(game.save);
    speak(`Hi${game.save.name ? ` ${game.save.name}` : ""}! All aboard the train!`, game.save, "grown.hi");
  });
  tryVoice.addEventListener("click", () => {
    speak(`Hello${game.save.name ? `, ${game.save.name}` : ""}! Next stop, Apple Junction. Can you find the letter D?`, game.save, "grown.try");
  });
  previewBtn.addEventListener("click", () => {
    sfx.pop(game.realSave || game.save);
    setPreview(!game.realSave);
    speak(game.realSave ? "Preview mode. Nothing is saved." : "His real progress is back.", game.realSave || game.save);
  });
  openBtn.addEventListener("click", () => {
    game.save.unlocked = Math.max(game.save.unlocked || 0, 20);
    writeSave(game.save);
    openBtn.textContent = "Every ride is open";
    speak("Every ride is open.", game.save);
  });
  holdButton(resetBtn, 2000, () => {
    if (game.realSave) setPreview(false);
    const keep = { name: game.save.name, voice: game.save.voice, sound: game.save.sound, voiceName: game.save.voiceName };
    game.save = Object.assign(defaultSave(), keep);
    window.__WSA.save = game.save;
    writeSave(game.save);
    sync();
    speak("The game is reset.", game.save);
  });

  game.setPreview = setPreview;
  window.__WSA.game = game;
  window.__WSA.writeSave = writeSave;
  game.onScreen((id) => {
    screen.hidden = id !== "grown";
    if (id === "grown") sync();
  });
}

export function holdButton(node, ms, fn) {
  let timer = 0;
  let frame = 0;
  let started = 0;
  const bar = node.querySelector(".fillbar");
  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (bar) bar.style.transform = "scaleX(0)";
    node.style.setProperty("--p", "0");
  };
  const tick = () => {
    const p = Math.min(1, (performance.now() - started) / ms);
    if (bar) bar.style.transform = `scaleX(${p})`;
    node.style.setProperty("--p", String(p));
    if (p < 1) frame = requestAnimationFrame(tick);
  };
  node.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    started = performance.now();
    tick();
    timer = setTimeout(() => {
      stop();
      fn();
    }, ms);
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel"]) node.addEventListener(type, stop);
}
