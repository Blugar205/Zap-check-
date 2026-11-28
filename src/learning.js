import manifest from "../assets/manifest.json" with { type: "json" };
import { noteSkill, preferWeak } from "./adapt.js";

/** What each world asks. Word reading is not here. */
export const WORLD_POOLS = [
  ["color", "count", "shape", "bigSmall", "cargo", "letter", "season"],
  ["number", "letter", "firstLetter", "moreLess"],
  ["firstLetter", "letterPic", "pattern"],
  ["add", "nextNumber", "lowerLetter"],
  ["subtract", "rhyme", "nextNumber"],
];

export const SKILLS = {
  color: "colors",
  count: "counting",
  shape: "shapes",
  bigSmall: "sizes",
  cargo: "counting",
  letter: "letters",
  season: "seasons",
  number: "numbers",
  firstLetter: "phonics",
  moreLess: "sizes",
  letterPic: "phonics",
  pattern: "patterns",
  add: "math",
  nextNumber: "order",
  lowerLetter: "letters",
  subtract: "math",
  rhyme: "rhymes",
};

const COLORS = manifest.colors;
const COLOR_NAMES = Object.keys(COLORS);
const BANKS = manifest.lessons.banks;
const LETTERS = manifest.letterNames;

const PIC = {
  apple: "🍎", ball: "⚽", bear: "🐻", bee: "🐝", bell: "🔔", bird: "🐦", boat: "⛵", book: "📖",
  box: "📦", bus: "🚌", cake: "🎂", car: "🚗", cat: "🐱", chair: "🪑", corn: "🌽", cow: "🐮",
  dog: "🐶", duck: "🦆", egg: "🥚", fish: "🐟", fox: "🦊", frog: "🐸", goat: "🐐", hat: "🎩",
  hen: "🐔", horse: "🐴", house: "🏠", kite: "🪁", king: "🤴", leaf: "🍃", lion: "🦁", log: "🪵",
  moon: "🌙", mouse: "🐭", nut: "🥜", octopus: "🐙", pear: "🍐", pen: "🖊️", pig: "🐷", pizza: "🍕",
  queen: "👸", rabbit: "🐰", ring: "💍", shell: "🐚", snail: "🐌", snake: "🐍", spoon: "🥄",
  star: "⭐", sun: "☀️", train: "🚂", tree: "🌳", turtle: "🐢", umbrella: "☂️", van: "🚐",
  whale: "🐳", yarn: "🧶", zebra: "🦓", bat: "🦇", banana: "🍌",
};

const SHAPES = ["circle", "square", "triangle", "star", "heart", "rectangle"];
const SEASONS = ["spring", "summer", "fall", "winter"];
const SEASON_PIC = { spring: "🌷🐣", summer: "☀️🏖️", fall: "🍁🎃", winter: "⛄❄️" };
const SEASON_LINE = {
  spring: "Yes! It is spring. Flowers are growing.",
  summer: "Yes! It is summer. The sun is hot.",
  fall: "Yes! It is fall. The leaves are falling.",
  winter: "Yes! It is winter. Snow is falling.",
};
const LOWER_SETS = [["b", "d", "p", "q"], ["m", "n", "h", "u"], ["a", "e", "o", "c"], ["f", "t", "l", "i"], ["s", "z", "x", "k"], ["g", "j", "y", "q"]];

