/* Run with `node --test policy/test/`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const jsDir = join(here, "..", "js");

function load(file, extra = {}) {
  const source = readFileSync(join(jsDir, file), "utf8");
  const win = { ...extra };
  new Function("window", source)(win);
  return win;
}

const { PrivacyPolicy } = load("policy.js");

test("policy scan flags data sale language", () => {
  const r = PrivacyPolicy.analyse(
    "We may sell your personal information to third parties for marketing."
  );
  assert.equal(r.band, "danger");
  assert.ok(r.hits.some((h) => h.id === "sale"));
});

test("empty policy returns guidance", () => {
  const r = PrivacyPolicy.analyse("   ");
  assert.equal(r.hits.length, 0);
  assert.match(r.summary, /Paste/);
});

test("clean short text stays low risk when no patterns match", () => {
  const r = PrivacyPolicy.analyse(
    "We collect your email to reply to support tickets and delete it after thirty days."
  );
  assert.equal(r.hits.length, 0);
  assert.equal(r.band, "ok");
});

test("negated sale language is not flagged", () => {
  const r = PrivacyPolicy.analyse(
    "We do not sell your personal information to anyone under any circumstances."
  );
  assert.ok(!r.hits.some((h) => h.id === "sale"));
});

test("oversized policy input is truncated", () => {
  const r = PrivacyPolicy.analyse("word ".repeat(PrivacyPolicy.MAX_INPUT));
  assert.match(r.summary, /truncat/i);
  assert.equal(r.truncated, true);
});

test("sample policy trips danger band and data sale hit", () => {
  const r = PrivacyPolicy.analyse(PrivacyPolicy.SAMPLE);
  assert.equal(r.band, "danger");
  assert.ok(r.hits.some((h) => h.id === "sale"));
});
