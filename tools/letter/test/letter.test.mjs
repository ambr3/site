/* Run with `node --test tools/letter/test/`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "js", "letter.js"), "utf8");
const win = {};
new Function("window", source)(win);
const { LetterGuess } = win;

const HUMAN = [
  "Right. The appointment got moved and nobody told me until I was already on the bus.",
  "I waited forty minutes in the rain. Then the receptionist said the doctor had gone home.",
  "I am not doing that again next week. If they want me in, they can ring before 9.",
  "Also the cat was sick on the rug. I'll sort the rug. Don't buy another one.",
  "Thursday is still a mess because the boiler keeps cutting out after ten."
].join(" ");

test("try sample is the maple street library letter", () => {
  assert.match(LetterGuess.SAMPLE, /Maple Street Public Library/);
  assert.match(LetterGuess.SAMPLE, /Community Council/);
  assert.doesNotMatch(LetterGuess.SAMPLE, /finds you well/i);
});

test("empty letter asks for text", () => {
  const r = LetterGuess.analyse("  ");
  assert.equal(r.percent, null);
  assert.match(r.summary, /Paste/);
});

test("short note refuses a percentage", () => {
  const r = LetterGuess.analyse("Hi mum, the boiler packed up. Love, Sam.");
  assert.equal(r.percent, null);
  assert.match(r.summary, /Too short/);
});

test("stock letter scores higher than a plain note", () => {
  const ai = LetterGuess.analyse(LetterGuess.SAMPLE);
  const human = LetterGuess.analyse(HUMAN);
  assert.ok(ai.percent >= 65, "sample should read high, got " + ai.percent);
  assert.ok(human.percent < 35, "plain note should read low, got " + human.percent);
  assert.ok(ai.percent > human.percent);
});

test("does not claim a verdict in the summary", () => {
  const r = LetterGuess.analyse(LetterGuess.SAMPLE);
  assert.match(r.summary, /guess|person can write/i);
  assert.doesNotMatch(r.summary, /definitely|proof that/i);
});

test("formal AI proposal letter reads high with named signals", () => {
  const r = LetterGuess.analyse(LetterGuess.SAMPLE);
  assert.ok(r.percent >= 35, "library letter should not read low, got " + r.percent);
  assert.ok(r.hits.length >= 4, "should name several style signals");
  assert.match(r.summary, /guess|person can write/i);
});
