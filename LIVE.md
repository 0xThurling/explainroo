# Live preview fork

This fork keeps explainroo's deterministic canvas engine but treats the browser
player as the product. No MP4 is required.

## Generate from a spec

Write a small semantic explanation and compile it into the project:

```bash
node bin/explainroo.js compose specs/csharp-inheritance.json --out videos/csharp-inheritance
node bin/explainroo.js live videos/csharp-inheritance --port 4404
```

`compose` owns layout, type scale, focus, persistent elements, and cue
markers. Every scene gets a numbered accent rule, a title, and a short claim
line under the title when the beat's `claim` differs from its `visual.title`.
`writeProject` sets `"watermark": false` by default, so the live player does not
show the explainroo.com mark; set `"watermark": true` in a spec or `video.json`
to put it back. `compose3d` writes the same beats as a Three.js motion document:

```bash
node bin/explainroo.js compose3d specs/csharp-inheritance.json --out /tmp/csharp-3d.json
```

## Archetypes

A beat's `visual.kind` selects the layout. The 2D compiler supports:

| Kind | Use it for |
|---|---|
| `concept` | one idea or object with optional detail |
| `flow` | a linear pipeline with arrows |
| `compare` | two sides with shared criteria |
| `code` | source with highlighted lines |
| `trace` | source plus a live variable panel |
| `memory` | objects, fields, references, slots |
| `graph` | arbitrary nodes and edges |
| `timeline` | ordered messages between actors |
| `state-machine` | states and transitions |
| `tree` | containment, B-trees, ASTs, hierarchies |
| `transform` | basis vectors and 2D transforms |
| `before-after` | one subject in two states |
| `line-chart` | trends over an axis |
| `bars` | magnitudes with a shared scale |
| `number` | one large value and its context |
| `table` | many cases and shared attributes |
| `math` | native TeX |
| `definition` | a term, meaning, and example |
| `annotated` | a subject with leader lines and notes |
| `takeaways` | a recap list |
| `caveat` | what the explanation does not mean |
| `check` | a question, then a revealed answer |

Top-level `audience`, `prerequisites`, `misconceptions`, `sources`, and `check`
make the explanation explicit rather than a chain of assertions. `compose`
prints warnings from `lintSpec` when the teaching context is incomplete.

Every 2D scene gets a numbered `NN / total` marker, an accent rule, and a claim
line under the title. Tables get a header card, row bands, and an active-row
bar; trees number the highlighted lookup path; timelines number messages and
colour them by source actor; traces put variables in a key/value state card;
memory layouts show slot indices and a spine; checks underline the question and
label the answer; recaps use numbered cards; definitions get an icon.

### 3D scene kinds

Set `scene.kind` in the spec to choose a full-scene 3D archetype:

| Kind | What it renders |
|---|---|
| `projection` | pinhole, image plane, object, ray fan, depth |
| `transform` | basis group, rotating vector, component guides, matrix panel |
| `vectors` | several arrows, optional sum, optional formula |
| `field` | sampled height field, gradient arrow, descent path |
| `orbit` | sun, orbiting planet, orbit ring, angular formula |
| `structure` | stacked layers that explode apart |
| `frustum` | eye, near/far planes, frustum edges, depth measures |
| `points` | a colored point cloud sampled from a surface |
| `cross-section` | a solid revealed as a stack of slices |

Beats without a full-scene kind fall back to the generic 3D adapter. The
2D-first kinds (`memory`, `trace`, `graph`, `timeline`, `state-machine`, `tree`,
`before-after`, `line-chart`, `number`, `table`, `definition`, `annotated`) get a
readable screen panel instead of invented geometry.

## Run a project

```bash
npm install
node bin/explainroo.js live examples/how-dns-works --port 4400
```

Open <http://127.0.0.1:4400/>. The studio renders the timeline live, follows the
audio clock, supports scrubbing and scene jumps, and reloads when `script.md`,
`scenes.js`, or `video.json` changes.

`preview` is the same command under its upstream name.

## Share a player

```bash
node bin/explainroo.js export examples/attention
```

This writes `out/player/`, a self-contained static canvas player with fonts,
audio, and subtitles. It needs no server and no video file. Serve the folder
over HTTP; opening `index.html` from disk does not work.

Export needs `ffmpeg` for the audio mix. If it is not on PATH:

```bash
EXPLAINROO_FFMPEG=/path/to/ffmpeg node bin/explainroo.js export examples/attention
```

## MCP

The fork includes a stdio MCP server at `src/mcp.js`:

```bash
node src/mcp.js
```

Tools: `explainroo_init`, `explainroo_docs`, `explainroo_read_project`,
`explainroo_voice`, `explainroo_words`, `explainroo_check`,
`explainroo_still`, `explainroo_export`, `explainroo_live`,
`explainroo_live_status`, and `explainroo_stop`.

`explainroo_live` starts the preview and returns its URL; `explainroo_stop`
shuts it down. `explainroo_export` writes the static player. No MCP tool
renders an MP4.

## Included live example

`examples/csharp-inheritance` is a generated C# explainer with code,
`virtual`/`override`, abstract members, polymorphism, and a worked recap.

`examples/b-tree-index` is a 2D explainer that combines `definition`, `tree`,
`memory`, `table`, `trace`, `timeline`, `number`, `check`, and `takeaways` to
show how one indexed lookup stays shallow.

`examples/perspective-3d` is a generated 3D pinhole/projection explainer with
screen-space labels, camera focus, a ray fan, and a depth measurement.

`examples/rotation-3d` is a generated 3D transform explainer with two layers
of explanation: a basis group rotates a vector about y with a swept-angle arc,
a ghost of the original vector, new x/z component arrows, a values HUD, and a
length-invariant beat; later, the matrix columns are shown as the images of the
basis vectors, followed by a check question.

`examples/https-password` is a generated HTTPS explainer with persistent
browser/server entities, certificate identity, session keys, ciphertext, and
the limits of transport security.

`examples/attention` is a clean 2D attention explainer: token row, query,
score bars, native math, word-timed reveals, music, and captions.

`examples/how-dns-works` is the upstream long-form example.

## What is still here

The upstream `render` command and its ffmpeg path remain for compatibility, but
nothing in this fork's live workflow calls them. Keep them if you want an MP4
later; ignore them if you only want motion capture.

## Fork notes

- Upstream: <https://github.com/vincentsch/explainroo>
- License: MIT. Keep the upstream license and attribution.
- The 3D work in `motion/` is separate. explainroo is a 2D canvas engine and
  uses its own scene API (`scenes.js`), not the JSON motion documents.
