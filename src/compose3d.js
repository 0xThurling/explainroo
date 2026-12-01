// Compile semantic beats into a motion document for the Three.js runtime.
//
// Two layers:
//   1. Full-scene 3D archetypes (projection, transform, vectors, field, orbit,
//      structure, frustum, points, cross-section) chosen by spec.scene.kind.
//   2. A generic per-beat adapter for concept/flow/compare/code/math and a
//      screen-panel fallback for the 2D-first kinds (memory, trace, graph, ...).
//
// The 3D adapter intentionally favors few objects, screen-space labels, and a
// fitted camera over a hand-authored scene.
import fs from 'node:fs';
import path from 'node:path';

const COLORS = {
  blue: '#6e9bff',
  green: '#44d7c4',
  yellow: '#f5c451',
  pink: '#e879b9',
  purple: '#9b7bff',
  accent: '#44d7c4',
  muted: '#7c8db5',
  ink: '#f3f4f6',
};

const color = (name, fallback = 'blue') => COLORS[name] ?? COLORS[fallback] ?? '#6e9bff';
const ident = value => String(value).replace(/[^A-Za-z0-9_]/g, '_').replace(/^[0-9]/, '_$&') || 'beat';
const DEG = Math.PI / 180;

// Kinds that read better as a screen panel than as invented 3D geometry.
const PANEL_KINDS = new Set([
  'memory', 'trace', 'graph', 'timeline', 'state-machine', 'tree',
  'before-after', 'line-chart', 'number', 'table', 'definition', 'annotated',
  'caveat',
]);

function narrationCues(spec) {
  return spec.beats.map(beat => ({ id: ident(beat.id), text: beat.narration }));
}

// Pick a cue by preferred id, else by position. Keeps the archetype readable
// without forcing every spec to repeat its cue names.
function anchorer(spec) {
  const ids = spec.beats.map((beat, i) => ident(beat.id ?? `beat_${i + 1}`));
  const find = name => {
    const i = ids.indexOf(ident(name));
    return i >= 0 ? ids[i] : null;
  };
  return (name, offset = 0, fallback = 0) => {
    const id = (name && find(name)) || ids[Math.min(fallback, ids.length - 1)];
    return offset ? { cue: id, offset } : { cue: id };
  };
}

function baseDoc(spec, camera) {
  return {
    version: 1,
    background: '#12151c',
    shadows: false,
    camera,
    grid: { size: 16, divisions: 16, color: '#242b38' },
    narration: narrationCues(spec),
    objects: [],
    relations: [],
    actions: [],
  };
}

function reveal(doc, target, at, { from = 0, to = 1, duration = 0.55, property = 'opacity' } = {}) {
  doc.actions.push({ target, property, at, duration, from, to });
}

function label(doc, target, text, at, { offset = [0, 0.9, 0], mode = 'screen', screenOffset, color: c = '#f3f4f6', size = 18 } = {}) {
  const relation = { kind: 'label', target, text, mode, color: c, size, revealAt: at };
  if (offset) relation.offset = offset;
  if (screenOffset) relation.screenOffset = screenOffset;
  doc.relations.push(relation);
}

function circlePoints(radius, n = 64, y = 0) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    return [Math.cos(a) * radius, y, Math.sin(a) * radius];
  });
}

