// Compile a semantic explanation spec into explainroo's script.md + scenes.js.
// The spec describes claims, relationships, focus, and data. The compiler owns
// layout, element count, reveal timing, and scene code.
import fs from 'node:fs';
import path from 'node:path';

const KINDS = new Set(['concept', 'flow', 'compare', 'code', 'bars', 'math', 'takeaways']);
const COLORS = new Set(['blue', 'green', 'yellow', 'pink', 'purple', 'accent', 'muted', 'ink']);

function slug(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'explanation';
}

function ident(value) {
  const out = String(value).replace(/[^A-Za-z0-9_]/g, '_').replace(/^[0-9]/, '_$&');
  return out || 'scene';
}

function color(value, fallback = 'blue') {
  return COLORS.has(String(value)) ? value : fallback;
}

function js(value) {
  return JSON.stringify(value);
}

function markerAfterFirstSentence(text, id) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  const match = clean.match(/^(.+?[.!?])(\s+)(.+)$/);
  if (match) return `${match[1]} [#${id}-focus] ${match[3]}`;
  return `${clean} [#${id}-focus]`;
}

function nodeCode(sceneId, node, x, y, w, h, at, focus) {
  const isFocus = focus.includes(node.id);
  const options = `{ id: ${js(node.id)}, x: ${x}, y: ${y}, w: ${w}, h: ${h}, size: ${node.size ?? 40}, color: ${js(color(node.color, isFocus ? 'accent' : 'blue'))}, width: ${isFocus ? 4 : 2}, at: ${at}, enter: 'pop' }`;
  let code = `    s.box(${js(node.label ?? node.id)}, ${options});\n`;
  if (node.detail && focus.length <= 3) {
    code += `    s.note(${js(node.detail)}, { x: ${x}, y: (${y}) + (${h}) / 2 + 42, size: 28, at: ${at} });\n`;
  }
  return code;
}