function ri(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
function shuffle(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function sample(rng, list, n) {
  return shuffle(rng, list).slice(0, n);
}
function cap(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
function letterOf(word) {
  return word.charAt(0).toUpperCase();
}

function shapeSVG(name, fill) {
  const a = `fill="${fill}" stroke="#1b2747" stroke-width="4" stroke-linejoin="round"`;
  let body = `<circle cx="50" cy="50" r="36" ${a}/>`;
  if (name === "square") body = `<rect x="14" y="14" width="72" height="72" rx="4" ${a}/>`;
  else if (name === "triangle") body = `<polygon points="50,10 92,86 8,86" ${a}/>`;
  else if (name === "star") {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 16 : 40;
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${(50 + Math.cos(ang) * r).toFixed(1)},${(52 + Math.sin(ang) * r).toFixed(1)}`);
    }
    body = `<polygon points="${pts.join(" ")}" ${a}/>`;
  } else if (name === "heart") body = `<path d="M50 84C14 58 10 32 30 22c12-6 20 4 20 12 0-8 8-18 20-12 20 10 16 36-20 62z" ${a}/>`;
  else if (name === "rectangle") body = `<rect x="8" y="28" width="84" height="42" rx="4" ${a}/>`;
  return `<svg class="shape" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
}

function carSVG(fill) {
  return `<svg class="carpic" viewBox="0 0 120 74" aria-hidden="true"><rect x="8" y="8" width="104" height="42" rx="6" fill="${fill}" stroke="#1b2747" stroke-width="4"/><rect x="46" y="16" width="28" height="26" rx="3" fill="rgba(0,0,0,.15)" stroke="#1b2747" stroke-width="3"/><rect x="6" y="48" width="108" height="8" rx="3" fill="#3a4152" stroke="#1b2747" stroke-width="3"/><circle cx="30" cy="62" r="8" fill="#39404f" stroke="#1b2747" stroke-width="3"/><circle cx="90" cy="62" r="8" fill="#39404f" stroke="#1b2747" stroke-width="3"/></svg>`;
}

function numeralChoices(rng, answer, lo, hi, count) {
  const set = new Set([answer]);
  let guard = 0;
  while (set.size < count && guard++ < 40) {
    const v = answer + ri(rng, -3, 3);
    if (v >= lo && v <= hi && v !== answer) set.add(v);
  }
  while (set.size < count) set.add(set.size + lo);
  return shuffle(rng, [...set]);
}

function choiceQuestion({ type, text, say, visual, choices, hint, cols, focus }) {
  return { type, skill: SKILLS[type], text, say, visual: visual || "", choices, hint: hint || "", cols: cols || 0, textKey: text, focus: focus || "" };
}

const GENERATORS = {
  color(world, rng) {
    const names = world === 0 ? ["red", "blue", "yellow", "green", "orange", "purple"] : COLOR_NAMES;
    const answer = pick(rng, names);
    const opts = shuffle(rng, [answer, ...sample(rng, names.filter((n) => n !== answer), 3)]);
    return choiceQuestion({
      type: "color",
      text: `Which car is ${answer}?`,
      say: `Which car is ${answer}?`,
      choices: opts.map((name) => ({
        car: { type: "box", color: name },
        html: "",
        ok: name === answer,
        say: name === answer ? `Yes! That car is ${name}!` : `That one is ${name}.`,
      })),
      hint: `Look for the ${answer} car.`,
    });
  },
  count(world, rng) {
    const hi = world === 0 ? 5 : 10;
    const n = ri(rng, 1, hi);
    const thing = pick(rng, BANKS.countables);
    const opts = numeralChoices(rng, n, 1, hi + 2, world === 0 ? 3 : 4);
    return choiceQuestion({
      type: "count",
      text: `How many ${thing[1]}?`,
      say: `How many ${thing[1]} can you count?`,
      visual: `<div class="seq">${thing[0].repeat(n)}</div>`,
      choices: opts.map((v) => ({
        html: `<b class="num">${v}</b>`,
        ok: v === n,
        say: v === n ? `Yes! ${n} ${thing[1]}!` : `That's ${v}.`,
      })),
      hint: `Count them. ${Array.from({ length: n }, (_, i) => i + 1).join(", ")}.`,
    });
  },
  number(world, rng) {
    const hi = world <= 1 ? 10 : 20;
    const n = ri(rng, 1, hi);
    return choiceQuestion({
      type: "number",
      text: `Find the number ${n}`,
      say: `Can you find the number ${n}?`,
      choices: numeralChoices(rng, n, 1, hi, 4).map((v) => ({
        html: `<b class="num">${v}</b>`,
        ok: v === n,
        say: v === n ? `Yes! That's ${n}!` : `That's ${v}.`,
      })),
    });
  },
  letter(world, rng, opts) {
    const pool = (world === 0 ? "ABCDEFGH" : "ABCDEFGHIJKLMNOPQRSTUVWXYZ").split("");
    const answer = preferWeak(rng, pool, opts && opts.weak);
    const shown = shuffle(rng, [answer, ...sample(rng, pool.filter((l) => l !== answer), 3)]);
    return choiceQuestion({
      type: "letter",
      text: `Find the letter ${answer}`,
      say: `Can you find the letter ${answer}?`,
      focus: answer,
      choices: shown.map((letter) => ({
        html: `<b class="let">${letter}</b>`,
        ok: letter === answer,
        say: letter === answer ? `Yes! That's the letter ${answer}!` : `That's the letter ${letter}.`,
      })),
    });
  },
  lowerLetter(_world, rng) {
    const set = pick(rng, LOWER_SETS);
    const answer = pick(rng, set);
    const big = answer.toUpperCase();
    return choiceQuestion({
      type: "lowerLetter",
      text: `Find the little ${big}`,
      say: `This is big ${big}. Find the little ${big}!`,
      focus: big,
      visual: `<span class="bigletter">${big}</span>`,
      choices: shuffle(rng, set).map((letter) => ({
        html: `<b class="let">${letter}</b>`,
        ok: letter === answer,
        say: letter === answer ? `Yes! Big ${big}, little ${big}!` : `That's little ${letter.toUpperCase()}.`,
      })),
    });
  },
  firstLetter(world, rng, opts) {
    const bank = (world <= 1 ? BANKS.firstEasy : BANKS.firstAll).filter((w) => PIC[w]);
    const weakWords = bank.filter((word) => (opts && opts.weak || []).includes(letterOf(word)));
    const word = weakWords.length && rng() < 0.72 ? pick(rng, weakWords) : pick(rng, bank);
    const answer = letterOf(word);
    const pool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").filter((l) => l !== answer);
    const shown = shuffle(rng, [answer, ...sample(rng, pool, world <= 1 ? 2 : 3)]);
    return choiceQuestion({
      type: "firstLetter",
      text: `What letter does ${word} start with?`,
      say: `Look. What letter does ${word} start with?`,
      focus: answer,
      visual: `<span class="bigpic">${PIC[word]}</span>`,
      choices: shown.map((letter) => ({
        html: `<b class="let">${letter}</b>`,
        ok: letter === answer,
        say: letter === answer ? `Yes! ${answer} is for ${word}!` : `That's the letter ${letter}.`,
      })),
      hint: `${answer} is for ${word}. Find the letter ${answer}.`,
    });
  },
  letterPic(world, rng) {
    const bank = world <= 2 ? BANKS.firstEasy : BANKS.firstAll;
    const words = bank.filter((w) => PIC[w]);
    const word = pick(rng, words);
    const answer = letterOf(word);
    const others = sample(rng, words.filter((w) => letterOf(w) !== answer), 3);
    const opts = shuffle(rng, [word, ...others]);
    return choiceQuestion({
      type: "letterPic",
      text: `Which one starts with ${answer}?`,
      say: `${answer} is for which picture?`,
      visual: `<span class="bigletter">${answer}</span>`,
      choices: opts.map((item) => ({
        html: `<span class="pic">${PIC[item]}</span>`,
        ok: item === word,
        say: item === word ? `Yes! ${answer} is for ${item}!` : `That's a ${item}. ${letterOf(item)} is for ${item}.`,
      })),
    });
  },
  shape(world, rng) {
    const names = world === 0 ? SHAPES.slice(0, 4) : SHAPES;
    const answer = pick(rng, names);
    const fills = shuffle(rng, ["#e53935", "#1e88e5", "#fdd835", "#43a047", "#8e24aa", "#fb8c00"]);
    const opts = shuffle(rng, [answer, ...sample(rng, names.filter((n) => n !== answer), 3)]);
    return choiceQuestion({
      type: "shape",
      text: `Find the ${answer}`,
      say: `Can you find the ${answer}?`,
      choices: opts.map((name, i) => ({
        html: shapeSVG(name, fills[i]),
        ok: name === answer,
        say: name === answer ? `Yes! That's a ${answer}!` : `That's a ${name}.`,
      })),
    });
  },
  bigSmall(_world, rng) {
    const animals = [["🐰", "bunny"], ["🐮", "cow"], ["🐤", "chick"], ["🐸", "frog"], ["🐶", "dog"]];
    const animal = pick(rng, animals);
    const big = rng() < 0.5;
    const sizes = shuffle(rng, [0, 1, 2, 3]);
    return choiceQuestion({
      type: "bigSmall",
      text: `Tap the ${big ? "biggest" : "smallest"} ${animal[1]}`,
      say: `Tap the ${big ? "biggest" : "smallest"} ${animal[1]}!`,
      choices: sizes.map((size) => ({
        html: `<span class="pic" style="font-size:${[28, 44, 60, 84][size]}px">${animal[0]}</span>`,
        ok: big ? size === 3 : size === 0,
        say: (big ? size === 3 : size === 0) ? `Yes! That's the ${big ? "biggest" : "smallest"}!` : "Look at the sizes.",
      })),
    });
  },
  moreLess(world, rng) {
    const thing = pick(rng, BANKS.countables);
    const hi = world <= 1 ? 5 : 8;
    let a = ri(rng, 1, hi);
    let b = ri(rng, 1, hi);
    while (a === b) b = ri(rng, 1, hi);
    const more = rng() < 0.6;
    const answer = more ? (a > b ? 0 : 1) : a < b ? 0 : 1;
    return choiceQuestion({
      type: "moreLess",
      text: `Which side has ${more ? "more" : "fewer"} ${thing[1]}?`,
      say: `Which side has ${more ? "more" : "fewer"} ${thing[1]}?`,
      cols: 2,
      choices: [a, b].map((n, i) => ({
        html: `<span class="grp">${thing[0].repeat(n)}</span>`,
        ok: i === answer,
        say: i === answer ? `Yes! ${Math.max(a, b)} is more than ${Math.min(a, b)}!` : `That side has ${n}.`,
      })),
    });
  },
  season(_world, rng) {
    const answer = pick(rng, SEASONS);
    return choiceQuestion({
      type: "season",
      text: `Which picture shows ${answer}?`,
      say: `Which picture shows ${answer}?`,
      choices: shuffle(rng, SEASONS).map((name) => ({
        html: `<span class="pic">${SEASON_PIC[name]}</span>`,
        ok: name === answer,
        say: name === answer ? SEASON_LINE[name] : `That one is ${name}.`,
      })),
    });
  },
  pattern(world, rng) {
    const colors = sample(rng, ["red", "blue", "yellow", "green", "purple", "orange"], 2);
    const pictures = sample(rng, ["🍎", "🚂", "⭐", "🐶", "🌸"], 2);
    const useColor = world <= 2 || rng() < 0.5;
    const items = useColor ? colors : pictures;
    const seq = [];
    while (seq.length < 6) seq.push(...items);
    const show = seq.slice(0, 5);
    const answer = seq[5];
    const draw = (item) => (useColor ? `<i class="dot" style="background:${COLORS[item]}"></i>` : `<span class="ci">${item}</span>`);
    return choiceQuestion({
      type: "pattern",
      text: "What comes next?",
      say: "Look at the pattern. What comes next?",
      visual: `<div class="seq">${show.map(draw).join("")}<span class="qmark">?</span></div>`,
      choices: shuffle(rng, items).map((item) => ({
        html: useColor ? `<i class="dot big" style="background:${COLORS[item]}"></i>` : `<span class="pic">${item}</span>`,
        ok: item === answer,
        say: item === answer ? "Yes! You found the pattern!" : "Look at the pattern again.",
      })),
    });
  },
  add(world, rng) {
    const max = world <= 3 ? 5 : 9;
    const a = ri(rng, 1, max - 1);
    const b = ri(rng, 1, max - a);
    const n = a + b;
    const thing = pick(rng, BANKS.countables);
    return choiceQuestion({
      type: "add",
      text: `${a} plus ${b}`,
      say: `${a} ${thing[1]} plus ${b} more. How many altogether?`,
      visual: `<div class="seq">${thing[0].repeat(a)}<span class="op">+</span>${thing[0].repeat(b)}</div>`,
      choices: numeralChoices(rng, n, 1, max + 2, 3).map((v) => ({
        html: `<b class="num">${v}</b>`,
        ok: v === n,
        say: v === n ? `Yes! ${a} plus ${b} is ${n}!` : `That's ${v}.`,
      })),
      hint: `${a} plus ${b} is ${n}.`,
    });
  },
  subtract(_world, rng) {
    const a = ri(rng, 3, 7);
    const b = ri(rng, 1, Math.min(3, a - 1));
    const n = a - b;
    const birds = Array.from({ length: a }, (_, i) => `<span class="ci${i >= n ? " gone" : ""}">🐦</span>`).join("");
    return choiceQuestion({
      type: "subtract",
      text: `${a} birds, ${b} fly away`,
      say: `There are ${a} birds. ${b} fly away. How many are left?`,
      visual: `<div class="seq">${birds}</div>`,
      choices: numeralChoices(rng, n, 0, 7, 3).map((v) => ({
        html: `<b class="num">${v}</b>`,
        ok: v === n,
        say: v === n ? `Yes! ${a} take away ${b} is ${n}!` : `That's ${v}.`,
      })),
      hint: `Count the birds that are left. ${n}.`,
    });
  },
  nextNumber(world, rng) {
    const hi = world <= 3 ? 10 : 15;
    const start = ri(rng, 1, hi - 3);
    const answer = start + 3;
    return choiceQuestion({
      type: "nextNumber",
      text: `What comes after ${start + 2}?`,
      say: `${start}, ${start + 1}, ${start + 2}. What number comes next?`,
      visual: `<div class="seq"><span class="ncard">${start}</span><span class="ncard">${start + 1}</span><span class="ncard">${start + 2}</span><span class="qmark">?</span></div>`,
      choices: numeralChoices(rng, answer, 1, hi + 2, 3).map((v) => ({
        html: `<b class="num">${v}</b>`,
        ok: v === answer,
        say: v === answer ? `Yes! ${start}, ${start + 1}, ${start + 2}, ${answer}!` : `That's ${v}.`,
      })),
    });
  },
  rhyme(_world, rng) {
    const set = pick(rng, BANKS.rhymes);
    const pair = sample(rng, set, 2);
    const word = pair[0];
    const answer = pair[1];
    const others = sample(rng, BANKS.rhymes.filter((row) => row !== set).flat().filter((w) => PIC[w] && w !== answer), 2);
    const opts = shuffle(rng, [answer, ...others]).filter((w) => PIC[w]);
    return choiceQuestion({
      type: "rhyme",
      text: `What rhymes with ${word}?`,
      say: `${cap(word)}. What rhymes with ${word}?`,
      visual: `<span class="bigpic">${PIC[word] || "⭐"}</span>`,
      choices: opts.map((item) => ({
        html: `<span class="pic">${PIC[item]}</span>`,
        ok: item === answer,
        say: item === answer ? `Yes! ${word} and ${answer} rhyme!` : `${cap(item)}. ${cap(word)}, ${item}. No rhyme.`,
      })),
    });
  },
  cargo(world, rng) {
    const thing = pick(rng, BANKS.cargo);
    const hi = world === 0 ? 5 : 8;
    const n = ri(rng, 1, hi);
    return {
      type: "cargo",
      skill: SKILLS.cargo,
      text: `Load ${n} ${thing[1]}`,
      say: `Load ${n} ${thing[1]} onto the train. Tap them!`,
      visual: "",
      choices: [],
      hint: `Keep tapping until you have ${n}.`,
      textKey: `cargo-${thing[1]}-${n}`,
      cargo: { emoji: thing[0], name: thing[1], need: n, pile: n + Math.min(4, 8 - n) },
    };
  },
};

export function worldIndexFor(type) {
  return Math.max(0, WORLD_POOLS.findIndex((pool) => pool.includes(type)));
}

/**
 * A fresh question. Pass avoidText to force a different prompt of the same type.
 */
export function makeQuestion(type, worldIndex, rng, avoidText, opts) {
  const build = GENERATORS[type] || GENERATORS.color;
  let question = build(worldIndex, rng, opts);
  let guard = 0;
  while (avoidText && question.textKey === avoidText && guard++ < 8) question = build(worldIndex, rng, opts);
  question.type = type;
  question.skill = SKILLS[type] || question.skill;
  return question;
}

export function stationType(worldIndex, stationNumber) {
  const pool = WORLD_POOLS[worldIndex] || WORLD_POOLS[0];
  return pool[stationNumber % pool.length];
}

export function letterName(letter) {
  return LETTERS[letter] || letter;
}

export function recordAnswer(save, skill, firstTry, letter) {
  const stats = noteSkill(save.stats[skill], firstTry, letter);
  save.stats[skill] = stats;
  return stats;
}