function mixHex(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  const p = pa.map((v, i) => Math.round(v + (pb[i] - v) * Math.max(0, Math.min(1, t))));
  return `#${p.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

// ---------------------------------------------------------------- projection

function projectionDocument(spec) {
  const cues = narrationCues(spec);
  const cue = id => ({ cue: id });
  const doc = {
    version: 1,
    background: '#12151c',
    shadows: false,
    camera: { position: [10, 7, 12.5], lookAt: [0, 0, 3.2], fov: 38 },
    grid: { size: 18, divisions: 18, color: '#242b38' },
    narration: cues,
    objects: [
      { id: 'pinhole', kind: 'sphere', position: [0, 0, 0], radius: 0.13, color: '#44d7c4', opacity: 0 },
      { id: 'image-plane', kind: 'plane', position: [0, 0, 2], size: [4.6, 4], color: '#8fb6ff', opacity: 0 },
      {
        id: 'object', kind: 'polygon',
        points: [[-1.2, -1.2, 6], [1.2, -1.2, 6], [1.2, 1.2, 6], [-1.2, 1.2, 6]],
        fill: '#e879b9', stroke: '#e879b9', opacity: 0,
      },
      { id: 'formula', kind: 'math', tex: "x' = d \\cdot x / z", at: [-820, 400], size: 42, color: '#f3f4f6', opacity: 0 },
      { id: 'hint', kind: 'screenText', text: 'one point on the object, one ray through the opening', at: [-820, -440], size: 22, color: '#7c8db5', opacity: 0 },
    ],
    relations: [
      { kind: 'fan', id: 'rays', from: 'pinhole', to: 'object', color: '#6e9bff', opacity: 0.9, revealAt: { cue: 'rays' }, stagger: 0.12, duration: 0.8 },
      { kind: 'project', id: 'projection', from: 'object', through: 'pinhole', plane: 'image-plane', color: '#44d7c4', fill: '#44d7c4', opacity: 0.55, revealAt: { cue: 'projection' }, duration: 0.5, highlight: true },
      { kind: 'measure', id: 'depth', from: [0, 0, 0], to: [0, 0, 2], offset: [0, -1.95, 0], label: 'd', labelSize: 14, color: '#9aa1ab', revealAt: { cue: 'depth' } },
      { kind: 'label', target: 'pinhole', text: 'pinhole', mode: 'screen', screenOffset: [90, 50], color: '#44d7c4', revealAt: { cue: 'setup' } },
      { kind: 'label', target: 'image-plane', text: 'image plane', mode: 'screen', screenOffset: [-300, 190], color: '#8fb6ff', revealAt: { cue: 'setup', offset: 0.4 } },
      { kind: 'label', target: 'object', text: 'object', mode: 'screen', screenOffset: [0, 180], color: '#e879b9', revealAt: { cue: 'rays' } },
    ],
    actions: [
      { target: 'pinhole', property: 'opacity', at: cue('setup'), duration: 0.5, from: 0, to: 1 },
      { target: 'pinhole', property: 'scale', at: cue('setup'), duration: 0.6, from: 0.4, to: 1, easing: 'easeOutBack' },
      { target: 'image-plane', property: 'opacity', at: { cue: 'setup', offset: 0.35 }, duration: 0.6, from: 0, to: 0.14 },
      { target: 'object', property: 'opacity', at: { cue: 'setup', offset: 0.65 }, duration: 0.6, from: 0, to: 0.5 },
      { target: 'formula', property: 'opacity', at: cue('depth'), duration: 0.5, from: 0, to: 1 },
      { target: 'hint', property: 'opacity', at: cue('rays'), duration: 0.4, from: 0, to: 1 },
      { target: 'object', property: 'color', at: cue('projection'), duration: 0.5, to: '#e879b9' },
    ],
    cameraCues: [{ at: cue('camera'), focus: ['object', 'image-plane', 'pinhole'], padding: 1.5, duration: 2, fov: 34 }],
  };
  return doc;
}

// ----------------------------------------------------------------- transform

function transformDocument(spec) {
  const at = anchorer(spec);
  const angleDeg = spec.scene?.angle ?? 60;
  const angle = angleDeg * DEG;
  const len = spec.scene?.length ?? 2.4;
  const tip = [Math.cos(angle) * len, 0, -Math.sin(angle) * len];
  const arcRadius = len * 0.62;
  const arc = Array.from({ length: 49 }, (_, i) => {
    const a = (angle * i) / 48;
    return [Math.cos(a) * arcRadius, 0.015, -Math.sin(a) * arcRadius];
  });
  const mid = angle / 2;
  const arcAnchor = [Math.cos(mid) * (arcRadius + 0.28), 0.05, -Math.sin(mid) * (arcRadius + 0.28)];
  const doc = baseDoc(spec, { position: [4.6, 3.9, 5.8], lookAt: [0.3, 0.45, -0.2], fov: 34 });
  doc.grid = { size: 12, divisions: 12, color: '#2a3040' };
  doc.objects.push(
    { id: 'axis-x', kind: 'arrow', from: [0, 0, 0], to: [3.4, 0, 0], width: 0.022, head: 0.18, color: '#4f586b', material: 'emissive', opacity: 0 },
    { id: 'axis-z', kind: 'arrow', from: [0, 0, 0], to: [0, 0, 3.4], width: 0.022, head: 0.18, color: '#4f586b', material: 'emissive', opacity: 0 },
    { id: 'axis-y', kind: 'arrow', from: [0, 0, 0], to: [0, 2.6, 0], width: 0.016, head: 0.12, color: '#323a48', opacity: 0 },
    { id: 'origin', kind: 'sphere', position: [0, 0, 0], radius: 0.09, color: '#f3f4f6', opacity: 0 },
    { id: 'rotor', kind: 'group', position: [0, 0, 0], opacity: 1 },
    { id: 'v', kind: 'arrow', from: [0, 0.001, 0], to: [len, 0.001, 0], width: 0.06, head: 0.32, color: '#e879b9', material: 'emissive', parent: 'rotor', opacity: 0 },
    { id: 'tip', kind: 'sphere', position: [len, 0, 0], radius: 0.13, color: '#e879b9', parent: 'rotor', opacity: 0 },
    { id: 'basis-x', kind: 'arrow', from: [0, 0.32, 0], to: [1.15, 0.32, 0], width: 0.026, head: 0.16, color: '#4f8cff', material: 'emissive', parent: 'rotor', opacity: 0 },
    { id: 'basis-z', kind: 'arrow', from: [0, 0.32, 0], to: [0, 0.32, 1.15], width: 0.026, head: 0.16, color: '#2dd4bf', material: 'emissive', parent: 'rotor', opacity: 0 },
    { id: 'ghost', kind: 'arrow', from: [0, 0.002, 0], to: [len, 0.002, 0], width: 0.028, head: 0.16, color: '#6b7488', material: 'emissive', opacity: 0 },
    { id: 'orbit', kind: 'tube', points: circlePoints(len, 96, 0.005), radius: 0.012, color: '#39414f', opacity: 0 },
    { id: 'arc', kind: 'tube', points: arc, radius: 0.014, color: '#f5c451', opacity: 0 },
    { id: 'arc-anchor', kind: 'sphere', position: arcAnchor, radius: 0.02, color: '#f5c451', opacity: 0 },
    { id: 'comp-x', kind: 'arrow', from: [0, 0.03, 0], to: [tip[0], 0.03, 0], width: 0.048, head: 0.24, color: '#4f8cff', material: 'emissive', opacity: 0 },
    { id: 'comp-z', kind: 'arrow', from: [0, 0.03, 0], to: [0, 0.03, tip[2]], width: 0.048, head: 0.24, color: '#2dd4bf', material: 'emissive', opacity: 0 },
    { id: 'guide-x', kind: 'line', points: [[tip[0], 0.02, tip[2]], [tip[0], 0.02, 0]], color: '#44d7c4', opacity: 0 },
    { id: 'guide-z', kind: 'line', points: [[tip[0], 0.02, tip[2]], [0, 0.02, tip[2]]], color: '#6e9bff', opacity: 0 },
    { id: 'header', kind: 'screenRect', at: [-540, 468], size: [860, 64], fill: '#0f1218', stroke: '#262d3a', opacity: 0.92 },
    { id: 'title', kind: 'screenText', text: spec.title ?? 'Rotation', at: [-925, 483], size: 24, color: '#f3f4f6', align: 'left', opacity: 1 },
    { id: 'panel', kind: 'screenRect', at: [-700, 95], size: [560, 600], fill: '#0f1218', stroke: '#262d3a', opacity: 0 },
    { id: 'math-x', kind: 'math', tex: "x' = \\cos\\theta\\, x + \\sin\\theta\\, z", at: [-700, 390], size: 28, color: '#f3f4f6', opacity: 0 },
    { id: 'math-z', kind: 'math', tex: "z' = -\\sin\\theta\\, x + \\cos\\theta\\, z", at: [-700, 310], size: 28, color: '#f3f4f6', opacity: 0 },
    { id: 'matrix-0', kind: 'screenText', text: 'R_y(θ) =', at: [-820, 255], size: 24, color: '#f3f4f6', align: 'left', opacity: 0 },
    { id: 'matrix-1', kind: 'screenText', text: '[  cosθ   0   sinθ ]', at: [-820, 210], size: 24, color: '#f3f4f6', align: 'left', opacity: 0 },
    { id: 'matrix-2', kind: 'screenText', text: '[    0    1     0  ]', at: [-820, 170], size: 24, color: '#f3f4f6', align: 'left', opacity: 0 },
    { id: 'matrix-3', kind: 'screenText', text: '[ -sinθ   0   cosθ ]', at: [-820, 130], size: 24, color: '#f3f4f6', align: 'left', opacity: 0 },
    { id: 'hud', kind: 'screenRect', at: [610, 330], size: [540, 220], fill: '#0f1218', stroke: '#262d3a', opacity: 0 },
    { id: 'hud-1', kind: 'screenText', text: `θ = ${angleDeg}°`, at: [390, 395], size: 22, color: '#f5c451', align: 'left', opacity: 0 },
    { id: 'hud-2', kind: 'screenText', text: `x' = ${tip[0].toFixed(1)}`, at: [390, 350], size: 22, color: '#6e9bff', align: 'left', opacity: 0 },
    { id: 'hud-3', kind: 'screenText', text: `z' = ${tip[2].toFixed(1)}`, at: [390, 305], size: 22, color: '#44d7c4', align: 'left', opacity: 0 },
    { id: 'hud-4', kind: 'screenText', text: `|v| = |R v| = ${len.toFixed(1)}`, at: [390, 260], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'columns-note', kind: 'screenText', text: 'columns of R = images of x and z', at: [-820, 55], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'A rotation preserves length and changes direction.', at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0 },
  );
  // One claim per beat, in the header, so the 3D scene has a spoken-through
  // story rather than a single static title.
  spec.beats.forEach((beat, i) => {
    if (!beat.claim) return;
    const id = `claim-${i}`;
    doc.objects.push({ id, kind: 'screenText', text: beat.claim, at: [-925, 450], size: 17, color: '#9aa1ab', align: 'left', opacity: 0 });
    const cue = ident(beat.id ?? `beat_${i + 1}`);
    doc.actions.push({ target: id, property: 'opacity', at: { cue, offset: 0.05 }, duration: 0.4, from: 0, to: 1 });
    const next = spec.beats[i + 1];
    if (next) doc.actions.push({ target: id, property: 'opacity', at: { cue: ident(next.id ?? `beat_${i + 2}`), offset: -0.05 }, duration: 0.35, from: 1, to: 0 });
  });

  label(doc, 'axis-x', 'x', at('setup', 0.15), { screenOffset: [34, 26], color: '#7c8db5', size: 20 });
  label(doc, 'axis-z', 'z', at('setup', 0.3), { screenOffset: [34, 26], color: '#7c8db5', size: 20 });
  label(doc, 'v', 'v', at('basis'), { screenOffset: [16, -34], color: '#e879b9', size: 22 });
  label(doc, 'ghost', 'before', at('apply', 0.5), { screenOffset: [-60, -30], color: '#7c8db5', size: 18 });
  label(doc, 'arc-anchor', `θ = ${angleDeg}°`, at('apply', 0.4), { screenOffset: [24, 24], color: '#f5c451', size: 20 });
  label(doc, 'tip', "R v", at('result', 0.1), { screenOffset: [54, -12], color: '#e879b9', size: 22 });
  label(doc, 'comp-x', "x'", at('result', 0.35), { screenOffset: [-10, 28], color: '#4f8cff', size: 22 });
  label(doc, 'comp-z', "z'", at('result', 0.45), { screenOffset: [28, -18], color: '#2dd4bf', size: 22 });
  label(doc, 'basis-x', 'R·x', at('columns', 0.2, 6), { screenOffset: [20, -20], color: '#4f8cff', size: 20 });
  label(doc, 'basis-z', 'R·z', at('columns', 0.35, 6), { screenOffset: [20, -20], color: '#2dd4bf', size: 20 });

  reveal(doc, 'axis-x', at('setup', 0), { duration: 0.5 });
  reveal(doc, 'axis-z', at('setup', 0.2), { duration: 0.5 });
  reveal(doc, 'axis-y', at('setup', 0.35), { duration: 0.5 });
  reveal(doc, 'origin', at('setup', 0.5), { duration: 0.4 });
  reveal(doc, 'v', at('basis', 0.1), { duration: 0.7 });
  reveal(doc, 'tip', at('basis', 0.35), { duration: 0.5 });
  reveal(doc, 'orbit', at('basis', 0.5), { duration: 0.6 });
  reveal(doc, 'ghost', at('apply', 0.1), { duration: 0.5, to: 0.55 });
  reveal(doc, 'arc', at('apply', 0.15), { duration: 0.8 });
  doc.actions.push({ target: 'rotor', property: 'rotation', at: at('apply', 0.35), duration: 1.8, to: [0, angle, 0], easing: 'easeInOutCubic' });
  reveal(doc, 'comp-x', at('result', 0.05), { duration: 0.5 });
  reveal(doc, 'comp-z', at('result', 0.15), { duration: 0.5 });
  reveal(doc, 'guide-x', at('result', 0.3), { duration: 0.5 });
  reveal(doc, 'guide-z', at('result', 0.4), { duration: 0.5 });
  reveal(doc, 'panel', at('result', 0.45), { duration: 0.5, to: 0.94 });
  reveal(doc, 'math-x', at('result', 0.6), { duration: 0.6 });
  reveal(doc, 'math-z', at('result', 0.7), { duration: 0.6 });
  reveal(doc, 'hud', at('result', 0.1), { duration: 0.5, to: 0.94 });
  reveal(doc, 'hud-1', at('result', 0.2), { duration: 0.5 });
  reveal(doc, 'hud-2', at('result', 0.35), { duration: 0.5 });
  reveal(doc, 'hud-3', at('result', 0.5), { duration: 0.5 });
  const lengthCue = spec.beats.some(beat => ident(beat.id) === 'length') ? 'length' : 'result';
  reveal(doc, 'hud-4', at(lengthCue, 0.2, 4), { duration: 0.5 });
  ['matrix-0', 'matrix-1', 'matrix-2', 'matrix-3'].forEach((target, i) => {
    reveal(doc, target, at('formula', i * 0.12, 5), { duration: 0.6 });
  });
  reveal(doc, 'basis-x', at('columns', 0, 6), { duration: 0.6, to: 0.8 });
  reveal(doc, 'basis-z', at('columns', 0.15, 6), { duration: 0.6, to: 0.8 });
  reveal(doc, 'columns-note', at('columns', 0.2, 6), { duration: 0.5 });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  const check = spec.beats.find(beat => ident(beat.id) === 'check');
  if (check) {
    const question = check.visual?.question ?? check.claim ?? 'Check yourself';
    const answer = check.visual?.answer;
    const wrap = text => {
      const words = String(text).split(' ');
      if (words.length < 7) return text;
      const mid = Math.ceil(words.length / 2);
      return `${words.slice(0, mid).join(' ')}\n${words.slice(mid).join(' ')}`;
    };
    doc.objects.push(
      { id: 'check-q', kind: 'screenText', text: wrap(question), at: [-820, 320], size: 26, color: '#f3f4f6', align: 'left', opacity: 0 },
    );
    for (const target of ['math-x', 'math-z', 'matrix-0', 'matrix-1', 'matrix-2', 'matrix-3', 'columns-note']) {
      doc.actions.push({ target, property: 'opacity', at: at('check', -0.2, Math.max(0, spec.beats.length - 2)), duration: 0.3, from: 1, to: 0 });
    }
    reveal(doc, 'check-q', at('check', 0, Math.max(0, spec.beats.length - 2)), { duration: 0.6 });
    if (answer) {
      doc.objects.push({
        id: 'check-a', kind: 'screenText', text: wrap(answer), at: [-820, 205], size: 24,
        color: '#44d7c4', align: 'left', opacity: 0,
      });
      reveal(doc, 'check-a', at('check', 2.2, Math.max(0, spec.beats.length - 2)), { duration: 0.6 });
    }
  }
  return doc;
}

