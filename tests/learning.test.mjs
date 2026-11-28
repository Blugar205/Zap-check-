import assert from "node:assert/strict";
import test from "node:test";
import { WORLD_POOLS, makeQuestion } from "../src/learning.js";
import { mulberry32 } from "../src/util.js";

const ALL = ["color", "count", "shape", "bigSmall", "cargo", "letter", "season", "number", "firstLetter", "moreLess", "letterPic", "pattern", "add", "nextNumber", "lowerLetter", "subtract", "rhyme"];

test("every world pool is drawn from the 17 spoken lessons", () => {
  const used = new Set(WORLD_POOLS.flat());
  assert.deepEqual([...used].sort(), [...ALL].sort());
  assert.equal(WORLD_POOLS[0][0], "color");
  assert.ok(WORLD_POOLS[4].includes("rhyme"));
  assert.ok(WORLD_POOLS[4].includes("subtract"));
});

test("a miss can be replaced with a different question of the same type", () => {
  const rng = mulberry32(4);
  const first = makeQuestion("color", 0, rng);
  const next = makeQuestion("color", 0, rng, first.textKey);
  assert.notEqual(next.textKey, first.textKey);
  assert.equal(next.type, "color");
  assert.equal(next.skill, "colors");
  const praise = first.choices.find((choice) => choice.ok).say;
  assert.match(praise, /^Yes! That car is /);
});

test("letter picture says the letter first and shows the big letter", () => {
  const rng = mulberry32(9);
  const question = makeQuestion("letterPic", 2, rng);
  assert.match(question.say, /^[A-Z] is for which picture\?/);
  assert.match(question.visual, /class="bigletter"/);
  const praise = question.choices.find((choice) => choice.ok).say;
  assert.match(praise, /^Yes! [A-Z] is for /);
});

test("each lesson type builds without throwing", () => {
  const rng = mulberry32(3);
  for (const type of ALL) {
    const world = Math.max(0, WORLD_POOLS.findIndex((pool) => pool.includes(type)));
    const question = makeQuestion(type, world, rng);
    assert.equal(question.type, type);
    assert.ok(question.say);
    if (type !== "cargo") assert.ok(question.choices.some((choice) => choice.ok));
  }
});
