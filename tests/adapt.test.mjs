import test from "node:test";
import assert from "node:assert/strict";
import { noteSkill, preferWeak } from "../src/adapt.js";
import { makePreview } from "../src/screens/grownups.js";
import { defaultSave, writeSave } from "../src/save.js";
import { numberParts, ticketParts } from "../src/speech.js";

test("four first tries step a skill up, and two misses step it down", () => {
  let stats = null;
  for (let i = 0; i < 4; i++) stats = noteSkill(stats, true);
  assert.equal(stats.band, 1);
  assert.equal(stats.streak, 0);
  stats = noteSkill(stats, false, "D");
  stats = noteSkill(stats, false, "B");
  assert.equal(stats.band, 0);
  assert.deepEqual(stats.weak, ["D", "B"]);
  stats = noteSkill(stats, true, "D");
  assert.deepEqual(stats.weak, ["B"]);
});

test("a missed letter is asked again more often", () => {
  const rng = () => 0.1;
  const pool = ["A", "B", "C", "D"];
  assert.equal(preferWeak(rng, pool, ["D"]), "D");
});

test("preview mode never writes the save", () => {
  const real = defaultSave();
  real.tickets = 40;
  real.name = "Sam";
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, value),
  };
  writeSave(real, storage);
  const before = storage.getItem("whistle-stop-academy-v1");
  const preview = makePreview(real);
  preview.tickets = 1;
  writeSave(preview, storage);
  assert.equal(storage.getItem("whistle-stop-academy-v1"), before);
  assert.equal(preview.preview, true);
  assert.equal(preview.unlocked, 20);
  assert.equal(preview.engines.lava.color, "legend");
});

test("ticket counts up to 9999 are built from short number clips", () => {
  assert.deepEqual(numberParts(137).map((part) => part.text), ["one", "hundred", "thirty", "seven"]);
  assert.deepEqual(numberParts(9999).map((part) => part.id), ["num.9", "num.thousand", "num.9", "num.hundred", "num.90", "num.9"]);
  const tickets = ticketParts(1);
  assert.equal(tickets[0].id, "ticket.you-have");
  assert.equal(tickets.at(-1).id, "ticket.one");
  assert.equal(ticketParts(24).at(-1).id, "ticket.many");
});