// ------------------------------------------------------------------- vectors

function vectorsDocument(spec) {
  const at = anchorer(spec);
  const vectors = spec.scene?.vectors ?? [
    { to: [2.2, 0, 0], label: 'a', color: 'blue' },
    { to: [0.8, 0, 1.8], label: 'b', color: 'green' },
    { to: [0.7, 1.8, 0.9], label: 'c', color: 'pink' },
  ];
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [5.8, 4.8, 6.8], lookAt: [0.2, 0.3, 0.2], fov: 30 });
  doc.grid = { size: 14, divisions: 14, color: '#242b38' };
  doc.objects.push(
    { id: 'origin', kind: 'sphere', position: [0, 0, 0], radius: 0.09, color: '#f3f4f6', opacity: 0 },
    { id: 'axis-y', kind: 'arrow', from: [0, 0, 0], to: [0, 2.8, 0], width: 0.02, head: 0.15, color: '#39414f', opacity: 0 },
  );
  vectors.forEach((vector, i) => {
    const id = `vec-${i}`;
    doc.objects.push({
      id, kind: 'arrow', from: [0, 0, 0], to: vector.to,
      width: vector.width ?? 0.05, head: 0.28, color: color(vector.color, i === 0 ? 'blue' : 'green'),
      material: 'emissive', opacity: 0,
    });
    label(doc, id, vector.label ?? id, at('vectors', 0.15 + i * 0.1, i), {
      screenOffset: [20, -30], color: color(vector.color, i === 0 ? 'blue' : 'green'),
    });
    reveal(doc, id, at('vectors', 0.1 + i * 0.18, i), { duration: 0.6 });
  });
  reveal(doc, 'origin', at('setup', 0.2, 0), { duration: 0.4 });
  reveal(doc, 'axis-y', at('setup', 0.3, 0), { duration: 0.4 });
  if (spec.scene?.sum) {
    doc.objects.push({ id: 'sum', kind: 'arrow', from: [0, 0, 0], to: spec.scene.sum, width: 0.04, head: 0.24, color: '#f5c451', opacity: 0 });
    reveal(doc, 'sum', at('sum', 0, 1), { duration: 0.7 });
    label(doc, 'sum', 'a + b', at('sum', 0.4, 1), { screenOffset: [20, -30], color: '#f5c451' });
  }
  if (spec.scene?.formula) {
    doc.objects.push({ id: 'formula', kind: 'math', tex: spec.scene.formula, at: [-820, 410], size: 30, color: '#f3f4f6', opacity: 0 });
    reveal(doc, 'formula', at('formula', 0, 2), { duration: 0.6 });
  }
  if (spec.scene?.caption) {
    doc.objects.push({ id: 'note', kind: 'screenText', text: spec.scene.caption, at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0 });
    reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  }
  return doc;
}

