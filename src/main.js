import manifest from "../assets/manifest.json" with { type: "json" };
import { preload } from "./assets.js";
import { burst, createSmoke, emitPuff, stepBits, stepSmoke } from "./effects.js";
import { emitLegend, stepLegend } from "./legend.js";
import { HOME_FILES, paintFrame, resizeCanvas } from "./renderer.js";
import { CREATURE_FILES } from "./scenery.js";
import { collectStar, finishRide, MAX_STEP, noteCollected, openQuestion, stepWorld, updateRide } from "./ride.js";
import { loadSave } from "./save.js";
import { holdButton, mountGrownups } from "./screens/grownups.js";
import { mountHome } from "./screens/home.js";
import { mountMap } from "./screens/map.js";
import { mountQuestion } from "./screens/question.js";
import { mountResults } from "./screens/results.js";
import { mountRide } from "./screens/ride.js";
import { mountYard } from "./screens/yard.js";
import { countWord, loadVoiceIndex, speak } from "./speech.js";
import { consist, wheelName } from "./train.js";
import { sfx } from "./audio.js";

const save = loadSave();
const listeners = new Set();
const game = {
  save,
  manifest,
  screen: "home",
  cam: 180,
  dist: 0,
  t: 0,
  hits: [],
  sun: null,
  stack: null,
  smoke: createSmoke(),
  legendFx: [],
  legend: null,
  fest: [],
  hopUntil: 0,
  rideIndex: save.unlocked || 0,
  go(next) {
    game.screen = next;
    window.__WSA.screen = next;
    document.body.dataset.screen = next;
    const tapped = navigator.userActivation && navigator.userActivation.hasBeenActive;
    const iris = document.getElementById("iris");
    if (iris && tapped) {
      iris.classList.remove("go");
      void iris.offsetWidth;
      iris.classList.add("go");
      sfx.chime(game.save);
    }
    for (const fn of listeners) fn(next);
  },
  onScreen(fn) {
    listeners.add(fn);
  },
  hold: holdButton,
};

window.__WSA = {
  save,
  ready: false,
  failed: [],
  screen: "home",
  showQuestion(question, name) {
    if (game.showQuestion) game.showQuestion(question, name);
  },
  paintMs() {
    const sorted = paintSamples.slice().sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  },
};

const app = document.querySelector("#app");
const canvas = document.createElement("canvas");
canvas.id = "world";
canvas.setAttribute("aria-label", "A train rolling through the countryside.");
app.append(canvas);
const iris = document.createElement("div");
iris.id = "iris";
app.append(iris);
mountHome(app, game);
mountMap(app, game);
mountRide(app, game);
mountYard(app, game);
mountGrownups(app, game);
mountQuestion(app, game);
mountResults(app, game);
document.body.dataset.screen = "home";

const files = new Set(HOME_FILES);
const train = consist(save);
for (const spec of Object.values(manifest.engines)) files.add(spec.file);
for (const art of Object.values(manifest.carArt)) {
  if (art.file) files.add(art.file);
  if (art.mask) files.add(art.mask);
}
for (const car of train.cars) {
  const art = manifest.carArt[car.type];
  if (art) files.add(art.file);
  const wheel = manifest.wheelFile[wheelName(car)];
  if (wheel) files.add(wheel);
}
for (const name of ["logo", "plate", "coin", "ride", "yard", "ticket"]) files.add(`ui/${name}.webp`);
for (const file of CREATURE_FILES) files.add(file);
for (const color of ["red", "blue", "green", "yellow", "orange", "purple"]) files.add(`cars/choice_${color}.webp`);

preload([...files]).then(({ failed }) => {
  window.__WSA.ready = true;
  window.__WSA.failed = failed;
  if (game.refitHome) game.refitHome();
});

