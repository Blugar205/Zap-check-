import assert from "node:assert/strict";
import test from "node:test";
import { CRUISE, MAX_STEP, THROTTLE, createRide, powerMultiplier, updateRide } from "../src/ride.js";

const ORIGINAL_CRUISE = 210;

test("regular cruise is about 72 percent of the old live speed", () => {
  const cruise = CRUISE * THROTTLE[1] * powerMultiplier(0);
  assert.ok(cruise >= ORIGINAL_CRUISE * 0.7, `cruise ${cruise} is under 70 percent`);
  assert.ok(cruise <= ORIGINAL_CRUISE * 0.75, `cruise ${cruise} is over 75 percent`);
});

test("each power lamp adds 14 percent", () => {
  assert.equal(powerMultiplier(0), 1);
  assert.ok(Math.abs(powerMultiplier(1) - 1.14) < 1e-9);
  assert.ok(Math.abs(powerMultiplier(3) - 1.42) < 1e-9);
  assert.ok(Math.abs(powerMultiplier(5) - 1.7) < 1e-9);
});

test("a slow frame covers the same ground per second as a fast one", () => {
  function coast(dt, frames) {
    const ride = createRide(0);
    ride.state = "run";
    ride.userStop = false;
    ride.v = CRUISE * THROTTLE[1];
    const start = ride.x;
    for (let i = 0; i < frames; i += 1) updateRide(ride, dt);
    return (ride.x - start) / (frames * dt);
  }
  const fast = coast(1 / 60, 40);
  const slow = coast(MAX_STEP, 6);
  assert.ok(fast > 140, `fast pace ${fast}`);
  assert.ok(Math.abs(fast - slow) / fast < 0.04, `${fast} vs ${slow}`);
});
