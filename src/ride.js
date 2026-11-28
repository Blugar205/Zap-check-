import { makeQuestion, recordAnswer, SKILLS, stationType } from "./learning.js";
import { writeSave } from "./save.js";
import { mulberry32 } from "./util.js";
import { buildWorld } from "./world.js";

export function createRide(index, rngSeed = index * 7919 + 11) {
  const world = buildWorld(index);
  world.stations.forEach((station, i) => {
    if (!station.end && !station.pickup) station.type = stationType(world.worldIndex, i);
  });
  return {
    ...world,
    x: 180,
    v: 0,
    dist: 0,
    state: "ready",
    power: 0,
    throttle: 1,
    userStop: false,
    firstTry: 0,
    earned: 0,
    starCount: 0,
    rng: mulberry32(rngSeed),
    question: null,
    tries: 0,
    asked: 0,
    bits: [],
    floats: [],
  };
}

export function stepWorld(ride, dt, time) {
  if (!ride) return;
  for (const tree of ride.trees || []) if (tree.shake > 0) tree.shake = Math.max(0, tree.shake - dt);
  for (const bit of ride.bits) {
    bit.x += bit.vx * dt;
    bit.y += bit.vy * dt;
    bit.vy += 90 * dt;
    bit.life -= dt;
  }
  ride.bits = ride.bits.filter((bit) => bit.life > 0);
  ride.floats = ride.floats.filter((item) => item.until > time);
}

export function powerMultiplier(power) {
  return 1 + 0.14 * Math.max(0, Math.min(5, power || 0));
}

/**
 * Middle-notch speed with the lamps dark, in world pixels per second.
 * The old live ride cruised at 210. This is about 72% of that.
 * Turtle, regular, and rabbit keep the old notch shape.
 */
export const CRUISE = 152;
export const THROTTLE = [0.62, 1, 1.42];

/** Longest step one frame may take. A slow phone still covers the right ground, and a hidden tab cannot skip the ride. */
export const MAX_STEP = 0.25;

export function topSpeed() {
  return CRUISE * powerMultiplier(5) * THROTTLE[2];
}

function lessonStop(ride) {
  return ride.stations.find((item) => !item.done && !item.end && !item.pickup);
}

/**
 * Move the train. It stays put until GO, and it stops at each station.
 * Returns { arrived } when a station is reached this step.
 */
export function updateRide(ride, dt) {
  if (!ride || ride.state !== "run" || ride.userStop) {
    if (ride) ride.v = 0;
    return null;
  }
  const next = ride.stations.find((station) => !station.done);
  const speed = CRUISE * powerMultiplier(ride.power) * (THROTTLE[ride.throttle] || 1);
  ride.v += (speed - ride.v) * Math.min(1, dt * 1.6);
  if (!next) {
    ride.state = "done";
    ride.v = 0;
    return null;
  }
  const step = ride.v * dt;
  let arrived = null;
  if (ride.x + step >= next.x) {
    const delta = next.x - ride.x;
    ride.x = next.x;
    ride.dist += delta;
    ride.v = 0;
    if (next.end) {
      next.done = true;
      ride.state = "done";
    } else if (next.pickup) ride.state = "halt";
    else ride.state = "question";
    arrived = next;
  } else {
    ride.x += step;
    ride.dist += step;
  }
  return arrived ? { arrived } : null;
}

function skillOpts(save, type) {
  const skill = SKILLS[type];
  const stat = (save && save.stats && save.stats[skill]) || {};
  return { weak: stat.weak || [], band: stat.band || 0 };
}

export function openQuestion(ride, save) {
  const station = lessonStop(ride);
  if (!station) return null;
  const question = makeQuestion(station.type, ride.worldIndex, ride.rng, null, skillOpts(save, station.type));
  ride.question = question;
  ride.tries = 0;
  ride.state = "question";
  return question;
}

export function replaceQuestion(ride) {
  const station = lessonStop(ride);
  if (!station || !ride.question) return null;
  const question = makeQuestion(station.type, ride.worldIndex, ride.rng, ride.question.textKey, skillOpts(ride.save, station.type));
  question.type = station.type;
  ride.question = question;
  return question;
}

export function solveQuestion(ride, save, { firstTry }) {
  const station = lessonStop(ride);
  const question = ride.question;
  if (!station || !question) return null;
  ride.save = save;
  recordAnswer(save, question.skill, firstTry, question.focus);
  const tickets = firstTry ? 3 : 1;
  save.tickets = Math.min(9999, save.tickets + tickets);
  ride.earned += tickets;
  if (firstTry) {
    ride.firstTry += 1;
    ride.power = Math.min(5, ride.power + 1);
  }
  station.done = true;
  ride.question = null;
  ride.state = "run";
  ride.userStop = false;
  writeSave(save);
  return { tickets, power: ride.power, firstTry };
}

export function collectStar(ride, save, star) {
  if (!star || star.got) return false;
  star.got = true;
  ride.starCount += 1;
  ride.earned += 1;
  save.tickets = Math.min(9999, save.tickets + 1);
  writeSave(save);
  return true;
}

export function finishRide(ride, save) {
  const asked = ride.stations.filter((station) => !station.end && !station.pickup).length;
  const stars = ride.firstTry === asked ? 3 : ride.firstTry >= Math.ceil(asked / 2) ? 2 : 1;
  const key = String(ride.index);
  const firstClear = !save.stars[key];
  save.stars[key] = Math.max(save.stars[key] || 0, stars);
  if (ride.index === save.unlocked && save.unlocked < 20) save.unlocked += 1;
  const bonus = firstClear ? 10 : 5;
  save.tickets = Math.min(9999, save.tickets + bonus);
  ride.earned += bonus;
  writeSave(save);
  return { stars, bonus, earned: ride.earned, starCount: ride.starCount, firstTry: ride.firstTry, asked, unlocked: save.unlocked };
}

export function noteCollected(ride, save, count) {
  ride.starCount += count;
  ride.earned += count;
  save.tickets = Math.min(9999, save.tickets + count);
  writeSave(save);
}
