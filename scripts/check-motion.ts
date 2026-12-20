import { strict as assert } from "node:assert";
import { evalField, motionPhase } from "../registry/stateform/engine/fields";
import { STATEFORM_STATES, type StateformState } from "../registry/stateform/engine/types";

function energy(state: StateformState, seconds: number, x = 0, y = 0) {
  return evalField(state, x, y, motionPhase(state, seconds)).e;
}

// Sample the clock across several cycles, including a low-density grid's
// outer corners. Holds are intentional, negative time steps are not.
for (const state of STATEFORM_STATES) {
  let previous = 0;
  for (let frame = 0; frame <= 600; frame++) {
    const phase = motionPhase(state, frame / 60);
    assert.ok(phase >= previous - 1e-10, `${state} ran backwards at frame ${frame}`);
    previous = phase;
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      for (const y of [-1, -0.5, 0, 0.5, 1]) {
        const { e, rx, rot } = evalField(state, x, y, phase);
        assert.ok(e >= 0 && e <= 1 && rx >= 0.12 && rx <= 0.5 && Number.isFinite(rot), state);
      }
    }
  }
}

// A plan accumulates. A keystroke advances only the active line.
const plan = (t: number) => [-0.75, 0, 0.75].map((y) => energy("planning", t, 0, y));
assert.deepEqual(
  [0.5, 1.1, 1.8].map((t) => plan(t).filter((e) => e > 0.5).length),
  [1, 2, 3],
);
assert.deepEqual(plan(0.4), plan(0.58));
assert.ok(energy("coding", 0.36, 0.21, -0.8) > energy("coding", 0.17, 0.21, -0.8));
assert.equal(energy("coding", 0.36, 0, 0), energy("coding", 0.17, 0, 0));

// Follow a request to the other endpoint, through the wait and back.
const port = (t: number, x: number) => energy("tool-calling", t, x);
assert.ok(port(0, -0.64) > port(0, 0.64));
assert.ok(port(0.51, 0) > port(0.51, -0.64));
assert.ok(port(0.9, 0.64) > port(0.9, -0.64));
assert.equal(port(0.9, 0.64), port(1.25, 0.64));
assert.equal(port(2.1, -0.64), port(0, -0.64));

for (const x of [2 / 3, 1]) {
  assert.ok(energy("executing", 0, x) > energy("executing", 0));
  assert.ok(energy("executing", 0.4, x) < energy("executing", 0.4));
}
assert.equal(energy("approval", 1), energy("approval", 1.6));
assert.ok(energy("warning", 0.4) > energy("warning", 1));
assert.ok(energy("error", 0.4) < energy("error", 0.91));
assert.ok(energy("error", 0.91) < energy("error", 0.73));
assert.ok(energy("error", 0.4) < energy("error", 3.25));
// Locate the actual crest at each distance, independent of any single
// screenshot time. It must move outward, then subside to a brighter rest.
let previousPeak = 0;
for (const x of [0, 0.5, 1]) {
  const wave = Array.from({ length: 166 }, (_, i) => energy("success", i / 100, x, x));
  const peak = wave.indexOf(Math.max(...wave));
  assert.ok(peak > previousPeak && wave[peak] > wave[165] && wave[165] > wave[0]);
  previousPeak = peak;
  for (const state of ["success", "paused", "cancelled"] as const) {
    assert.equal(energy(state, 1.65, x, x), energy(state, 10, x, x));
  }
  assert.ok(energy("success", 2, x, x) > energy("cancelled", 2, x, x));
}
console.log(
  `Verified timing, gestures and settled poses across ${STATEFORM_STATES.length} states.`,
);
