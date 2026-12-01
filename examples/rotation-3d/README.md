# How a rotation matrix transforms a vector

A 3D explainer generated from `spec.json` with the `transform` archetype of
`compose3d`. It shows:

- the ground-plane x and z axes and a vector v along x
- the basis group rotating 60 degrees about y on a spoken cue
- the rotated tip with its x and z component guides
- the cosine/sine equations and the matrix as a screen panel
- a check question with its answer
- a caption that states what stays invariant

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
  --port 44942 --audio /tmp/rotation-3d.wav
```

The `transform` archetype also accepts `angle` and `length` in `scene`. It reads
cue names `setup`, `basis`, `apply`, `result`, `formula`, `check`, and `recap` when
present, and falls back to beat order otherwise.
