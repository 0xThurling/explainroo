# How a rotation matrix transforms a vector

A 3D explainer generated from `spec.json` with the `transform` archetype of
`compose3d`. It teaches the same idea twice:

1. **The motion layer** — the ground-plane axes, a vector v along x, a ghost of
   the original vector, a swept-angle arc, the basis group rotating 60 degrees
   about y, the rotated tip, and explicit new x′/z′ component arrows.
2. **The meaning layer** — a values HUD (`θ`, `x′`, `z′`, `|v| = |R v|`), the
   cosine/sine equations, the matrix itself, and a beat showing that each matrix
   column is where one basis vector lands.

A check question reveals what stays invariant, and a caption states it.

```bash
node bin/explainroo.js compose3d examples/rotation-3d/spec.json \
  --out examples/rotation-3d/document.json
```

Then narrate and preview with the motion runtime:

```bash
visualiser narrate examples/rotation-3d/document.json \
  --out /tmp/rotation-3d.narrated.json --audio /tmp/rotation-3d.wav

cd motion
tsx src/cli.ts preview /tmp/rotation-3d.narrated.json \
  --port 44946 --audio /tmp/rotation-3d.wav
```

The `transform` archetype accepts `angle` and `length` in `scene`. It reads cue
names `setup`, `basis`, `apply`, `result`, `length`, `formula`, `columns`,
`check`, and `recap` when present, and falls back to beat order otherwise.
