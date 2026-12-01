# How a B-tree index finds a row

A 2D explainer generated from `spec.json`. It uses:

- `definition` for the index itself
- `tree` for the page hierarchy and for the highlighted lookup path
- `memory` for the leaf-page layout and its pointer to a heap row
- `table` for the sorted keys on one leaf
- `trace` for the lookup loop and its variables
- `timeline` for the buffer-pool and disk lifecycle
- `number` for the page-read count
- `check` for a retrieval question
- `takeaways` for the recap

```bash
node bin/explainroo.js compose examples/b-tree-index/spec.json \
  --out videos/b-tree-index
node bin/explainroo.js check videos/b-tree-index
node bin/explainroo.js live videos/b-tree-index --port 4407
```

The narration is word-timed, so `check` reports 0 errors and the page reads are
revealed on spoken cues.
