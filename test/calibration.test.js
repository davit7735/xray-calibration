import test from "node:test";
import assert from "node:assert/strict";
import {
  fitCircle, mmPerPixelFromBall, mmPerPixelFromPair, magnification,
  magnificationFromGeometry, heightFromMagnification, interpolateMagnification, pixelsToMm,
} from "../src/calibration.js";

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test("fitCircle recovers centre and radius (noise-free)", () => {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * 2 * Math.PI;
    return { x: 310.5 + 71.5 * Math.cos(t), y: 480.25 + 71.5 * Math.sin(t) };
  });
  const c = fitCircle(pts);
  close(c.cx, 310.5); close(c.cy, 480.25); close(c.r, 71.5);
});

test("fitCircle rejects collinear points", () => {
  assert.throws(() => fitCircle([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]));
});

test("25 mm ball at 0.175 mm detector pixels gives ~143 px diameter", () => {
  const mmPerPx = mmPerPixelFromBall(71.43, 25); // radius in px
  close(mmPerPx, 25 / (2 * 71.43));
  close(magnification(0.175, mmPerPx), 0.175 / mmPerPx);
});

test("pair scale", () => close(mmPerPixelFromPair(571.4, 100), 100 / 571.4));

test("geometry round trip", () => {
  const M = magnificationFromGeometry(1219, 132.5);
  close(heightFromMagnification(1219, M), 132.5);
});

test("two-height interpolation is exact at the midpoint (1/M is linear in height)", () => {
  const sid = 1219, h1 = 82.5, h2 = 182.5;
  const M1 = magnificationFromGeometry(sid, h1);
  const M2 = magnificationFromGeometry(sid, h2);
  const Mmid = interpolateMagnification(M1, M2, 0.5);
  close(Mmid, magnificationFromGeometry(sid, (h1 + h2) / 2), 1e-9);
  assert.ok(M1 < Mmid && Mmid < M2);
});

test("pixelsToMm", () => close(pixelsToMm(1000, 0.175, 1.12), (1000 * 0.175) / 1.12));
