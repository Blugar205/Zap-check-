import assert from "node:assert/strict";
import test from "node:test";
import manifest from "../assets/manifest.json" with { type: "json" };

test("manifest carries the measured tables and every copied painting", () => {
  assert.equal(manifest.files.length, 124);
  assert.equal(manifest.lessons.types.length, 17);
  assert.equal(manifest.lessons.pools.length, 5);
  assert.equal(Object.keys(manifest.engArt).length, 10);
  assert.equal(Object.keys(manifest.legendArt).length, 9);
  assert.equal(Object.keys(manifest.carArt).length, 16);
  assert.equal(manifest.wheels.length, 6);
  assert.equal(Object.keys(manifest.smokes).length, 14);
  assert.equal(Object.keys(manifest.horns).length, 15);
  assert.equal(manifest.worlds.length, 5);
  assert.equal(manifest.engArt.puffer.roof.length, 48);
  assert.equal(manifest.layers.strips.track.near, 90);
  assert.equal(manifest.layers.crossfadePx, 320);
  assert.equal(manifest.scale.railLandscape, 0.64);
  assert.equal(manifest.scale.railPortrait, 0.66);
  assert.equal(manifest.save.key, "whistle-stop-academy-v1");
  assert.ok(manifest.carArt.box.mask.endsWith("_m.webp"));
  assert.ok(manifest.mountains.tunnel.spring);
});
