// xray-calibration: marker-based calibration helpers for 2D radiographs.
// Units: millimetres and pixels. No dependencies. Not a medical device.

/** Least-squares circle fit (Kasa method). points: [{x, y}, ...] (>= 3, not collinear). */
export function fitCircle(points) {
  if (!Array.isArray(points) || points.length < 3) throw new Error("fitCircle needs at least 3 points");
  // Solve x^2 + y^2 = 2a x + 2b y + c  in the least-squares sense.
  let sxx = 0, sxy = 0, sx = 0, syy = 0, sy = 0, n = points.length;
  let sxz = 0, syz = 0, sz = 0;
  for (const { x, y } of points) {
    const z = x * x + y * y;
    sxx += x * x; sxy += x * y; sx += x; syy += y * y; sy += y;
    sxz += x * z; syz += y * z; sz += z;
  }
  const A = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const B = [sxz, syz, sz];
  const [p, q, c] = solve3(A, B);
  const cx = p / 2, cy = q / 2;
  const r2 = c + cx * cx + cy * cy;
  if (!(r2 > 0)) throw new Error("fitCircle: degenerate points");
  return { cx, cy, r: Math.sqrt(r2) };
}

function solve3(A, B) {
  const M = A.map((row, i) => [...row, B[i]]);
  for (let i = 0; i < 3; i++) {
    let piv = i;
    for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[piv][i])) piv = k;
    if (Math.abs(M[piv][i]) < 1e-12) throw new Error("fitCircle: singular system (collinear points?)");
    [M[i], M[piv]] = [M[piv], M[i]];
    for (let k = i + 1; k < 3; k++) {
      const f = M[k][i] / M[i][i];
      for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j];
    }
  }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--) {
    let s = M[i][3];
    for (let j = i + 1; j < 3; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}

/** Image-plane scale at the marker: millimetres per pixel, from a ball of known diameter. */
export function mmPerPixelFromBall(radiusPx, ballDiameterMm) {
  if (!(radiusPx > 0) || !(ballDiameterMm > 0)) throw new Error("positive radius and diameter required");
  return ballDiameterMm / (2 * radiusPx);
}

/** Scale from two marker centres a known distance apart (more robust than a diameter). */
export function mmPerPixelFromPair(centreDistancePx, knownDistanceMm) {
  if (!(centreDistancePx > 0) || !(knownDistanceMm > 0)) throw new Error("positive distances required");
  return knownDistanceMm / centreDistancePx;
}

/** Magnification at the marker plane: detector pixel spacing / object-plane mm per pixel. */
export function magnification(detectorPixelSpacingMm, mmPerPixelAtMarker) {
  return detectorPixelSpacingMm / mmPerPixelAtMarker;
}

/** Geometric magnification for an object h mm above the detector, source-image distance SID. */
export function magnificationFromGeometry(sidMm, heightMm) {
  return sidMm / (sidMm - heightMm);
}

/** Height above the detector implied by a measured magnification. */
export function heightFromMagnification(sidMm, M) {
  return sidMm * (1 - 1 / M);
}

/**
 * Magnification at an intermediate height. 1/M is linear in height, so interpolate 1/M.
 * f = 0 at marker 1's plane, f = 1 at marker 2's plane (e.g. 0.5 = halfway).
 */
export function interpolateMagnification(M1, M2, f) {
  return 1 / ((1 - f) / M1 + f / M2);
}

/** Convert a length measured in image pixels to millimetres in the object at magnification M. */
export function pixelsToMm(lengthPx, detectorPixelSpacingMm, M) {
  return (lengthPx * detectorPixelSpacingMm) / M;
}
