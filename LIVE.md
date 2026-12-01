# Live preview fork

This fork keeps explainroo's deterministic canvas engine but treats the browser
player as the product. No MP4 is required.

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

## Included live example

`examples/attention` is a clean 2D attention explainer in the explainroo scene
API: token row, query, score bars, native math, word-timed reveals, music, and
captions. `examples/how-dns-works` is the upstream long-form example.

## What is still here

The upstream `render` command and its ffmpeg path remain for compatibility, but
nothing in this fork's live workflow calls them. Keep them if you want an MP4
later; ignore them if you only want motion capture.

## Fork notes

- Upstream: <https://github.com/vincentsch/explainroo>
- License: MIT. Keep the upstream license and attribution.
- The 3D work in `motion/` is separate. explainroo is a 2D canvas engine and
  uses its own scene API (`scenes.js`), not the JSON motion documents.
