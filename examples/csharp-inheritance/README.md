# How C# inheritance works

A generated six-scene+ live explainer. The source of truth is `spec.json`;
`script.md` and `scenes.js` are compiled from it.

```bash
node bin/explainroo.js compose examples/csharp-inheritance/spec.json --out videos/csharp-inheritance
node bin/explainroo.js live examples/csharp-inheritance --port 4404
node bin/explainroo.js check examples/csharp-inheritance
```

The explanation covers what a class is, why a derived class reuses one, what
is-a actually means, `virtual`/`override`, `base`, abstract members,
polymorphism, and when to prefer composition. It uses the `studio` look,
C# syntax highlighting, word-timed cues, and a music bed.