canvas.addEventListener("pointerdown", (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  if (game.screen === "yard") {
    for (const hit of game.hits || []) {
      if (px >= hit.x0 && px <= hit.x1 && py >= hit.y0 && py <= hit.y1) {
        sfx.pop(save);
        if (game.pickTrain) game.pickTrain(hit);
        return;
      }
    }
    return;
  }
  if (game.screen === "ride" && game.ride) {
    for (const hit of game.starHits || []) {
      if (Math.hypot(px - hit.x, py - hit.y) <= hit.r + 12) {
        if (collectStar(game.ride, save, hit.star)) {
          sfx.collect(save);
          const word = countWord(game.ride.starCount);
          game.ride.floats.push({
            text: String(game.ride.starCount),
            x: hit.star.x,
            y: hit.y - 28,
            until: game.t + 1.2,
          });
          speak(`${word.charAt(0).toUpperCase()}${word.slice(1)}!`, save);
        }
        return;
      }
    }
    for (const hit of game.worldHits || []) {
      if (px < hit.x0 || px > hit.x1 || py < hit.y0 || py > hit.y1) continue;
      sfx.pop(save);
      if (hit.kind === "animal") {
        const letter = hit.animal.letter;
        game.ride.floats.push({ text: letter, x: hit.animal.x, y: hit.y0 - 10, until: game.t + 1.6 });
        speak(`${letter} is for ${hit.animal.name}.`, save);
      } else if (hit.kind === "tree") {
        hit.tree.shake = 1;
        const season = game.ride.season;
        const kind = season === "winter" || game.ride.night ? "snow" : season === "fall" ? "leaf" : "petal";
        for (let i = 0; i < 8; i++) {
          game.ride.bits.push({
            x: hit.tree.x + (Math.random() - 0.5) * 30,
            y: (hit.y0 + hit.y1) / 2,
            vx: (Math.random() - 0.5) * 40,
            vy: 10 + Math.random() * 20,
            life: 1.4,
            kind,
          });
        }
        const line = game.ride.night ? "A tree!" : kind === "snow" ? "Snowy tree!" : kind === "leaf" ? "Falling leaves!" : "A tree!";
        speak(line, save);
      } else if (hit.kind === "crossing") {
        speak(`Beep beep! A ${hit.cross.name}.`, save);
      }
      return;
    }
    for (const hit of game.hits || []) {
      if (px >= hit.x0 && px <= hit.x1 && py >= hit.y0 && py <= hit.y1) {
        sfx.whistle(save);
        game.hopUntil = game.t + 0.45;
        if (hit.kind === "engine") speak(`${hit.name}!`, save);
        else speak(`${hit.color ? hit.color.charAt(0).toUpperCase() + hit.color.slice(1) + " " : ""}${hit.name || "car"}!`, save);
        return;
      }
    }
    if (game.sun && Math.hypot(px - game.sun.x, py - game.sun.y) <= game.sun.r + 12) {
      sfx.pop(save);
      speak(game.ride.night ? "The moon! The moon comes out at night." : "The sun! The sun keeps us warm.", save);
    }
    return;
  }
  if (game.screen !== "home") return;
  const x = px;
  const y = py;
  const sun = game.sun;
  if (sun && Math.hypot(x - sun.x, y - sun.y) <= sun.r + 10) {
    sfx.pop(save);
    speak("The sun! The sun keeps us warm.", save);
    return;
  }
  for (const hit of game.hits) {
    if (x >= hit.x0 && x <= hit.x1 && y >= hit.y0 && y <= hit.y1) {
      sfx.whistle(save);
      game.hopUntil = game.t + 0.45;
      speak(hit.kind === "engine" ? `${hit.name}!` : `${hit.name || "That car"}!`, save);
      return;
    }
  }
});

const params = new URLSearchParams(location.search);
const still = params.has("still");
let last = performance.now();
let puffWait = 0;
const ctx = canvas.getContext("2d", { alpha: false });