// --------------------------------------------------------------------- field

function fieldHeight(x, z) {
  return 1.7 * Math.exp(-(x * x + z * z) / 5) + 0.45 * Math.sin(x * 1.3) * Math.cos(z * 1.3) + 2.1;
}

function fieldDocument(spec) {
  const at = anchorer(spec);
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [6.4, 6.2, 7.4], lookAt: [0, 1.4, 0], fov: 30 });
  doc.grid = { size: 14, divisions: 14, color: '#242b38' };
  const positions = [];
  const scales = [];
  const colors = [];
  const step = 0.55;
  let lo = Infinity;
  let hi = -Infinity;
  for (let x = -3.3; x <= 3.3; x += step) {
    for (let z = -3.3; z <= 3.3; z += step) {
      const h = fieldHeight(x, z);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      positions.push([x, h / 2, z]);
      scales.push([1, h, 1]);
    }
  }
  positions.forEach((_, i) => {
    const h = scales[i][1];
    colors.push(mixHex('#2a4a8a', '#44d7c4', (h - lo) / (hi - lo || 1)));
  });
  doc.objects.push({
    id: 'field', kind: 'instances', shape: 'box', size: [0.16, 1, 0.16],
    positions, scales, colors, material: 'plastic', opacity: 0,
  });
  const gx = 1.4;
  const gz = 1.0;
  const h0 = fieldHeight(gx, gz);
  const dx = (fieldHeight(gx + 0.1, gz) - h0) / 0.1;
  const dz = (fieldHeight(gx, gz + 0.1) - h0) / 0.1;
  const mag = Math.hypot(dx, dz) || 1;
  doc.objects.push({
    id: 'gradient', kind: 'arrow',
    from: [gx, h0 + 0.1, gz],
    to: [gx + (dx / mag) * 1.1, h0 + 0.1 + 0.9, gz + (dz / mag) * 1.1],
    width: 0.05, head: 0.26, color: '#f5c451', material: 'emissive', opacity: 0,
  });
  const path = [];
  let px = 2.6;
  let pz = 2.2;
  for (let i = 0; i < 40; i++) {
    path.push([px, fieldHeight(px, pz) + 0.06, pz]);
    const ddx = (fieldHeight(px + 0.05, pz) - fieldHeight(px - 0.05, pz)) / 0.1;
    const ddz = (fieldHeight(px, pz + 0.05) - fieldHeight(px, pz - 0.05)) / 0.1;
    const m = Math.hypot(ddx, ddz) || 1;
    px -= (ddx / m) * 0.12;
    pz -= (ddz / m) * 0.12;
  }
  doc.objects.push({ id: 'descent', kind: 'tube', points: path, radius: 0.03, color: '#e879b9', opacity: 0 });
  doc.objects.push(
    { id: 'math', kind: 'math', tex: spec.scene?.formula ?? "\\nabla f = (\\partial f/\\partial x,\\ \\partial f/\\partial z)", at: [-820, 410], size: 30, color: '#f3f4f6', opacity: 0 },
    { id: 'columns-note', kind: 'screenText', text: 'columns of R = images of x and z', at: [-820, 55], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'The arrow points uphill; the path walks downhill.', at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0 },
  );
  label(doc, 'gradient', 'gradient', at('gradient', 0.4, 1), { screenOffset: [30, -30], color: '#f5c451' });
  label(doc, 'descent', 'descent path', at('descent', 0.4, 2), { screenOffset: [30, 20], color: '#e879b9' });
  reveal(doc, 'field', at('field', 0, 0), { duration: 1.2 });
  reveal(doc, 'gradient', at('gradient', 0, 1), { duration: 0.7 });
  reveal(doc, 'descent', at('descent', 0, 2), { duration: 0.9 });
  reveal(doc, 'math', at('formula', 0, Math.min(2, spec.beats.length - 1)), { duration: 0.6 });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  return doc;
}

