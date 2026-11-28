# xray-calibration

Small, dependency-free JavaScript helpers for **marker-based calibration of 2D radiographs**: fitting a circle to a radiopaque ball, converting it to a scale, estimating magnification, and interpolating magnification between markers at two heights.

> **Status: early / experimental.** Not a medical device, not validated for clinical use. No patient data is included or required. Use only for research and evaluation.

## Why

Digital templating and measurement on plain radiographs depend on knowing the magnification at the plane of the anatomy. A single marker at the wrong height gives a systematic error; published studies report mean errors around 6% for markers that are not at bone level. With two markers at known different heights, 1/M is linear in height, so the magnification at an intermediate plane can be interpolated. This library implements those building blocks so they can be tested and reused.

## Install and test

```bash
npm test      # Node.js 18+, no dependencies
```

## API (`src/calibration.js`)

| Function | Purpose |
|---|---|
| `fitCircle(points)` | Least-squares (Kasa) circle fit → `{cx, cy, r}` in pixels |
| `mmPerPixelFromBall(radiusPx, diameterMm)` | Scale at the marker plane |
| `mmPerPixelFromPair(distancePx, knownMm)` | Scale from two marker centres a known distance apart |
| `magnification(detectorPixelSpacingMm, mmPerPixel)` | Magnification at the marker plane |
| `magnificationFromGeometry(sid, height)` / `heightFromMagnification(sid, M)` | Point-source geometry |
| `interpolateMagnification(M1, M2, f)` | Magnification between two marker planes (interpolates 1/M) |
| `pixelsToMm(px, spacing, M)` | Length in the object plane |

## Roadmap

- Sub-pixel ball detection from image data (edge fitting).
- Rigid multi-marker phantom (non-coplanar balls) with a direct linear transformation (DLT) fit and a residual-based quality indicator.
- A phantom validation protocol and dataset with synthetic projections.
- DICOM helpers (pixel spacing, source-to-image distance).

## Contributing

Issues and pull requests are welcome, especially validation data (phantom images with known dimensions) and independent reviews of the maths.

## License

MIT, see `LICENSE`.
