# How attention works

A live-first example for the canvas player. One query token looks at a row of
keys, produces scores and weights, and mixes the values.

```bash
node bin/explainroo.js live examples/attention --port 4401
node bin/explainroo.js export examples/attention
```

The project uses explainroo's `studio` look, automatic camera, native MathJax,
word-level cues, a music bed, and SRT/VTT export.
