import test from "node:test";
import assert from "node:assert/strict";
import { refineBall } from "../src/ball-detection.js";

// Abramowitz-Stegun 7.1.26
function erf(x) {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
function mulberry32(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeImage({ w = 240, h = 200, cx, cy, R, sigma = 1.3, bg = 500, amp = 3000, bright = true, noise = 0, seed = 1 }) {
  const img = new Float32Array(w * h), rnd = mulberry32(seed);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - cx, y - cy);
    let f = 0.5 * (1 - erf((d - R) / (sigma * Math.SQRT2)));
    let v = bright ? bg + amp * f : bg + amp * (1 - f);
    if (noise) { const u1 = rnd() || 1e-9, u2 = rnd(); v += noise * amp * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); }
    img[y * w + x] = v;
  }
  return img;
}
const T = { w: 240, h: 200, cx: 118.37, cy: 96.81, R: 31.42 };
const guess = { cx: 115.5, cy: 99.5, r: 28 };

test("noise-free bright ball: centre and radius within 0.05 px", () => {
  const f = refineBall(makeImage(T), T.w, T.h, guess);
  assert.ok(Math.abs(f.cx - T.cx) < 0.05, `cx ${f.cx}`);
  assert.ok(Math.abs(f.cy - T.cy) < 0.05, `cy ${f.cy}`);
  assert.ok(Math.abs(f.r - T.R) < 0.05, `r ${f.r}`);
});

test("dark ball (inverted polarity)", () => {
  const f = refineBall(makeImage({ ...T, bright: false }), T.w, T.h, guess, { polarity: "dark" });
  assert.ok(Math.abs(f.r - T.R) < 0.05 && Math.abs(f.cx - T.cx) < 0.05);
});

test("with noise (2% of amplitude): within 0.2 px", () => {
  const f = refineBall(makeImage({ ...T, noise: 0.02 }), T.w, T.h, guess);
  assert.ok(Math.abs(f.cx - T.cx) < 0.2 && Math.abs(f.cy - T.cy) < 0.2 && Math.abs(f.r - T.R) < 0.2, JSON.stringify(f));
});

test("robust to a bright bar overlapping part of the edge", () => {
  const img = makeImage(T);
  for (let y = 60; y < 66; y++) for (let x = 0; x < T.w; x++) img[y * T.w + x] = 3500; // horizontal bar
  const f = refineBall(img, T.w, T.h, guess);
  assert.ok(Math.abs(f.cx - T.cx) < 0.3 && Math.abs(f.cy - T.cy) < 0.3 && Math.abs(f.r - T.R) < 0.3, JSON.stringify(f));
});

test("throws if the guess is outside the image", () => {
  assert.throws(() => refineBall(makeImage(T), T.w, T.h, { cx: 1000, cy: 1000, r: 30 }));
});