const paintSamples = [];
function frame(now) {
  try {
  const dt = Math.min(MAX_STEP, Math.max(0, (now - last) / 1000));
  last = now;
  const riding = game.screen === "ride" && game.ride;
  if (!still) game.t += dt;
  if (riding) stepWorld(game.ride, dt, game.t);
  if (riding && game.ride.state === "run" && !still) {
    const event = updateRide(game.ride, dt);
    if (event?.collected) {
      noteCollected(game.ride, save, event.collected);
      sfx.collect(save);
    }
    if (event?.arrived?.end) {
      sfx.brake(save);
      sfx.bell(save);
      const summary = finishRide(game.ride, save);
      game.showResults(summary);
    } else if (event?.arrived?.pickup) {
      sfx.brake(save);
      sfx.bell(save);
      if (game.showHalt) game.showHalt(event.arrived);
    } else if (event?.arrived) {
      sfx.brake(save);
      sfx.bell(save);
      if (game.hideHalt) game.hideHalt();
      const question = openQuestion(game.ride, save);
      game.showQuestion(question, event.arrived.name);
    }
  } else if (!riding && !still && document.visibilityState !== "hidden") {
    game.cam += 18 * dt;
    game.dist += 18 * dt;
  }
  const moving = riding ? game.ride.state === "run" && !game.ride.userStop : !still;
  if (moving && game.stack) {
    puffWait -= dt;
    if (puffWait <= 0) {
      puffWait = 0.42;
      const puffSave = game.benchSave || save;
      emitPuff(game.smoke, game.stack[0], game.stack[1], game.view ? game.view.scale : 1, puffSave.smoke || "plain");
    }
  }
  stepSmoke(game.smoke, dt, game.view ? game.view.scale : 1);
  stepBits(game.fest, dt);
  if (riding && game.ride.state === "run" && !game.ride.userStop && game.ride.v > 30) {
    game.chugWait = (game.chugWait || 0) - dt;
    if (game.chugWait <= 0) {
      game.chugWait = 0.42 * (160 / Math.max(80, game.ride.v));
      sfx.chug(save);
    }
  }
  const shown = game.benchSave || save;
  const spec = manifest.engines[shown.engine];
  if (game.legend && spec && spec.kind === "legend") emitLegend(game.legendFx, spec, game.legend, dt, game.view ? game.view.scale : 1);
  stepLegend(game.legendFx, dt);
  const view = resizeCanvas(canvas);
  const paintedAt = performance.now();
  paintFrame(ctx, view, game);
  paintSamples.push(performance.now() - paintedAt);
  if (paintSamples.length > 90) paintSamples.shift();
  if (game.syncCab) game.syncCab();
  window.__WSA.view = game.view;
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

const shotRide = { spring: 0, summer: 4, fall: 8, winter: 12, night: 16 }[params.get("season")];
const feature = params.get("feature");
if (feature) {
  game.shotFeature = feature === "night" ? "gate" : feature;
  game.shotQuestion = false;
  game.rideIndex = feature === "gate" ? 3 : feature === "night" ? 16 : 0;
  game.go("ride");
} else if (shotRide != null) {
  game.shotQuestion = true;
  game.rideIndex = shotRide;
  game.go("ride");
}

const yardShot = params.get("yard");
if (yardShot) {
  if (yardShot === "shine") {
    const types = ["box", "hopper", "tank", "coach", "log", "stock", "mail", "flat", "fruit", "circus"];
    game.benchSave = {
      engine: "bigboy",
      engines: { bigboy: { color: "gray", shine: 3 } },
      cars: types.map((type) => ({ type, color: "red", shine: 3, wheel: "gold" })),
      caboose: { on: true, color: "red", shine: 3, wheel: "gold" },
      smoke: "rainbow",
      horn: "classic",
    };
  } else if (manifest.engines[yardShot]) {
    game.benchSave = {
      engine: yardShot,
      engines: { [yardShot]: { color: "legend", shine: 0 } },
      cars: [{ type: "box", color: "blue", shine: 1, wheel: "" }],
      caboose: { on: true, color: "red", shine: 0, wheel: "" },
      smoke: "plain",
      horn: "auto",
    };
  }
  game.go("yard");
}

if (params.get("grown") === "1") game.go("grown");
if (params.get("celebrate") === "1") {
  game.shotEnd = true;
  game.shotQuestion = false;
  game.rideIndex = 0;
  game.go("ride");
}

if (params.has("bench")) {
  const types = ["box", "hopper", "tank", "coach", "log", "stock", "mail", "flat", "fruit", "circus"];
  game.benchSave = {
    engine: "bigboy",
    engines: { bigboy: { color: "gray", shine: 3 } },
    cars: types.map((type) => ({ type, color: "red", shine: 3, wheel: "gold" })),
    caboose: null,
  };
  window.__WSA.bench = true;
}

loadVoiceIndex();
const greeting = save.name ? `All aboard, Engineer ${save.name}!` : "All aboard, Engineer!";
if (navigator.userActivation && navigator.userActivation.hasBeenActive) speak(greeting, save);