// --------------------------------------------------------------------- orbit

function orbitDocument(spec) {
  const at = anchorer(spec);
  const radius = spec.scene?.radius ?? 3;
  const turns = (spec.scene?.turns ?? 0.72) * Math.PI * 2;
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [6.2, 5.0, 7.2], lookAt: [0, 0.2, 0], fov: 32 });
  doc.grid = { size: 16, divisions: 16, color: '#242b38' };
  doc.objects.push(
    { id: 'sun', kind: 'sphere', position: [0, 0, 0], radius: 0.7, color: '#f5c451', material: 'emissive', opacity: 0 },
    { id: 'orbit-ring', kind: 'tube', points: circlePoints(radius, 96, 0), radius: 0.012, color: '#39414f', opacity: 0 },
    { id: 'system', kind: 'group', position: [0, 0, 0], opacity: 1 },
    { id: 'planet', kind: 'sphere', position: [radius, 0, 0], radius: 0.32, color: '#6e9bff', parent: 'system', opacity: 0 },
    { id: 'moon', kind: 'sphere', position: [radius + 0.8, 0, 0], radius: 0.12, color: '#44d7c4', parent: 'system', opacity: 0 },
    { id: 'math', kind: 'math', tex: spec.scene?.formula ?? "\\omega = \\frac{d\\theta}{dt}", at: [-820, 410], size: 32, color: '#f3f4f6', opacity: 0 },
    { id: 'columns-note', kind: 'screenText', text: 'columns of R = images of x and z', at: [-820, 55], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'A rotation about Y keeps the radius and changes the angle.', at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0 },
  );
  label(doc, 'sun', 'axis', at('setup', 0.2, 0), { screenOffset: [24, -30], color: '#f5c451' });
  label(doc, 'planet', 'planet', at('orbit', 0.4, 1), { screenOffset: [30, -20], color: '#6e9bff' });
  reveal(doc, 'sun', at('setup', 0, 0), { duration: 0.6 });
  reveal(doc, 'orbit-ring', at('setup', 0.3, 0), { duration: 0.7 });
  reveal(doc, 'planet', at('orbit', 0.1, 1), { duration: 0.6 });
  reveal(doc, 'moon', at('orbit', 0.4, 1), { duration: 0.6 });
  doc.actions.push({ target: 'system', property: 'rotation', at: at('orbit', 0, 1), duration: spec.scene?.duration ?? 6, to: [0, turns, 0], easing: 'linear' });
  reveal(doc, 'math', at('formula', 0, Math.min(2, spec.beats.length - 1)), { duration: 0.6 });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  return doc;
}

// ----------------------------------------------------------------- structure

