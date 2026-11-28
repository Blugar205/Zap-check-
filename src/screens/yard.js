import manifest from "../../assets/manifest.json" with { type: "json" };
import { assetUrl } from "../assets.js";
import { playHorn, sfx } from "../audio.js";
import { el } from "../dom.js";
import { writeSave } from "../save.js";
import { speak } from "../speech.js";
import { engineLabel, paintThumb } from "../train.js";

const TABS = [
  ["engines", "🚂", "Engines"],
  ["cars", "🚃", "Cars"],
  ["paint", "🎨", "Paint"],
  ["shine", "✨", "Shine"],
  ["horns", "📯", "Horns"],
  ["smoke", "☁️", "Smoke"],
];
const SHINE_COST = [10, 20, 35];
const COLOR_SAY = {
  red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue",
  purple: "Purple", pink: "Pink", brown: "Brown", black: "Black", white: "White", gray: "Gray",
};

function starsTotal(save) {
  return Object.values(save.stars || {}).reduce((sum, n) => sum + (n || 0), 0);
}

function ticketButton(cost, fn) {
  const button = el("button", { class: "price", type: "button" });
  const img = el("img", { src: assetUrl("ui/ticket.webp"), alt: "" });
  button.append(img, document.createTextNode(String(cost)));
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    fn();
  });
  return button;
}

function pay(save, cost, line) {
  if (save.tickets < cost) {
    sfx.pop(save);
    speak("You need more tickets! Ride the train and collect stars to earn tickets.", save);
    return false;
  }
  save.tickets -= cost;
  sfx.yes(save);
  speak(line, save);
  writeSave(save);
  return true;
}

function engineOf(save) {
  return manifest.engines[save.engine] || manifest.engines.puffer;
}

