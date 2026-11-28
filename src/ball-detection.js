// Sub-pixel refinement of a circular marker (radiopaque ball) in a grayscale image.
// Pixel (x, y) is sampled at its centre; coordinates are in pixels. Not a medical device.
import { fitCircle } from "./calibration.js";

function bilinear(img, w, h, x, y) {
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return NaN;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
  const fx = x - x0, fy = y - y0;
  return (
    img[y0 * w + x0] * (1 - fx) * (1 - fy) + img[y0 * w + x1] * fx * (1 - fy) +
    img[y1 * w + x0] * (1 - fx) * fy + img[y1 * w + x1] * fx * fy
  );
}

const median = (a) => {
  const s = [...a].sort((p, q) => p - q), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Refine an approximate circle to sub-pixel accuracy.
 * @param {ArrayLike<number>} img  grayscale pixels, row-major, length w*h
 * @param {number} w  width
 * @param {number} h  height
 * @param {{cx:number, cy:number, r:number}} guess  rough centre and radius (px)
 * @param {object} [opts]
 * @param {number} [opts.rays=90]  number of radial profiles
 * @param {number} [opts.search=0.35]  search band as a fraction of r (each side)
 * @param {number} [opts.step=0.25]  sampling step along a ray (px)
 * @param {"bright"|"dark"} [opts.polarity="bright"]  ball brighter or darker than surroundings
 * @param {number} [opts.rejectSigma=2.5]  robust outlier threshold (in MAD-based sigmas)
 * @returns {{cx:number, cy:number, r:number, rms:number, inliers:number, total:number}}
 */
export function refineBall(img, w, h, guess, opts = {}) {
  const { rays = 90, search = 0.35, step = 0.25, polarity = "bright", rejectSigma = 2.5 } = opts;
  const { cx: gx, cy: gy, r: gr } = guess;
  if (!(gr > 3)) throw new Error("refineBall: guess radius must be > 3 px");
  const rMin = Math.max(1, gr * (1 - search));
  const rMax = gr * (1 + search);
  const n = Math.floor((rMax - rMin) / step) + 1;
  const sign = polarity === "bright" ? 1 : -1; // bright ball: edge = strongest decrease outward
  const pts = [];
  for (let k = 0; k < rays; k++) {
    const t = (k / rays) * 2 * Math.PI, ct = Math.cos(t), st = Math.sin(t);
    const v = new Float64Array(n);
    let ok = true;
    for (let i = 0; i < n; i++) {
      const rr = rMin + i * step;
      v[i] = bilinear(img, w, h, gx + rr * ct, gy + rr * st);
      if (Number.isNaN(v[i])) { ok = false; break; }
    }
    if (!ok) continue;
    // light binomial smoothing, then central-difference gradient
    const s = new Float64Array(n);
    for (let i = 2; i < n - 2; i++) s[i] = (v[i - 2] + 4 * v[i - 1] + 6 * v[i] + 4 * v[i + 1] + v[i + 2]) / 16;
    const g = new Float64Array(n);
    for (let i = 3; i < n - 3; i++) g[i] = sign * -(s[i + 1] - s[i - 1]) / (2 * step); // positive at the edge
    let best = -1, bestVal = -Infinity;
    for (let i = 4; i < n - 4; i++) if (g[i] > bestVal) { bestVal = g[i]; best = i; }
    if (best < 0 || !(bestVal > 0)) continue;
    const a = g[best - 1], b = g[best], c = g[best + 1];
    const den = a - 2 * b + c;
    const delta = den !== 0 ? (0.5 * (a - c)) / den : 0;
    const re = rMin + (best + Math.max(-1, Math.min(1, delta))) * step;
    pts.push({ x: gx + re * ct, y: gy + re * st });
  }
  if (pts.length < 8) throw new Error("refineBall: too few edge points found");

  let use = pts, fit = fitCircle(use);
  for (let iter = 0; iter < 3; iter++) {
    const res = pts.map((p) => Math.hypot(p.x - fit.cx, p.y - fit.cy) - fit.r);
    const med = median(res);
    const mad = Math.max(median(res.map((r) => Math.abs(r - med))) * 1.4826, 0.05);
    const keep = pts.filter((_, i) => Math.abs(res[i] - med) <= rejectSigma * mad);
    if (keep.length < 8 || keep.length === use.length) break;
    use = keep;
    fit = fitCircle(use);
  }
  const rms = Math.sqrt(use.reduce((acc, p) => acc + (Math.hypot(p.x - fit.cx, p.y - fit.cy) - fit.r) ** 2, 0) / use.length);
  return { cx: fit.cx, cy: fit.cy, r: fit.r, rms, inliers: use.length, total: pts.length };
}
