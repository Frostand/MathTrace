import assert from "node:assert/strict";
import test from "node:test";
import { createSeedState } from "../app/lib/seed";
import { exportAppState, importAppState } from "../app/lib/persistence";

test("local data export and import round-trip every entity collection", () => {
  const state = createSeedState("2026-07-29T12:00:00.000Z");
  const restored = importAppState(exportAppState(state));
  assert.deepEqual(restored.settings, state.settings);
  assert.equal(restored.studyDays.length, state.studyDays.length);
  assert.equal(restored.curriculumUnits.length, state.curriculumUnits.length);
  assert.equal(restored.problems.length, state.problems.length);
  assert.equal(restored.attempts.length, state.attempts.length);
  assert.equal(restored.reviews.length, state.reviews.length);
});

test("invalid imports are rejected before replacing local data", () => {
  assert.throws(() => importAppState('{"version":1,"settings":{}}'), /valid MathTrace AMC export/);
});
