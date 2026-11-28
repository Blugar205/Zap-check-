import fs from "node:fs";
import path from "node:path";
import manifest from "../../assets/manifest.json" with { type: "json" };
import { numberParts } from "../../src/speech.js";

const lines = new Map();
const add = (id, text) => {
  if (!id || !text) return;
  lines.set(id, { id, text: String(text) });
};

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
for (let n = 0; n <= 19; n++) add(`num.${n}`, ONES[n]);
for (const [n, word] of [[20, "twenty"], [30, "thirty"], [40, "forty"], [50, "fifty"], [60, "sixty"], [70, "seventy"], [80, "eighty"], [90, "ninety"]]) add(`num.${n}`, word);
add("num.hundred", "hundred");
add("num.thousand", "thousand");
add("ticket.you-have", "You have");
add("ticket.one", "ticket");
add("ticket.many", "tickets");
for (const sample of [1, 10, 21, 100, 137, 1000, 9999]) {
  for (const part of numberParts(sample)) add(part.id, part.text);
}

const fixed = [
  ["home.all-aboard", "All aboard, Engineer!"],
  ["home.toot", "Toot toot!"],
  ["home.pick-ride", "Pick a ride!"],
  ["home.yard", "Welcome to the train yard!"],
  ["home.grown", "Grown-ups."],
  ["home.full", "Full screen!"],
  ["home.window", "Back to the window."],
  ["home.full-blocked", "Full screen is blocked here."],
  ["ride.go", "All aboard! Off we go!"],
  ["ride.stop", "Stop!"],
  ["ride.turtle", "Slow like a turtle."],
  ["ride.regular", "Regular speed."],
  ["ride.bunny", "Fast like a bunny!"],
  ["ride.press-go", "Press the green GO button."],
  ["ride.locked", "Finish the ride before to open this one!"],
  ["sun.day", "The sun! The sun keeps us warm."],
  ["moon.night", "The moon! The moon comes out at night."],
  ["tree.snow", "Snowy tree!"],
  ["tree.leaf", "Falling leaves!"],
  ["tree.plain", "A tree!"],
  ["yard.need-tickets", "You need more tickets! Ride the train and collect stars to earn tickets."],
  ["yard.full", "Your train is full!"],
  ["yard.full-engine", "Your train is full! Get a bigger engine to pull more cars."],
  ["yard.caboose-lock", "Finish ride 1 to unlock the caboose."],
  ["yard.caboose-on", "Caboose on!"],
  ["yard.caboose-off", "Caboose off."],
  ["yard.caboose", "Caboose!"],
  ["yard.home", "Back home!"],
  ["shine.1", "Shiny polish! Look at it gleam!"],
  ["shine.2", "Gold wheels! So fancy!"],
  ["shine.3", "Party lights! Look at them blink!"],
  ["grown.hi", "Hi! All aboard the train!"],
  ["grown.try", "Hello! Next stop, Apple Junction. Can you find the letter D?"],
  ["grown.preview-on", "Preview mode. Nothing is saved."],
  ["grown.preview-off", "His real progress is back."],
  ["grown.open", "Every ride is open."],
  ["grown.reset", "The game is reset."],
  ["power.faster", "Power makes your train go faster!"],
  ["miss.next", "Let's try a new one!"],
  ["is.for", "is for"],
  ["beep", "Beep beep!"],
];
for (const [id, text] of fixed) add(id, text);

for (const [id, spec] of Object.entries(manifest.engines)) {
  add(`engine.${id}`, spec.name);
  if (spec.desc) add(`engine.${id}.desc`, spec.desc);
}
for (const [id, spec] of Object.entries(manifest.cars)) add(`car.${id}`, spec.name);
add("car.caboose", manifest.caboose.name);
for (const [id, spec] of Object.entries(manifest.horns)) add(`horn.${id}`, spec.name);
for (const [id, spec] of Object.entries(manifest.smokes)) add(`smoke.${id}`, spec.name);
for (const name of Object.keys(manifest.colors)) add(`color.${name}`, name.charAt(0).toUpperCase() + name.slice(1));
for (const name of manifest.wheels) add(`wheel.${name}`, `${name} wheels`);
for (const world of manifest.worlds) add(`world.${world.season}${world.night ? ".night" : ""}`, world.name);
for (const station of manifest.stations || []) add(`station.${station.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, station);
for (const [season, list] of Object.entries(manifest.animals || {})) {
  for (const animal of list) add(`animal.${season}.${animal[1].replace(/\s+/g, "-")}`, `${animal[1].charAt(0).toUpperCase()} is for ${animal[1]}.`);
}
for (const letter of Object.keys(manifest.letterNames)) {
  add(`letter.${letter}`, manifest.letterNames[letter]);
  add(`letter.find.${letter}`, `Can you find the letter ${letter}?`);
}

const out = [...lines.values()];
const file = path.join(process.cwd(), "tools/speech/lines.json");
fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`${out.length} lines`);
