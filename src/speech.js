import manifest from "../assets/manifest.json" with { type: "json" };

const LETTERS = manifest.letterNames;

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

let chosen = null;
let listening = false;

function choose(savedName) {
  if (!window.speechSynthesis) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;
  chosen = pickBestVoice(voices, savedName).voice;
}

export function speak(text, save) {
  if (!text || (save && save.voice === false) || !window.speechSynthesis) return;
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
