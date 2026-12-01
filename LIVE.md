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
markers. `compose3d` writes the same beats as a Three.js motion document:

```bash
node bin/explainroo.js compose3d specs/csharp-inheritance.json --out /tmp/csharp-3d.json
```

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

`examples/perspective-3d` is a generated 3D pinhole/projection explainer with
screen-space labels, camera focus, a ray fan, and a depth measurement.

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
