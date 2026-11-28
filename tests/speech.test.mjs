import assert from "node:assert/strict";
import test from "node:test";
import { cleanSpeech, pickBestVoice, scoreVoice } from "../src/speech.js";

test("single letters are spoken as letter names", () => {
  assert.equal(cleanSpeech("T is for turkey"), "tee is for turkey");
  assert.equal(cleanSpeech("Find the letter D"), "Find the letter dee");
  assert.equal(cleanSpeech("A is for apple"), "ay is for apple");
  assert.equal(cleanSpeech("I like the train"), "I like the train");
});

test("enhanced voices outrank compact ones", () => {
  const voices = [
    { name: "Fred", lang: "en-US", localService: true },
    { name: "Samantha (Enhanced)", lang: "en-US", localService: true },
    { name: "Google US English", lang: "en-US", localService: false },
    { name: "Amelie", lang: "fr-FR", localService: true },
  ];
  assert.equal(scoreVoice(voices[3]), -1);
  assert.ok(scoreVoice(voices[1]) > scoreVoice(voices[2]));
  assert.ok(scoreVoice(voices[2]) > scoreVoice(voices[0]));
  const picked = pickBestVoice(voices);
  assert.equal(picked.voice.name, "Samantha (Enhanced)");
  const saved = pickBestVoice(voices, "Google US English");
  assert.equal(saved.voice.name, "Google US English");
});
