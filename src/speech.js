import manifest from "../assets/manifest.json" with { type: "json" };

const LETTERS = manifest.letterNames;
const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

export function countWord(n) {
  const value = Math.max(0, Math.round(n || 0));
  if (value < COUNT_WORDS.length) return COUNT_WORDS[value];
  return String(value);
}

/** Prefer Enhanced / Premium / Natural English voices, US first. */
export function scoreVoice(voice) {
  const name = voice.name || "";
  const lang = voice.lang || "";
  if (!/^en/i.test(lang)) return -1;
  let score = 0;
  if (/^en[-_]US/i.test(lang)) score += 30;
  else if (/^en[-_](GB|AU|CA|IE|NZ)/i.test(lang)) score += 18;
  else score += 10;
  if (/natural|neural|enhanced|premium|online|\(Natural\)/i.test(name)) score += 60;
  if (/Google US English/i.test(name)) score += 45;
  if (/Samantha|Ava|Zoe|Allison|Nicky|Joelle|Evan|Tom/i.test(name)) score += 35;
  if (/Aria|Jenny|Michelle|Ana|Emma|Sara|Sonia|Libby|Natasha|Clara|Jane|Nancy|Amber|Ashley/i.test(name)) score += 32;
  if (/compact|espeak|eSpeak|Zira|David|Mark|Fred|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Jester|Organ|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Kathy/i.test(name)) score -= 50;
  if (voice.localService && !/natural|neural|enhanced|premium/i.test(name)) score -= 4;
  return score;
}

export function pickBestVoice(voices, savedName) {
  const ranked = (voices || [])
    .map((voice) => ({ voice, score: scoreVoice(voice) }))
    .filter((row) => row.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.voice);
  if (savedName) {
    const saved = ranked.find((voice) => voice.name === savedName);
    if (saved) return { voice: saved, list: ranked };
  }
  return { voice: ranked[0] || null, list: ranked };
}

/**
 * Say single letters as letter names ("dee", "ay"). A and I stay words
 * unless the line is naming a letter.
 */
export function cleanSpeech(text) {
  return String(text)
    .replace(/\.\.\./g, ", ")
    .replace(/\b([A-Z])\b(?!')/g, (match, letter, offset, source) => {
      const before = source.slice(Math.max(0, offset - 8), offset);
      const after = source.slice(offset + 1, offset + 8);
      const teaching = /letter $/i.test(before) || /^ is\b/.test(after);
      if ((letter === "A" || letter === "I") && !teaching) return letter;
      return LETTERS[letter] || match;
    })
    .replace(/\b([A-Z]{2,})\b/g, (word) => (word === "GO" || word === "STOP" ? word.toLowerCase() : word.charAt(0) + word.slice(1).toLowerCase()))
    .replace(/!+/g, "!")
    .replace(/\s+/g, " ")
    .trim();
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** Break 0..9999 into short clips so each count can be recorded once. */
export function numberParts(value) {
  const parts = [];
  const push = (id, text) => parts.push({ id, text });
  const walk = (num) => {
    if (num >= 1000) {
      walk(Math.floor(num / 1000));
      push("num.thousand", "thousand");
      if (num % 1000) walk(num % 1000);
      return;
    }
    if (num >= 100) {
      push(`num.${Math.floor(num / 100)}`, ONES[Math.floor(num / 100)]);
      push("num.hundred", "hundred");
      if (num % 100) walk(num % 100);
      return;
    }
    if (num < 20) push(`num.${num}`, ONES[num]);
    else {
      push(`num.${Math.floor(num / 10) * 10}`, TENS[Math.floor(num / 10)]);
      if (num % 10) push(`num.${num % 10}`, ONES[num % 10]);
    }
  };
  walk(Math.max(0, Math.min(9999, Math.round(value))));
  return parts;
}

export function ticketParts(count) {
  const n = Math.max(0, Math.min(9999, Math.round(count)));
  return [
    { id: "ticket.you-have", text: "You have" },
    ...numberParts(n),
    { id: n === 1 ? "ticket.one" : "ticket.many", text: n === 1 ? "ticket" : "tickets" },
  ];
}

let chosen = null;
let listening = false;
const voiceHave = new Set();
let voiceIndexLoaded = false;

export function loadVoiceIndex() {
  if (voiceIndexLoaded || typeof fetch !== "function") return Promise.resolve(voiceHave);
  voiceIndexLoaded = true;
  return fetch("assets/voice/index.json")
    .then((res) => (res.ok ? res.json() : []))
    .then((list) => {
      if (Array.isArray(list)) for (const id of list) voiceHave.add(id);
      return voiceHave;
    })
    .catch(() => voiceHave);
}

function playClip(id) {
  return new Promise((resolve, reject) => {
    const audio = new Audio(`assets/voice/${id}.mp3`);
    audio.onended = () => resolve(true);
    audio.onerror = () => reject(new Error("missing"));
    audio.play().catch(reject);
  });
}

async function playParts(parts) {
  for (const part of parts) {
    if (!voiceHave.has(part.id)) return false;
    try {
      await playClip(part.id);
    } catch {
      return false;
    }
  }
  return true;
}

function choose(savedName) {
  if (!window.speechSynthesis) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;
  chosen = pickBestVoice(voices, savedName).voice;
}

function speakSynthesis(text, save) {
  if (!text || !window.speechSynthesis) return;
  try {
    if (!listening) {
      listening = true;
      window.speechSynthesis.addEventListener("voiceschanged", () => choose(save && save.voiceName));
    }
    choose(save && save.voiceName);
    const utter = new SpeechSynthesisUtterance(cleanSpeech(text));
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang;
    } else utter.lang = "en-US";
    utter.rate = 0.92;
    utter.pitch = 1;
    utter.volume = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  } catch {
    /* this device has no working speech engine */
  }
}

/** Say a line. Recorded clips play when assets/voice/index.json lists their ids. */
export function speak(text, save, id) {
  if (!text || (save && save.voice === false)) return;
  if (id && voiceHave.has(id)) {
    playClip(id).catch(() => speakSynthesis(text, save));
    return;
  }
  speakSynthesis(text, save);
}

export function speakParts(parts, save) {
  if (!parts || !parts.length || (save && save.voice === false)) return;
  const text = parts.map((part) => part.text).join(" ");
  if (parts.every((part) => voiceHave.has(part.id))) {
    playParts(parts).then((ok) => {
      if (!ok) speakSynthesis(text, save);
    });
    return;
  }
  speakSynthesis(text, save);
}