function structureDocument(spec) {
  const at = anchorer(spec);
  const layers = spec.scene?.layers ?? [
    { label: 'input', color: 'blue' },
    { label: 'transform', color: 'green' },
    { label: 'attention', color: 'yellow' },
    { label: 'output', color: 'pink' },
  ];
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [6.6, 5.2, 7.2], lookAt: [0, 1.2, 0], fov: 30 });
  doc.grid = { size: 14, divisions: 14, color: '#242b38' };
  layers.forEach((layer, i) => {
    const id = `layer-${i}`;
    doc.objects.push({
      id, kind: 'box', position: [0, 0.35 + i * 0.62, 0], size: [3.4, 0.34, 2.2],
      color: color(layer.color, i % 2 ? 'green' : 'blue'), material: 'plastic', edges: true, opacity: 0,
    });
    label(doc, id, layer.label ?? id, at('labels', 0.15 + i * 0.12, 2), { screenOffset: [70, -10], color: color(layer.color, 'ink') });
    reveal(doc, id, at('layers', 0.12 + i * 0.14, 0), { duration: 0.6 });
    doc.actions.push({
      target: id, property: 'position', at: at('explode', 0, 1), duration: 1.2,
      from: [0, 0.35 + i * 0.62, 0], to: [0, 0.35 + i * 1.25, 0], easing: 'easeInOutCubic',
    });
  });
  doc.objects.push({
    id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'Explode the stack to see each layer on its own.',
    at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0,
  });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  return doc;
}

// ------------------------------------------------------------------- frustum

function frustumDocument(spec) {
  const at = anchorer(spec);
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [6.4, 4.6, 8.4], lookAt: [0, 1.2, 3.2], fov: 32 });
  doc.grid = { size: 18, divisions: 18, color: '#242b38' };
  const apex = [0, 1.6, 0];
  const near = 2.2;
  const far = 6.2;
  const nearW = 1.3;
  const nearH = 0.95;
  const farW = nearW * (far / near);
  const farH = nearH * (far / near);
  const corners = (z, w, h) => [
    [-w / 2, apex[1] - h / 2, z], [w / 2, apex[1] - h / 2, z],
    [w / 2, apex[1] + h / 2, z], [-w / 2, apex[1] + h / 2, z],
  ];
  const nearPts = corners(near, nearW, nearH);
  const farPts = corners(far, farW, farH);
  doc.objects.push(
    { id: 'apex', kind: 'sphere', position: apex, radius: 0.14, color: '#44d7c4', opacity: 0 },
    { id: 'near-plane', kind: 'polygon', points: nearPts, fill: '#6e9bff', stroke: '#6e9bff', opacity: 0 },
    { id: 'far-plane', kind: 'polygon', points: farPts, fill: '#e879b9', stroke: '#e879b9', opacity: 0 },
    { id: 'math', kind: 'math', tex: spec.scene?.formula ?? "\\tan(\\theta/2) = \\frac{h}{2d}", at: [-820, 410], size: 32, color: '#f3f4f6', opacity: 0 },
    { id: 'columns-note', kind: 'screenText', text: 'columns of R = images of x and z', at: [-820, 55], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'The frustum is the part of the view between the near and far planes.', at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0 },
  );
  farPts.forEach((point, i) => {
    doc.objects.push({ id: `edge-${i}`, kind: 'line', points: [apex, point], color: '#39414f', opacity: 0 });
    reveal(doc, `edge-${i}`, at('edges', 0.05 + i * 0.08, 1), { duration: 0.5 });
  });
  label(doc, 'apex', 'eye', at('setup', 0.2, 0), { screenOffset: [24, -30], color: '#44d7c4' });
  label(doc, 'near-plane', 'near', at('planes', 0.2, 1), { screenOffset: [-40, 30], color: '#6e9bff' });
  label(doc, 'far-plane', 'far', at('planes', 0.4, 1), { screenOffset: [40, -20], color: '#e879b9' });
  reveal(doc, 'apex', at('setup', 0, 0), { duration: 0.5 });
  reveal(doc, 'near-plane', at('planes', 0, 1), { duration: 0.6, to: 0.18 });
  reveal(doc, 'far-plane', at('planes', 0.25, 1), { duration: 0.6, to: 0.16 });
  doc.relations.push(
    { kind: 'measure', from: apex, to: [0, apex[1], near], offset: [1.1, 0, 0], label: 'near', labelSize: 16, color: '#6e9bff', revealAt: at('depth', 0, 2) },
    { kind: 'measure', from: apex, to: [0, apex[1], far], offset: [1.1, 0, 0], label: 'far', labelSize: 16, color: '#e879b9', revealAt: at('depth', 0.2, 2) },
  );
  reveal(doc, 'math', at('formula', 0, Math.min(3, spec.beats.length - 1)), { duration: 0.6 });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  return doc;
}

// -------------------------------------------------------------------- points

function pointsDocument(spec) {
  const at = anchorer(spec);
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [6.2, 5.4, 7.6], lookAt: [0, 1.0, 0], fov: 30 });
  doc.grid = { size: 14, divisions: 14, color: '#242b38' };
  const wave = (x, z) => 1.5 + 0.7 * Math.sin(x * 1.2) * Math.cos(z * 1.2) + 0.5 * Math.cos(x * 0.7 + z * 0.7);
  const positions = [];
  const colors = [];
  const step = 0.4;
  let lo = Infinity;
  let hi = -Infinity;
  const samples = [];
  for (let x = -3; x <= 3; x += step) {
    for (let z = -3; z <= 3; z += step) {
      const y = wave(x, z);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      samples.push([x, y, z]);
    }
  }
  samples.forEach(([x, y, z]) => {
    positions.push([x, y, z]);
    colors.push(mixHex('#2a4a8a', '#e879b9', (y - lo) / (hi - lo || 1)));
  });
  doc.objects.push({
    id: 'cloud', kind: 'instances', shape: 'sphere', radius: 0.055,
    positions, colors, opacity: 0,
  });
  doc.objects.push(
    { id: 'columns-note', kind: 'screenText', text: 'columns of R = images of x and z', at: [-820, 55], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'Every point is a sample; the shape is the set of samples.', at: [-820, -450], size: 22, color: '#7c8db5', align: 'left', opacity: 0 },
  );
  label(doc, 'cloud', 'point cloud', at('cloud', 0.4, 0), { screenOffset: [20, -20], color: '#e879b9' });
  reveal(doc, 'cloud', at('cloud', 0, 0), { duration: 1.2 });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  return doc;
}

