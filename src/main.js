import manifest from "../assets/manifest.json" with { type: "json" };
import { preload } from "./assets.js";
import { createSmoke, emitPuff, stepSmoke } from "./effects.js";
import { HOME_FILES, paintFrame, resizeCanvas } from "./renderer.js";
import { loadSave } from "./save.js";
import { holdButton, mountGrownups } from "./screens/grownups.js";
import { mountHome } from "./screens/home.js";
import { mountMap } from "./screens/map.js";
import { mountQuestion } from "./screens/question.js";
import { mountResults } from "./screens/results.js";
import { mountRide } from "./screens/ride.js";
import { mountYard } from "./screens/yard.js";
import { speak } from "./speech.js";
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
  hopUntil: 0,
  rideIndex: save.unlocked || 0,
  go(next) {
    game.screen = next;
    window.__WSA.screen = next;
    document.body.dataset.screen = next;
    for (const fn of listeners) fn(next);
  },
  onScreen(fn) {
    listeners.add(fn);
  },
  hold: holdButton,
};

window.__WSA = { save, ready: false, failed: [], screen: "home" };

const app = document.querySelector("#app");
const canvas = document.createElement("canvas");
canvas.id = "world";
canvas.setAttribute("aria-label", "A train rolling through the countryside.");
app.append(canvas);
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
const engine = manifest.engines[train.engine];
if (engine) files.add(engine.file);
for (const car of train.cars) {
  const art = manifest.carArt[car.type];
  if (art) files.add(art.file);
  const wheel = manifest.wheelFile[wheelName(car)];
  if (wheel) files.add(wheel);
}
for (const name of ["logo", "plate", "coin", "ride", "yard", "ticket"]) files.add(`ui/${name}.webp`);

preload([...files]).then(({ failed }) => {
  window.__WSA.ready = true;
  window.__WSA.failed = failed;
  if (game.refitHome) game.refitHome();
});

canvas.addEventListener("pointerdown", (event) => {
  if (game.screen !== "home") return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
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

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.t += still ? 0 : dt;
  if (!still && document.visibilityState !== "hidden") {
    const speed = 78;
    game.cam += speed * dt;
    game.dist += speed * dt;
    puffWait -= dt;
    if (puffWait <= 0 && game.stack) {
      puffWait = 0.42;
      emitPuff(game.smoke, game.stack[0], game.stack[1], game.view ? game.view.scale : 1);
    }
    stepSmoke(game.smoke, dt, game.view ? game.view.scale : 1);
  }
  const view = resizeCanvas(canvas);
  paintFrame(ctx, view, game);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

const greeting = save.name ? `All aboard, Engineer ${save.name}!` : "All aboard, Engineer!";
if (navigator.userActivation && navigator.userActivation.hasBeenActive) speak(greeting, save);