function concept(spec, beat, sceneId, focusAt) {
  const { left, top, w, h } = { left: 's.safe.left', top: 's.safe.top', w: 's.safe.w', h: 's.safe.h' };
  const node = beat.visual.nodes?.[0] ?? { id: 'thing', label: beat.claim };
  const focus = beat.visual.focus ?? [node.id];
  const width = 'Math.min(560, w * 0.58)';
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(beat.visual.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += nodeCode(sceneId, node, 's.cx', 'top + h * 0.46', width, '170', '-1', focus);
  if (beat.visual.caption) code += `    s.note(${js(beat.visual.caption)}, { x: s.cx, y: top + h * 0.82, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function flow(spec, beat, sceneId, focusAt) {
  const nodes = (beat.visual.nodes ?? []).slice(0, 5);
  if (!nodes.length) return concept(spec, beat, sceneId, focusAt);
  const edges = beat.visual.edges ?? [];
  const focus = beat.visual.focus ?? [];
  const n = nodes.length;
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(beat.visual.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    const xs = s.row(${n}, { width: w * 0.86 });\n`;
  code += `    const bw = Math.min(300, (w * 0.86) / ${n + 0.2});\n`;
  code += `    const by = top + h * 0.46;\n`;
  nodes.forEach((node, i) => {
    code += nodeCode(sceneId, node, `xs[${i}]`, 'by', 'bw', '150', `${i * 0.08}`, focus);
  });
  edges.forEach((edge) => {
    code += `    s.arrow(${js(edge.from)}, ${js(edge.to)}, { at: ${js(focusAt)}, label: ${js(edge.label ?? '')}, labelSize: 28, color: 'muted', width: 4 });\n`;
  });
  for (const id of focus) code += `    s.annotate(${js(id)}, { type: 'box', color: 'accent', padding: 18, at: ${js(focusAt)} });\n`;
  if (beat.visual.caption) code += `    s.note(${js(beat.visual.caption)}, { x: s.cx, y: top + h * 0.86, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function compare(spec, beat, sceneId, focusAt) {
  const left = beat.visual.left ?? {};
  const right = beat.visual.right ?? {};
  let code = `    const {left: safeLeft, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(beat.visual.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.box(${js(left.title ?? 'Before')}, { id: 'left', x: safeLeft + w * 0.25, y: top + h * 0.36, w: Math.min(620, w * 0.4), h: 150, size: 40, color: 'blue', at: 0 });\n`;
  code += `    s.box(${js(right.title ?? 'After')}, { id: 'right', x: safeLeft + w * 0.75, y: top + h * 0.36, w: Math.min(620, w * 0.4), h: 150, size: 40, color: 'green', at: 0.1 });\n`;
  if (left.points?.length) code += `    s.list(${js(left.points)}, { x: safeLeft + w * 0.08, y: top + h * 0.52, size: 32, width: w * 0.34, bullet: 'dash', at: ${js(focusAt)} });\n`;
  if (right.points?.length) code += `    s.list(${js(right.points)}, { x: safeLeft + w * 0.58, y: top + h * 0.52, size: 32, width: w * 0.34, bullet: 'check', at: ${js(focusAt)} });\n`;
  return code;
}

function codeScene(beat, focusAt) {
  const visual = beat.visual;
  const highlight = visual.highlight?.length ? `, highlight: ${JSON.stringify(visual.highlight)}` : '';
  let code = `    s.text(${js(visual.title ?? beat.claim)}, { x: s.cx, y: s.safe.top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.code(${js(visual.code ?? '')}, { lang: ${js(visual.language ?? 'cs')}, title: ${js(visual.file ?? 'example.cs')}, x: s.cx, y: s.safe.top + s.safe.h * 0.5, w: Math.min(1180, s.safe.w * 0.84), size: ${visual.size ?? 28}, lineNumbers: true${highlight}, at: 0, reveal: 'lines' });\n`;
  if (visual.caption) code += `    s.note(${js(visual.caption)}, { x: s.cx, y: s.safe.top + s.safe.h * 0.9, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function barsScene(beat, focusAt) {
  const visual = beat.visual;
  let code = `    s.text(${js(visual.title ?? beat.claim)}, { x: s.cx, y: s.safe.top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.bars(${js(visual.data ?? [])}, { x: s.cx, y: s.safe.top + s.safe.h * 0.55, w: s.safe.w * 0.68, h: s.safe.h * 0.42, max: ${visual.max ?? 1}, values: true, at: 0.2 });\n`;
  if (visual.caption) code += `    s.note(${js(visual.caption)}, { x: s.cx, y: s.safe.top + s.safe.h * 0.9, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function mathScene(beat, focusAt) {
  const visual = beat.visual;
  let code = `    s.text(${js(visual.title ?? beat.claim)}, { x: s.cx, y: s.safe.top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.math(${js(visual.tex ?? '')}, { x: s.cx, y: s.safe.top + s.safe.h * 0.46, size: ${visual.size ?? 64}, at: 0.2 });\n`;
  if (visual.caption) code += `    s.note(${js(visual.caption)}, { x: s.cx, y: s.safe.top + s.safe.h * 0.82, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function takeawaysScene(beat, focusAt) {
  const visual = beat.visual;
  let code = `    s.text(${js(visual.title ?? beat.claim)}, { x: s.cx, y: s.safe.top + 60, size: 50, align: 'center', at: -1 });\n`;
  code += `    s.list(${js(visual.items ?? [])}, { x: s.safe.left + s.safe.w * 0.12, y: s.safe.top + s.safe.h * 0.28, size: 38, width: s.safe.w * 0.76, bullet: 'check', bulletColor: 'green', stagger: 0.25, at: ${js(focusAt)} });\n`;
  return code;
}

export function compose(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('compose: expected a JSON object');
  if (!Array.isArray(spec.beats) || !spec.beats.length) throw new Error('compose: beats must be a non-empty array');
  const ids = new Set();
  const sections = [];
  const scenes = [];
  for (const [index, beat] of spec.beats.entries()) {
    const id = ident(beat.id ?? `beat-${index + 1}`);
    if (ids.has(id)) throw new Error(`compose: duplicate beat id ${id}`);
    ids.add(id);
    const visual = beat.visual ?? {};
    if (!KINDS.has(visual.kind)) throw new Error(`compose: beat ${id} has unknown visual kind ${visual.kind}`);
    if (!beat.narration) throw new Error(`compose: beat ${id} has no narration`);
    const focusAt = `#${id}-focus`;
    sections.push(`## ${id}\n${markerAfterFirstSentence(beat.narration, id)}`);
    let body = `  ${id}(s) {\n    s.camera([]);\n`;
    body += `    // ${beat.claim ?? ''}\n`;
    if (visual.kind === 'concept') body += concept(spec, beat, id, focusAt);
    else if (visual.kind === 'flow') body += flow(spec, beat, id, focusAt);
    else if (visual.kind === 'compare') body += compare(spec, beat, id, focusAt);
    else if (visual.kind === 'code') body += codeScene(beat, focusAt);
    else if (visual.kind === 'bars') body += barsScene(beat, focusAt);
    else if (visual.kind === 'math') body += mathScene(beat, focusAt);
    else if (visual.kind === 'takeaways') body += takeawaysScene(beat, focusAt);
    body += `  },`;
    scenes.push(body);
  }
  const script = `# ${spec.title}\n\n> ${spec.summary ?? 'A generated explanation.'}\n\n${sections.join('\n\n')}\n`;
  const scenesSource = `// Generated by explainroo compose from a semantic explanation spec.\n// Edit the spec, not this file, when you want to change the explanation.\n\nexport default {\n${scenes.join('\n\n')}\n};\n`;
  return { script, scenes: scenesSource, slug: slug(spec.title), project: spec.project ?? path.join('videos', slug(spec.title)) };
}

export function writeProject(spec, outDir) {
  const result = compose(spec);
  const dir = path.resolve(outDir ?? result.project);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'script.md'), result.script, 'utf8');
  fs.writeFileSync(path.join(dir, 'scenes.js'), result.scenes, 'utf8');
  const videoPath = path.join(dir, 'video.json');
  let video = {};
  try { video = JSON.parse(fs.readFileSync(videoPath, 'utf8')); } catch {}
  video = {
    title: spec.title,
    theme: spec.theme ?? video.theme ?? 'studio',
    size: spec.size ?? video.size ?? '16:9',
    voice: spec.voice ?? video.voice ?? 'af_heart',
    music: spec.music ?? video.music ?? true,
    captions: spec.captions ?? video.captions ?? 'auto',
    defaults: video.defaults ?? '0.6',
    ...video,
  };
  fs.writeFileSync(videoPath, JSON.stringify(video, null, 2) + '\n', 'utf8');
  return { dir, ...result };
}