// ------------------------------------------------------------- cross-section

function crossSectionDocument(spec) {
  const at = anchorer(spec);
  const slices = spec.scene?.slices ?? 12;
  const doc = baseDoc(spec, spec.scene?.camera ?? { position: [5.6, 4.4, 6.6], lookAt: [0, 0.8, 0], fov: 30 });
  doc.grid = { size: 12, divisions: 12, color: '#242b38' };
  for (let i = 0; i < slices; i++) {
    const id = `slice-${i}`;
    const t = i / Math.max(1, slices - 1);
    doc.objects.push({
      id, kind: 'cylinder', position: [0, 0.08 + i * 0.14, 0], radius: 1.0,
      height: 0.12, segments: 48, color: mixHex('#2a4a8a', '#44d7c4', t), opacity: 0,
    });
    reveal(doc, id, at('slices', 0.08 * i, 1), { duration: 0.35 });
  }
  doc.objects.push(
    { id: 'label-top', kind: 'screenText', text: 'top', at: [-820, 410], size: 24, color: '#44d7c4', align: 'left', opacity: 0 },
    { id: 'label-bottom', kind: 'screenText', text: 'bottom', at: [-820, -450], size: 24, color: '#6e9bff', align: 'left', opacity: 0 },
    { id: 'columns-note', kind: 'screenText', text: 'columns of R = images of x and z', at: [-820, 55], size: 20, color: '#9aa1ab', align: 'left', opacity: 0 },
    { id: 'note', kind: 'screenText', text: spec.scene?.caption ?? 'A solid can be read as a stack of cross-sections.', at: [-820, -500], size: 22, color: '#7c8db5', align: 'left', opacity: 0 },
  );
  reveal(doc, 'label-top', at('solid', 0.2, 0), { duration: 0.4 });
  reveal(doc, 'label-bottom', at('solid', 0.4, 0), { duration: 0.4 });
  reveal(doc, 'note', at('recap', 0, spec.beats.length - 1), { duration: 0.6 });
  return doc;
}

// ------------------------------------------------------------ generic adapter

function fmtValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

// Flatten a 2D-first visual into a few readable lines for a screen panel.
function panelLines(visual, beat) {
  switch (visual.kind) {
    case 'memory':
      return (visual.objects ?? []).map(o => {
        const fields = (o.fields ?? []).map(f => (typeof f === 'string' ? f : `${f.name}: ${f.value}`));
        return `${o.label ?? o.id}${fields.length ? ` — ${fields.join(', ')}` : ''}`;
      });
    case 'trace': {
      const vars = (visual.variables ?? []).map(v => `${v.name} = ${v.value}`);
      return [...String(visual.code ?? '').split('\n'), '', ...vars];
    }
    case 'graph': {
      const nodes = (visual.nodes ?? []).map(n => n.label ?? n.id);
      const edges = (visual.edges ?? []).map(e => `${e.from} → ${e.to}`);
      return [...nodes, '', ...edges];
    }
    case 'timeline':
      return (visual.messages ?? []).map(m => `${m.from} → ${m.to}: ${m.label ?? ''}`);
    case 'state-machine':
      return (visual.transitions ?? []).map(t => `${t.from} → ${t.to}  ${t.label ?? ''}`);
    case 'tree': {
      const lines = [];
      const walk = (node, depth) => {
        lines.push(`${'  '.repeat(depth)}${node.label ?? node.id}`);
        (node.children ?? []).forEach(child => walk(child, depth + 1));
      };
      if (visual.root) walk(visual.root, 0);
      return lines;
    }
    case 'before-after':
      return [
        `before: ${(visual.before?.points ?? []).join(', ')}`,
        `after: ${(visual.after?.points ?? []).join(', ')}`,
      ];
    case 'line-chart':
      return [`${(visual.labels ?? []).join('  ')}`, `${(visual.values ?? []).join('  ')}`];
    case 'number':
      return [`${visual.prefix ?? ''}${visual.value ?? ''}${visual.suffix ?? ''}`, visual.caption ?? ''];
    case 'table':
      return [
        (visual.columns ?? []).join('  |  '),
        ...(visual.rows ?? []).map(row => row.join('  |  ')),
      ];
    case 'definition':
      return [visual.meaning ?? '', visual.example ? `e.g. ${visual.example}` : ''];
    case 'annotated':
      return (visual.notes ?? []).map(n => `${n.text}`);
    case 'caveat':
      return [visual.heading ?? '', ...(visual.items ?? [])];
    default:
      return [beat.claim ?? ''];
  }
}

function clampText(lines, max = 14) {
  return lines.filter(line => line !== undefined && line !== null).slice(0, max).join('\n');
}

