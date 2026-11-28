import manifest from "../assets/manifest.json" with { type: "json" };
import { makeQuestion, recordAnswer, stationType } from "./learning.js";
import { writeSave } from "./save.js";
import { mulberry32 } from "./util.js";
import { rideInfo } from "./world.js";

export function questionCount(index) {
  return index % 4 < 2 ? 2 : 3;
}

export function createRide(index, rngSeed = index * 7919 + 11) {
  const info = rideInfo(index);
  const n = questionCount(index);
  const stations = [];
  let x = 640;
  for (let i = 0; i < n; i++) {
    const name = manifest.stations[(index * 3 + i) % manifest.stations.length];
    stations.push({ x, name, done: false, end: false, type: stationType(info.worldIndex, i) });
    x += 980;
  }
  stations.push({ x: x + 200, name: "End of the Line", done: false, end: true });
  const stars = [];
  for (let s = 420; s < stations[stations.length - 1].x; s += 460) {
    stars.push({ x: s + ((s * 13) % 80), h: 100 + (s % 50), got: false, id: s });
  }
  return {
    ...info,
    stations,
    stars,
    length: stations[stations.length - 1].x + 500,
    x: 220,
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
  };
}

export function powerMultiplier(power) {
  return 1 + 0.14 * Math.max(0, Math.min(5, power || 0));
}

const THROTTLE = [0.62, 1, 1.42];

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
  const speed = 150 * powerMultiplier(ride.power) * THROTTLE[ride.throttle] || 0;
  ride.v = speed;
  if (!next) {
    ride.state = "done";
    ride.v = 0;
    return null;
  }
  const step = speed * dt;
  let arrived = null;
  if (ride.x + step >= next.x) {
    const delta = next.x - ride.x;
    ride.x = next.x;
    ride.dist += delta;
    ride.v = 0;
    if (next.end) {
      next.done = true;
      ride.state = "done";
    } else ride.state = "question";
    arrived = next;
  } else {
    ride.x += step;
    ride.dist += step;
  }
  let collected = 0;
  for (const star of ride.stars) {
    if (!star.got && star.x <= ride.x + 30) {
      star.got = true;
      collected += 1;
    }
  }
  if (arrived) return collected ? { arrived, collected } : { arrived };
  return collected ? { collected } : null;
}

export function openQuestion(ride) {
  const station = ride.stations.find((item) => !item.done && !item.end);
  if (!station) return null;
  const question = makeQuestion(station.type, ride.worldIndex, ride.rng);
  ride.question = question;
  ride.tries = 0;
  ride.state = "question";
  return question;
}

export function replaceQuestion(ride) {
  const station = ride.stations.find((item) => !item.done && !item.end);
  if (!station || !ride.question) return null;
  const question = makeQuestion(station.type, ride.worldIndex, ride.rng, ride.question.textKey);
  question.type = station.type;
  ride.question = question;
  return question;
}

export function solveQuestion(ride, save, { firstTry }) {
  const station = ride.stations.find((item) => !item.done && !item.end);
  const question = ride.question;
  if (!station || !question) return null;
  recordAnswer(save, question.skill, firstTry);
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
  const asked = ride.stations.filter((station) => !station.end).length;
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
