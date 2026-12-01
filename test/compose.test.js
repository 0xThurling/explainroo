import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { compose, writeProject } from '../src/compose.js';
import { compose3d } from '../src/compose3d.js';

const SPEC = {
  title: 'Test explanation',
  beats: [
    {
      id: 'one',
      claim: 'A class bundles state and behavior.',
      narration: 'A class bundles state and behavior. It is a blueprint.',
      visual: { kind: 'concept', nodes: [{ id: 'thing', label: 'Thing', detail: 'state' }], focus: ['thing'] },
    },
    {
      id: 'two',
      claim: 'Two connected things.',
      narration: 'One thing connects to another.',
      visual: {
        kind: 'flow',
        nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }],
        edges: [{ from: 'a', to: 'b', label: 'to' }],
        focus: ['b'],
      },
    },
  ],
};

test('compose emits raw scene expressions and cue markers', () => {
  const result = compose(SPEC);
  assert.match(result.script, /## one/);
  assert.match(result.script, /\[#one-focus\]/);
  assert.match(result.scenes, /x: s\.cx/);
  assert.doesNotMatch(result.scenes, /"x":"s\.cx"/);
  assert.match(result.scenes, /s\.arrow\("a", "b"/);
});

test('compose3d emits a motion document with narration and actions', () => {
  const doc = compose3d(SPEC);
  assert.equal(doc.narration.length, 2);
  assert.ok(doc.objects.length > 0);
  assert.ok(doc.actions.some(action => action.property === 'opacity'));
  assert.ok(doc.camera.fit);
});

const VISUALS = {
  concept: { nodes: [{ id: 'a', label: 'A' }] },
  flow: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] },
  compare: { left: { title: 'A', points: ['x'] }, right: { title: 'B', points: ['y'] } },
  code: { code: 'x = 1' },
  bars: { data: [{ label: 'a', value: 1 }] },
  math: { tex: 'x' },
  takeaways: { items: ['a'] },
  check: { question: 'Q?', answer: 'A' },
  memory: { objects: [{ id: 'a', label: 'A', fields: ['x'] }] },
  trace: { code: 'let x = 1;', variables: [{ name: 'x', value: '1' }] },
  graph: { nodes: [{ id: 'a', label: 'A' }], edges: [] },
  timeline: { actors: [{ id: 'a', label: 'A' }], messages: [] },
  'state-machine': { states: [{ id: 'a', label: 'A' }], transitions: [] },
  tree: { root: { id: 'r', label: 'R', children: [{ id: 'c', label: 'C' }] } },
  transform: { vectors: [{ x: 1, y: 1, label: 'v' }] },
  'before-after': { before: { title: 'B' }, after: { title: 'A' } },
  'line-chart': { values: [1, 2], labels: ['a', 'b'] },
  number: { value: 1 },
  table: { columns: ['A'], rows: [['1']] },
  definition: { term: 'T', meaning: 'M' },
  annotated: { subject: 'S', notes: [{ text: 'n' }] },
  caveat: { heading: 'Not this', items: ['a'] },
};

test('compose renders every 2D archetype', () => {
  for (const [kind, visual] of Object.entries(VISUALS)) {
    const spec = {
      title: `Archetype ${kind}`,
      beats: [{ id: 'beat', claim: kind, narration: `An example of ${kind}.`, visual: { kind, ...visual } }],
    };
    const result = compose(spec);
    assert.match(result.scenes, /\(s\) =>|\(s\) \{/, `missing scene body for ${kind}`);
    assert.doesNotMatch(result.scenes, /s\.express/, `graphScene leaked a runtime symbol for ${kind}`);
    assert.match(result.script, /\[#beat-focus\]/, `missing focus marker for ${kind}`);
  }
});

const THREE_BEATS = ['setup', 'basis', 'apply', 'result', 'formula', 'check', 'recap'].map(id => ({
  id,
  claim: id,
  narration: `The ${id} beat.`,
  visual: { kind: 'transform' },
}));

test('compose3d renders every full-scene 3D archetype', () => {
  const kinds = ['projection', 'transform', 'vectors', 'field', 'orbit', 'structure', 'frustum', 'points', 'cross-section'];
  for (const kind of kinds) {
    const doc = compose3d({ title: `3D ${kind}`, engine: '3d', scene: { kind }, beats: THREE_BEATS });
    assert.ok(doc.objects.length > 0, `${kind} has no objects`);
    assert.ok(doc.actions.length > 0, `${kind} has no actions`);
    assert.equal(doc.narration.length, THREE_BEATS.length);
  }
  const transform = compose3d({ title: '3D transform', engine: '3d', scene: { kind: 'transform', angle: 45 }, beats: THREE_BEATS });
  assert.ok(transform.actions.some(action => action.property === 'rotation'));
});

test('compose3d falls back to a screen panel for 2D-first kinds', () => {
  const doc = compose3d({
    title: 'Fallbacks',
    engine: '3d',
    beats: [
      { id: 'memory', claim: 'Memory', narration: 'A memory layout.', visual: { kind: 'memory', objects: [{ id: 'a', label: 'A', fields: ['x'] }] } },
      { id: 'table', claim: 'Table', narration: 'A table.', visual: { kind: 'table', columns: ['A'], rows: [['1']] } },
    ],
  });
  assert.ok(doc.objects.some(object => object.kind === 'screenRect'));
  assert.ok(doc.objects.filter(object => object.kind === 'screenText').length >= 2);
});


test('writeProject turns the watermark off by default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explainroo-compose-'));
  try {
    writeProject({
      title: 'No watermark',
      beats: [{
        id: 'one',
        claim: 'A claim below the title.',
        narration: 'The narration says more.',
        visual: { kind: 'concept', title: 'A separate title', nodes: [{ id: 'x', label: 'X' }] },
      }],
    }, dir);
    const video = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
    assert.equal(video.watermark, false);
    const scenes = fs.readFileSync(path.join(dir, 'scenes.js'), 'utf8');
    assert.match(scenes, /s\.safe\.top \+ 80/);
    assert.match(scenes, /A claim below the title\./);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});


test('concept and flow keep node labels and details', () => {
  const result = compose({
    title: 'Node labels',
    beats: [
      { id: 'one', claim: 'One node.', narration: 'One node.', visual: { kind: 'concept', nodes: [{ id: 'animal', label: 'Animal', detail: 'Name · Age' }] } },
      { id: 'two', claim: 'Two nodes.', narration: 'Two nodes.', visual: { kind: 'flow', nodes: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }], edges: [{ from: 'a', to: 'b', label: 'inherits' }] } },
    ],
  });
  assert.match(result.scenes, /s\.box\("Animal"/);
  assert.match(result.scenes, /Name · Age/);
  assert.match(result.scenes, /s\.box\("Alpha"/);
  assert.match(result.scenes, /s\.box\("Beta"/);
  assert.match(result.scenes, /const span = Math\.min/);
});