function genericDocument(spec) {
  const doc = {
    version: 1,
    background: '#12151c',
    shadows: false,
    camera: { fit: { padding: 1.45 }, fov: 36 },
    grid: { size: 16, divisions: 16, color: '#242b38' },
    narration: [],
    objects: [],
    relations: [],
    actions: [],
  };
  let previous = [];
  for (const [index, beat] of spec.beats.entries()) {
    const id = ident(beat.id ?? `beat_${index + 1}`);
    const cue = { cue: id };
    const visual = beat.visual ?? {};
    const nodes = visual.nodes ?? [];
    const local = [];
    const add = object => { doc.objects.push(object); local.push(object.id); return object; };
    const reveal = (target, offset = 0) => doc.actions.push({
      target, property: 'opacity', at: { cue: id, offset }, duration: 0.55, from: 0, to: 1,
    });
    const hidePrevious = () => {
      for (const target of previous) doc.actions.push({
        target, property: 'opacity', at: cue, duration: 0.25, from: 1, to: 0,
      });
    };
    hidePrevious();
    doc.narration.push({ id, text: beat.narration });

    const title = add({
      id: `${id}_title`, kind: 'screenText', text: visual.title ?? beat.claim ?? id,
      at: [-820, 440], size: 28, color: '#7c8db5', opacity: 0, align: 'left',
    });
    reveal(title.id);

    if (PANEL_KINDS.has(visual.kind)) {
      const card = add({
        id: `${id}_card`, kind: 'screenRect', at: [0, 40], size: [1180, 640],
        fill: '#171b24', stroke: '#2a3140', opacity: 0,
      });
      reveal(card.id, 0.05);
      const body = add({
        id: `${id}_body`, kind: 'screenText', text: clampText(panelLines(visual, beat)),
        at: [-560, 300], size: 24, color: '#d6dbe6', opacity: 0, align: 'left',
      });
      reveal(body.id, 0.2);
      const accent = add({
        id: `${id}_accent`, kind: 'torus', position: [0, 0, 0], radius: 1.1, tube: 0.06,
        color: color(visual.color, 'accent'), material: 'emissive', opacity: 0,
      });
      reveal(accent.id, 0.3);
      doc.actions.push({ target: accent.id, property: 'rotation', at: { cue: id, offset: 0.3 }, duration: 5, to: [0.4, Math.PI * 2, 0.2], easing: 'linear' });
    } else if (visual.kind === 'concept' || (visual.kind !== 'flow' && visual.kind !== 'compare' && nodes.length)) {
      const node = nodes[0] ?? { id: 'concept', label: visual.title ?? beat.claim, color: 'accent' };
      const object = add({
        id: `${id}_${node.id}`, kind: 'box', position: [0, 0, 0], size: [2.4, 1.2, 1],
        color: color(node.color, 'accent'), material: 'plastic', opacity: 0,
      });
      reveal(object.id);
      label(doc, object.id, node.label ?? node.id, cue, { offset: [0, 1.1, 0], color: color(node.color, 'accent'), size: 20 });
      local.push(`${id}_${node.id}_label`);
      if (node.detail) {
        const detail = add({
          id: `${id}_${node.id}_detail`, kind: 'screenText', text: node.detail,
          at: [-820, -360], size: 22, color: '#9aa1ab', opacity: 0, align: 'left',
        });
        reveal(detail.id, 0.2);
      }
    } else if (visual.kind === 'flow') {
      const n = nodes.length;
      const gap = 2.5;
      nodes.forEach((node, i) => {
        const x = (i - (n - 1) / 2) * gap;
        const object = add({
          id: `${id}_${node.id}`, kind: 'box', position: [x, 0, 0], size: [1.7, 1, 1],
          color: color(node.color, i === 0 ? 'blue' : 'green'), material: 'plastic', opacity: 0,
        });
        reveal(object.id, i * 0.12);
        label(doc, object.id, node.label ?? node.id, { cue: id, offset: 0.15 + i * 0.1 }, {
          offset: [0, 0.95, 0], color: color(node.color, 'ink'), size: 18,
        });
        local.push(`${id}_${node.id}_label`);
        if (i < n - 1) {
          const next = nodes[i + 1];
          const nx = (i + 1 - (n - 1) / 2) * gap;
          const arrow = add({
            id: `${id}_arrow_${i}`, kind: 'arrow', from: [x + 0.9, 0, 0], to: [nx - 0.9, 0, 0],
            width: 0.05, head: 0.25, color: '#7c8db5', material: 'emissive', opacity: 0,
          });
          reveal(arrow.id, 0.35 + i * 0.12);
        }
      });
    } else if (visual.kind === 'compare') {
      const left = visual.left ?? { title: 'A', points: [] };
      const right = visual.right ?? { title: 'B', points: [] };
      [left, right].forEach((side, i) => {
        const object = add({
          id: `${id}_side_${i}`, kind: 'box', position: [i ? 2.2 : -2.2, 0, 0],
          size: [2, 1, 1], color: i ? '#44d7c4' : '#6e9bff', material: 'plastic', opacity: 0,
        });
        reveal(object.id, i * 0.15);
        label(doc, object.id, side.title, { cue: id, offset: i * 0.15 }, {
          offset: [0, 0.95, 0], color: i ? '#44d7c4' : '#6e9bff', size: 20,
        });
        local.push(`${id}_side_${i}_label`);
        if (side.points?.length) {
          const points = add({
            id: `${id}_side_${i}_points`, kind: 'screenText', text: side.points.join('\n'),
            at: i ? [320, 120] : [-820, 120], size: 20, color: '#9aa1ab', opacity: 0, align: 'left',
          });
          reveal(points.id, 0.25 + i * 0.15);
        }
      });
    } else if (visual.kind === 'math') {
      add({ id: `${id}_math`, kind: 'math', tex: visual.tex ?? '', at: [0, 80], size: 28, color: '#f3f4f6', opacity: 0 });
      reveal(`${id}_math`, 0.2);
    } else if (visual.kind === 'code') {
      add({
        id: `${id}_code`, kind: 'screenText', text: visual.code ?? '',
        at: [-820, 300], size: 18, color: '#f3f4f6', opacity: 0, align: 'left',
      });
      reveal(`${id}_code`, 0.2);
    } else if (visual.kind === 'takeaways') {
      add({
        id: `${id}_list`, kind: 'screenText', text: (visual.items ?? []).join('\n'),
        at: [-820, 350], size: 24, color: '#f3f4f6', opacity: 0, align: 'left',
      });
      reveal(`${id}_list`, 0.2);
    }
    previous = local;
  }
  return doc;
}

// ------------------------------------------------------------------ dispatch

const BUILDERS = {
  projection: projectionDocument,
  transform: transformDocument,
  vectors: vectorsDocument,
  field: fieldDocument,
  orbit: orbitDocument,
  structure: structureDocument,
  frustum: frustumDocument,
  points: pointsDocument,
  'cross-section': crossSectionDocument,
};

export function compose3d(spec) {
  if (!Array.isArray(spec.beats) || !spec.beats.length) throw new Error('compose3d: beats must be a non-empty array');
  const kind = spec.scene?.kind;
  const build = kind ? BUILDERS[kind] : null;
  if (build) return build(spec);
  return genericDocument(spec);
}

export function writeDocument(spec, outFile) {
  const file = path.resolve(outFile);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(compose3d(spec), null, 2) + '\n', 'utf8');
  return file;
}
