# How a B-tree index finds a row

A 2D explainer generated from `spec.json` with the upgraded 2D archetypes:

- `definition` for the index, with an icon, rule, and example
- `tree` for the page hierarchy and for the numbered lookup path
- `memory` for the leaf page, slot indices, and the pointer to a heap row
- `table` for the sorted keys, with a header card and an active-row bar
- `trace` for the lookup loop and a key/value state card
- `timeline` for numbered, actor-coloured buffer-pool and disk messages
- `number` for the page-read count
- `check` for a retrieval question with an underlined prompt and labelled answer
- `caveat` for what the simplified model does not mean
- `takeaways` for a numbered recap

```bash
node bin/explainroo.js compose examples/b-tree-index/spec.json \
  --out videos/b-tree-index
node bin/explainroo.js check videos/b-tree-index
node bin/explainroo.js live videos/b-tree-index --port 4407
```

The narration is word-timed, so `check` reports 0 errors. The generated
`video.json` sets `"watermark": false`.
