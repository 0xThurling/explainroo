import test from 'node:test';
import assert from 'node:assert/strict';
import { compose } from '../src/compose.js';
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