/** Shop under the live train. Prices are ticket coins, and every tap is spoken. */
export function mountYard(root, game) {
  const yard = { tab: "engines", sel: "engine" };
  game.yard = yard;
  const tabs = el("div", { class: "yard-tabs" });
  const body = el("div", { class: "yard-body" });
  const back = el("button", { class: "big-back", type: "button", text: "Home", "aria-label": "Back home" });
  const sheet = el("div", { class: "yard-sheet" }, [tabs, body, back]);
  const screen = el("section", { id: "yard", class: "screen yard-screen", hidden: "hidden" }, [sheet]);
  root.append(screen);

  function thumb(piece) {
    const canvas = el("canvas", { class: "thumb" });
    const draw = (tries) => {
      const ready = paintThumb(canvas, piece);
      if (!ready && tries < 40) requestAnimationFrame(() => draw(tries + 1));
    };
    requestAnimationFrame(() => draw(0));
    return canvas;
  }

  function card(nodes, cls = "") {
    return el("div", { class: `ycard ${cls}` }, nodes);
  }

  function render() {
    body.replaceChildren();
    for (const button of tabs.children) button.classList.toggle("on", button.dataset.tab === yard.tab);
    const save = game.save;
    const engine = engineOf(save);
    if (yard.tab === "engines") renderEngines(save);
    else if (yard.tab === "cars") renderCars(save, engine);
    else if (yard.tab === "paint") renderPaint(save);
    else if (yard.tab === "shine") renderShine(save);
    else if (yard.tab === "horns") renderHorns(save);
    else renderSmoke(save);
  }

  function renderEngines(save) {
    const grid = el("div", { class: "ygrid" });
    for (const [id, spec] of Object.entries(manifest.engines)) {
      if (spec.kind === "legend") continue;
      const owned = !!save.engines[id];
      const open = save.unlocked >= spec.unlock;
      const current = save.engine === id;
      const node = card([
        thumb({ kind: "engine", id, conf: save.engines[id] || { color: spec.color, shine: 0 }, locked: !open }),
        el("div", { class: "yname", text: spec.name }),
      ], current ? "cur" : open ? "" : "locked");
      if (current) node.append(el("button", { class: "mini go", type: "button", text: "Driving", onclick: () => speak(`${spec.name}!`, save) }));
      else if (owned) node.append(el("button", { class: "mini", type: "button", text: "Drive", onclick: () => switchEngine(id) }));
      else if (open && spec.cost > 0) node.append(ticketButton(spec.cost, () => buyEngine(id, spec)));
      else if (!open) node.append(el("button", { class: "mini", type: "button", text: "Locked", onclick: () => speak(`Finish ride ${spec.unlock} to unlock the ${spec.name}.`, save) }));
      grid.append(node);
    }
    body.append(grid, el("h3", { text: `Legendary. ${starsTotal(save)} stars.` }));
    const legends = el("div", { class: "ygrid" });
    for (const [id, spec] of Object.entries(manifest.engines)) {
      if (spec.kind !== "legend") continue;
      const owned = !!save.engines[id];
      const open = starsTotal(save) >= spec.stars;
      const current = save.engine === id;
      const node = card([
        thumb({ kind: "engine", id, conf: { color: "legend", shine: 0 }, locked: !open }),
        el("div", { class: "yname", text: spec.name }),
      ], `legend ${current ? "cur" : open ? "" : "locked"}`);
      if (current) node.append(el("button", { class: "mini go", type: "button", text: "Driving", onclick: () => speak(`${spec.name}! ${spec.desc}!`, save) }));
      else if (owned) node.append(el("button", { class: "mini", type: "button", text: "Drive", onclick: () => switchEngine(id) }));
      else if (open) node.append(ticketButton(spec.cost, () => buyEngine(id, spec)));
      else node.append(el("button", { class: "mini", type: "button", text: `${spec.stars} stars`, onclick: () => speak(`Earn ${spec.stars} stars to unlock the ${spec.name}. You have ${starsTotal(save)}.`, save) }));
      legends.append(node);
    }
    body.append(legends);
  }

  function buyEngine(id, spec) {
    const line = spec.kind === "legend"
      ? `You got the legendary ${spec.name}! ${spec.desc}!`
      : `You got the ${spec.name}! It can pull ${spec.maxCars} cars!`;
    if (!pay(game.save, spec.cost, line)) return;
    game.save.engines[id] = { color: spec.color || "legend", shine: 0 };
    switchEngine(id, true);
  }

  function switchEngine(id, quiet) {
    const save = game.save;
    const spec = manifest.engines[id];
    save.engine = id;
    while (save.cars.length > spec.maxCars) save.depot.push(save.cars.pop());
    yard.sel = "engine";
    writeSave(save);
    sfx.whistle(save);
    if (!quiet) speak(`${spec.name}!`, save);
    render();
  }

  function renderCars(save, engine) {
    const full = save.cars.length >= engine.maxCars;
    body.append(el("p", { class: "ynote", text: full ? "Your train is full. A bigger engine can pull more cars." : `${engineLabel(save)} can pull ${engine.maxCars} cars.` }));
    if (save.depot.length) {
      const parked = el("div", { class: "ygrid" });
      save.depot.forEach((car, index) => {
        const node = card([
          thumb({ kind: "car", car }),
          el("div", { class: "yname", text: manifest.cars[car.type]?.name || "Car" }),
        ]);
        node.append(el("button", {
          class: "mini",
          type: "button",
          text: "Hook",
          onclick: () => {
            if (save.cars.length >= engineOf(save).maxCars) {
              speak("Your train is full!", save);
              return;
            }
            save.cars.push(save.depot.splice(index, 1)[0]);
            writeSave(save);
            speak(`Now your train has ${save.cars.length} cars!`, save);
            render();
          },
        }));
        parked.append(node);
      });
      body.append(parked);
    }
    const grid = el("div", { class: "ygrid" });
    const caboose = save.caboose;
    const cabOpen = save.unlocked >= manifest.caboose.unlock;
    const cab = card([
      thumb({ kind: "car", car: { type: "caboose", color: caboose?.color || "red", shine: caboose?.shine || 0, wheel: caboose?.wheel || "" }, locked: !cabOpen }),
      el("div", { class: "yname", text: "Caboose" }),
    ], caboose?.on ? "cur" : cabOpen ? "" : "locked");
    if (!cabOpen) cab.append(el("button", { class: "mini", type: "button", text: "Locked", onclick: () => speak("Finish ride 1 to unlock the caboose.", save) }));
    else if (!caboose) cab.append(ticketButton(manifest.caboose.cost, () => {
      if (!pay(save, manifest.caboose.cost, "You got a caboose! It goes at the end of the train.")) return;
      save.caboose = { color: "red", shine: 0, wheel: "", on: true };
      writeSave(save);
      render();
    }));
    else cab.append(el("button", { class: "mini", type: "button", text: caboose.on ? "Off" : "On", onclick: () => {
      caboose.on = !caboose.on;
      writeSave(save);
      speak(caboose.on ? "Caboose on!" : "Caboose off.", save);
      render();
    } }));
    grid.append(cab);
    const pendingArt = new Set(["crane", "dino", "rocket"]);
    for (const [id, spec] of Object.entries(manifest.cars)) {
      if (pendingArt.has(id)) {
        const node = card([
          el("div", { class: "thumb placeholder", text: "Soon" }),
          el("div", { class: "yname", text: spec.name }),
        ], "locked");
        node.append(el("button", { class: "mini", type: "button", text: "Locked", onclick: () => speak("That car is still being painted.", save) }));
        grid.append(node);
        continue;
      }
      const open = save.unlocked >= spec.unlock;
      const node = card([
        thumb({ kind: "car", car: { type: id, color: spec.color, shine: 0, wheel: "" }, locked: !open }),
        el("div", { class: "yname", text: spec.name }),
      ], open ? "" : "locked");
      if (!open) node.append(el("button", { class: "mini", type: "button", text: "Locked", onclick: () => speak(`Finish ride ${spec.unlock} to unlock the ${spec.name}.`, save) }));
      else node.append(ticketButton(spec.cost, () => addCar(id, spec)));
      if (id === "fire" || id === "candy") {
        node.addEventListener("click", (event) => {
          if (event.target.closest("button")) return;
          if (id === "fire") sfx.siren(game.save);
          else sfx.sparkle(game.save);
          const owned = game.save.cars.find((car) => car.type === id);
          if (owned) owned.flashUntil = game.t + 0.75;
          speak(spec.name, game.save);
        });
      }
      grid.append(node);
    }
    body.append(grid);
  }

  function addCar(id, spec) {
    const save = game.save;
    if (save.cars.length >= engineOf(save).maxCars) {
      speak("Your train is full! Get a bigger engine to pull more cars.", save);
      return;
    }
    if (!pay(save, spec.cost, `A ${COLOR_SAY[spec.color] || spec.color} ${spec.name}! Now your train has ${save.cars.length + 1} cars.`)) return;
    save.cars.push({ type: id, color: spec.color, shine: 0, wheel: "" });
    yard.sel = save.cars.length - 1;
    const bought = save.cars[yard.sel];
    bought.flashUntil = game.t + 0.75;
    if (id === "fire") sfx.siren(save);
    if (id === "candy") sfx.sparkle(save);
    writeSave(save);
    render();
  }

  function selected(save) {
    if (yard.sel === "caboose" && save.caboose) return { kind: "caboose", conf: save.caboose, name: "Caboose" };
    if (typeof yard.sel === "number" && save.cars[yard.sel]) {
      const car = save.cars[yard.sel];
      return { kind: "car", conf: car, name: manifest.cars[car.type]?.name || "Car" };
    }
    return { kind: "engine", conf: save.engines[save.engine], name: engineLabel(save) };
  }

  function renderPaint(save) {
    const spec = engineOf(save);
    const pick = selected(save);
    if (pick.kind === "engine") {
      body.append(el("p", { class: "ynote", text: `${spec.name} keeps its own painted colors. Tap a car on the train.` }));
      return;
    }
    body.append(el("p", { class: "ynote", text: `Colors for the ${pick.name}.` }));
    const row = el("div", { class: "swatches" });
    for (const [name, hex] of Object.entries(manifest.colors)) {
      const button = el("button", { class: `swatch ${pick.conf.color === name ? "on" : ""}`, type: "button", "aria-label": name });
      button.append(el("i", { style: `background:${hex}` }));
      button.addEventListener("click", () => {
        pick.conf.color = name;
        if (!pick.conf.wheel) pick.conf.wheel = "";
        writeSave(save);
        speak(`${COLOR_SAY[name]}!`, save);
        render();
      });
      row.append(button);
    }
    body.append(row);
    if (pick.kind !== "engine") {
      const wheels = el("div", { class: "swatches" });
      for (const name of manifest.wheels) {
        const button = el("button", { class: `swatch ${ (pick.conf.wheel || "silver") === name ? "on" : ""}`, type: "button", text: name, "aria-label": `${name} wheels` });
        button.addEventListener("click", () => {
          pick.conf.wheel = name;
          writeSave(save);
          speak(`${name} wheels!`, save);
          render();
        });
        wheels.append(button);
      }
      body.append(wheels);
    }
  }

  function renderShine(save) {
    const spec = engineOf(save);
    const pick = selected(save);
    if (pick.kind === "engine" && spec.kind === "legend") {
      body.append(el("p", { class: "ynote", text: `${spec.name} is already as shiny as it gets. Tap a car to shine it.` }));
      return;
    }
    const level = pick.conf.shine || 0;
    body.append(el("p", { class: "ynote", text: level >= 3 ? "Super shiny!" : "Shine it up." }));
    if (level < 3) {
      body.append(ticketButton(SHINE_COST[level], () => {
        const lines = ["Shiny polish! Look at it gleam!", "Gold wheels! So fancy!", "Party lights! Look at them blink!"];
        if (!pay(save, SHINE_COST[level], lines[level])) return;
        pick.conf.shine = level + 1;
        if (pick.kind !== "engine" && pick.conf.shine === 2) pick.conf.wheel = "gold";
        writeSave(save);
        render();
      }));
    }
  }

  function renderHorns(save) {
    const grid = el("div", { class: "ygrid" });
    for (const [id, spec] of Object.entries(manifest.horns)) {
      const owned = (save.horns || []).includes(id);
      const open = save.unlocked >= spec.unlock;
      const current = (save.horn || "auto") === id;
      const node = card([
        el("button", { class: "hornbig", type: "button", text: spec.icon, "aria-label": spec.name, onclick: () => playHorn({ ...save, horn: id === "auto" ? "classic" : id, sound: save.sound }) }),
        el("div", { class: "yname", text: spec.name }),
      ], current ? "cur" : open ? "" : "locked");
      if (current) node.append(el("button", { class: "mini go", type: "button", text: "On", onclick: () => playHorn(save) }));
      else if (owned) node.append(el("button", { class: "mini", type: "button", text: "Use", onclick: () => { save.horn = id; writeSave(save); playHorn(save); speak(`${spec.name}!`, save); render(); } }));
      else if (open) node.append(ticketButton(spec.cost, () => {
        if (!pay(save, spec.cost, `You got the ${spec.name}!`)) return;
        save.horns.push(id);
        save.horn = id;
        writeSave(save);
        playHorn(save);
        render();
      }));
      else node.append(el("button", { class: "mini", type: "button", text: "Locked", onclick: () => speak(`Finish ride ${spec.unlock} to unlock the ${spec.name}.`, save) }));
      grid.append(node);
    }
    body.append(grid);
  }

  function renderSmoke(save) {
    const spec = engineOf(save);
    if (spec.kind === "legend") body.append(el("p", { class: "ynote", text: `${spec.name} makes its own magic smoke.` }));
    const grid = el("div", { class: "ygrid" });
    for (const [id, item] of Object.entries(manifest.smokes)) {
      const owned = (save.smokes || []).includes(id);
      const open = save.unlocked >= item.unlock;
      const current = (save.smoke || "plain") === id;
      const node = card([
        el("div", { class: "hornbig", text: item.icon }),
        el("div", { class: "yname", text: item.name }),
      ], current ? "cur" : open ? "" : "locked");
      if (current) node.append(el("button", { class: "mini go", type: "button", text: "On", onclick: () => speak(`${item.name}!`, save) }));
      else if (owned) node.append(el("button", { class: "mini", type: "button", text: "Use", onclick: () => { save.smoke = id; writeSave(save); speak(`${item.name}!`, save); render(); } }));
      else if (open) node.append(ticketButton(item.cost, () => {
        if (!pay(save, item.cost, `${item.name}! Look at it go!`)) return;
        save.smokes.push(id);
        save.smoke = id;
        writeSave(save);
        render();
      }));
      else node.append(el("button", { class: "mini", type: "button", text: "Locked", onclick: () => speak(`Finish ride ${item.unlock} to unlock ${item.name}.`, save) }));
      grid.append(node);
    }
    body.append(grid);
  }

  for (const [id, icon, name] of TABS) {
    const button = el("button", { class: "yard-tab", type: "button", "data-tab": id, "aria-label": name });
    button.append(el("span", { class: "tab-ico", text: icon }), el("span", { text: name }));
    button.addEventListener("click", () => {
      yard.tab = id;
      sfx.pop(game.save);
      speak(name, game.save);
      render();
    });
    tabs.append(button);
  }
  back.addEventListener("click", () => {
    sfx.pop(game.save);
    game.go("home");
    speak("Back home!", game.save);
  });
  game.pickTrain = (hit) => {
    if (!hit) return;
    const save = game.save;
    if (hit.kind === "engine") {
      yard.sel = "engine";
      speak(`${engineLabel(save)}!`, save);
    } else if (hit.type === "caboose") {
      yard.sel = "caboose";
      speak("Caboose!", save);
    } else if (typeof hit.index === "number") {
      yard.sel = hit.index;
      const car = save.cars[hit.index];
      const name = car ? (manifest.cars[car.type]?.name || "car") : "car";
      const color = car ? (COLOR_SAY[car.color] || car.color) : "";
      if (car) car.flashUntil = game.t + 0.75;
      if (car?.type === "fire") sfx.siren(save);
      else if (car?.type === "candy") sfx.sparkle(save);
      speak(`${color} ${name}!`, save);
    }
    if (yard.tab === "paint" || yard.tab === "shine" || yard.tab === "cars") render();
  };
  game.onScreen((id) => {
    screen.hidden = id !== "yard";
    if (id === "yard") render();
  });
}
