// Compile the same semantic beats into a motion document for the Three.js
// runtime. This is the 3D adapter; it intentionally favors few objects, labels,
// and a fitted camera over a full hand-authored 3D scene.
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

export function compose3d(spec) {
  if (!Array.isArray(spec.beats) || !spec.beats.length) throw new Error('compose3d: beats must be a non-empty array');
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

    if (visual.kind === 'concept' || (visual.kind !== 'flow' && visual.kind !== 'compare' && nodes.length)) {
      const node = nodes[0] ?? { id: 'concept', label: visual.title ?? beat.claim, color: 'accent' };
      const object = add({
        id: `${id}_${node.id}`, kind: 'box', position: [0, 0, 0], size: [2.4, 1.2, 1],
        color: color(node.color, 'accent'), material: 'plastic', opacity: 0,
      });
      reveal(object.id);
      doc.relations.push({
        kind: 'label', id: `${id}_${node.id}_label`, target: object.id,
        text: node.label ?? node.id, offset: [0, 1.1, 0], color: color(node.color, 'accent'),
        size: 20, revealAt: cue,
      });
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
        doc.relations.push({
          kind: 'label', id: `${id}_${node.id}_label`, target: object.id,
          text: node.label ?? node.id, offset: [0, 0.95, 0],
          color: color(node.color, 'ink'), size: 18, revealAt: { cue: id, offset: 0.15 + i * 0.1 },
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
        doc.relations.push({
          kind: 'label', id: `${id}_side_${i}_label`, target: object.id,
          text: side.title, offset: [0, 0.95, 0], color: i ? '#44d7c4' : '#6e9bff',
          size: 20, revealAt: { cue: id, offset: i * 0.15 },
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

export function writeDocument(spec, outFile) {
  const file = path.resolve(outFile);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(compose3d(spec), null, 2) + '\n', 'utf8');
  return file;
}
