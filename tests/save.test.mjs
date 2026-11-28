import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { SAVE_KEY, SAVE_VERSION, defaultSave, loadSave, migrate } from "../src/save.js";

const oldSave = JSON.parse(fs.readFileSync(new URL("./fixtures/old-save.json", import.meta.url), "utf8"));

test("migrates a realistic v1 save", () => {
  const next = migrate(oldSave);
  assert.equal(next.version, SAVE_VERSION);
  assert.equal(next.tickets, 137);
  assert.deepEqual(next.stars, { 0: 3, 1: 2, 2: 1, 4: 3 });
  assert.equal(next.unlocked, 6);
  assert.equal(next.name, "Sam");
  assert.equal(next.voice, true);
  assert.equal(next.sound, false);
  assert.equal(next.voiceName, "Samantha (Enhanced)");
  assert.equal(next.engine, "mountain");
  assert.deepEqual(next.engines.puffer, { color: "red", shine: 2 });
  assert.deepEqual(next.engines.tank, { color: "blue", shine: 1 });
  assert.deepEqual(next.engines.mountain, { color: "green", shine: 3 });
  assert.deepEqual(next.cars[0], { type: "box", color: "yellow", shine: 2, wheel: "gold" });
  assert.deepEqual(next.cars[1], { type: "coach", color: "green", shine: 0, wheel: "" });
  assert.deepEqual(next.depot[0], { type: "fruit", color: "red", shine: 1, wheel: "red" });
  assert.deepEqual(next.caboose, { on: true, color: "red", shine: 2, wheel: "gold" });
  assert.deepEqual(next.horns, ["auto", "classic", "tootoot", "duck"]);
  assert.equal(next.horn, "duck");
  assert.deepEqual(next.smokes, ["plain", "rainbow", "hearts"]);
  assert.equal(next.smoke, "rainbow");
  assert.deepEqual(next.stats.colors, { firstTry: 8, attempts: 10, streak: 0, missStreak: 0, band: 0, weak: [] });
  assert.deepEqual(next.stats.letters, { firstTry: 3, attempts: 7, streak: 0, missStreak: 0, band: 0, weak: [] });
  assert.equal(next.seen, 4);
});

test("migration is stable when run again", () => {
  const once = migrate(oldSave);
  const twice = migrate(once);
  assert.deepEqual(twice, once);
});

test("a missing save becomes the starter train", () => {
  const next = migrate(null);
  assert.equal(next.tickets, 25);
  assert.equal(next.engine, "puffer");
  assert.equal(next.name, "");
  assert.equal(next.caboose, null);
  assert.deepEqual(next.cars[0], defaultSave().cars[0]);
});

test("loadSave writes the migrated save under the same key", () => {
  const mem = new Map();
  const storage = {
    getItem: (key) => (mem.has(key) ? mem.get(key) : null),
    setItem: (key, value) => mem.set(key, value),
  };
  storage.setItem(SAVE_KEY, JSON.stringify(oldSave));
  const loaded = loadSave(storage);
  assert.equal(loaded.engine, "mountain");
  assert.equal(loaded.tickets, 137);
  const stored = JSON.parse(storage.getItem(SAVE_KEY));
  assert.equal(stored.version, 2);
  assert.equal(stored.engines.mountain.shine, 3);
  assert.equal(stored.locos, undefined);
});
