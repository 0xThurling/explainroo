# How perspective projection works

A 3D explanation generated from `spec.json` through `compose3d`:

- a pinhole, image plane, and object in one 3D scene
- screen-space labels with leader lines
- a ray fan and a projected image
- depth measurement
- camera focus cue
- native formula overlay
- word-timed narration and captions

```bash
node bin/explainroo.js compose3d examples/perspective-3d/spec.json \
  --out examples/perspective-3d/document.json
```

Then narrate and preview with the visualiser/motion runtime.
