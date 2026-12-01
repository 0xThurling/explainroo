// Compile a semantic explanation spec into explainroo's script.md + scenes.js.
// The spec describes claims, relationships, focus, and data. The compiler owns
// layout, element count, reveal timing, and scene code.
import fs from 'node:fs';
import path from 'node:path';

const KINDS = new Set(['concept', 'flow', 'compare', 'code', 'bars', 'math', 'takeaways', 'check', 'memory', 'trace', 'graph', 'timeline', 'state-machine', 'tree', 'transform', 'before-after', 'line-chart', 'number', 'table', 'definition', 'annotated', 'caveat']);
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

function entityMap(spec) {
  return new Map((spec.entities ?? []).map(entity => [entity.id, entity]));
}

function nodesFor(spec, visual) {
  const map = entityMap(spec);
  const entries = visual.visible ?? (visual.nodes ?? []);
  return entries.map(entry => {
    const node = typeof entry === 'string' ? { id: entry } : entry;
    return { ...(map.get(node.id) ?? {}), ...node };
  });
}

function js(value) {
  return JSON.stringify(value);
}

function markerAfterFirstSentence(text, id) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  const match = clean.match(/^(.+?[.!?])(\s+)(.+)$/);
  if (match) return `${match[1]} [#${id}-focus] ${match[3]}`;
  // A single sentence has no later sentence to sit before, so the cue lands
  // mid-sentence instead of at the very end, where reveals would run past the
  // scene. Prefer a clause boundary if there is one.
  const clause = clean.match(/^(.+?[,;:])(\s+)(.+)$/);
  if (clause) return `${clause[1]} [#${id}-focus] ${clause[3]}`;
  const words = clean.split(' ');
  if (words.length > 8) {
    const at = Math.ceil(words.length * 0.55);
    return `${words.slice(0, at).join(' ')} [#${id}-focus] ${words.slice(at).join(' ')}`;
  }
  return `${clean} [#${id}-focus]`;
}

function nodeCode(sceneId, node, x, y, w, h, at, focus) {
  const isFocus = focus.includes(node.id);
  const options = `{ id: ${js(node.id)}, x: ${x}, y: ${y}, w: ${w}, h: ${h}, size: ${node.size ?? 40}, color: ${js(color(node.color, isFocus ? 'accent' : 'blue'))}, width: ${isFocus ? 4 : 2}, at: ${at}, enter: 'pop' }`;
  let code = `    s.box(${js(node.label ?? node.id)}, ${options});\n`;
  if (node.detail && focus.includes(node.id)) {
    code += `    s.note(${js(node.detail)}, { x: ${x}, y: (${y}) + (${h}) / 2 + 42, size: 28, at: ${at} });\n`;
  }
  return code;
}

function concept(spec, beat, sceneId, focusAt, previousVisible) {
  const node = nodesFor(spec, beat.visual)[0] ?? { id: 'thing', label: beat.claim };
  const focus = beat.visual.focus ?? [node.id];
  const persistent = previousVisible.has(node.id);
  const width = 'Math.min(560, w * 0.58)';
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(beat.visual.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += nodeCode(sceneId, node, 's.cx', 'top + h * 0.46', width, '170', persistent ? '-1' : '0', focus);
  if (beat.visual.caption) code += `    s.note(${js(beat.visual.caption)}, { x: s.cx, y: top + h * 0.82, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function flow(spec, beat, sceneId, focusAt, previousVisible) {
  const nodes = nodesFor(spec, beat.visual).slice(0, 8);
  if (!nodes.length) return concept(spec, beat, sceneId, focusAt, previousVisible);
  const edges = beat.visual.edges ?? [];
  const focus = beat.visual.focus ?? [];
  const all = spec.entities?.length ? spec.entities : nodes;
  const slots = new Map(all.map((entity, index) => [entity.id, index]));
  const n = all.length;
  const visible = new Set(nodes.map(node => node.id));
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(beat.visual.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  // Keep a flow in a centred band instead of pinning two boxes to the frame
  // edges. Slots stay stable when later beats persist the same entities.
  code += `    const span = Math.min(w * 0.82, ${Math.max(0, n - 1)} * 420);\n`;
  code += `    const step = ${n} > 1 ? span / ${Math.max(1, n - 1)} : 0;\n`;
  code += `    const xs = Array.from({ length: ${n} }, (_, i) => s.cx + (i - ${(n - 1) / 2}) * step);\n`;
  code += `    const bw = ${n} > 1 ? Math.min(240, step * 0.72) : Math.min(340, w * 0.4);\n`;
  code += `    const by = top + h * 0.46;\n`;
  nodes.forEach((node, i) => {
    const slot = slots.get(node.id) ?? i;
    const persistent = previousVisible.has(node.id);
    const at = persistent ? '-1' : `${i * 0.08}`;
    code += nodeCode(sceneId, node, `xs[${slot}]`, 'by', 'bw', '150', at, focus);
  });
  edges.forEach((edge) => {
    if (!visible.has(edge.from) || !visible.has(edge.to)) return;
    const fromSlot = slots.get(edge.from) ?? 0;
    const toSlot = slots.get(edge.to) ?? 0;
    const bend = edge.bend ?? (Math.abs(toSlot - fromSlot) > 1 ? -0.9 : 0);
    const longLabel = String(edge.label ?? '').length >= 9;
    code += `    s.arrow(${js(edge.from)}, ${js(edge.to)}, { at: ${js(focusAt)}, bend: ${bend}, label: ${js(edge.label ?? '')}, labelSide: 'above', labelOffset: ${longLabel ? 104 : 34}, labelSize: 26, color: 'muted', width: 4 });\n`;
  });
  for (const id of focus) code += `    s.annotate(${js(id)}, { type: ${js(beat.visual.annotation ?? 'underline')}, color: 'accent', padding: 18, at: ${js(focusAt)} });\n`;
  if (beat.visual.camera === 'focus' && focus[0]) code += `    s.focus(${js(focus[0])}, { at: 0.3 });\n`;
  if (beat.visual.caption) code += `    s.note(${js(beat.visual.caption)}, { x: s.cx, y: top + h * 0.86, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function compare(spec, beat, sceneId, focusAt) {
  const left = beat.visual.left ?? {};
  const right = beat.visual.right ?? {};
  let code = `    const {left: safeLeft, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(beat.visual.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.box(${js(left.title ?? 'Before')}, { id: 'left', x: safeLeft + w * 0.25, y: top + h * 0.36, w: Math.min(620, w * 0.4), h: 150, size: 40, color: 'blue', at: -1 });\n`;
  code += `    s.box(${js(right.title ?? 'After')}, { id: 'right', x: safeLeft + w * 0.75, y: top + h * 0.36, w: Math.min(620, w * 0.4), h: 150, size: 40, color: 'green', at: -1 });\n`;
  if (left.points?.length) code += `    s.list(${js(left.points)}, { x: safeLeft + w * 0.08, y: top + h * 0.52, size: 32, width: w * 0.34, bullet: 'dash', at: 0.5 });\n`;
  if (right.points?.length) code += `    s.list(${js(right.points)}, { x: safeLeft + w * 0.58, y: top + h * 0.52, size: 32, width: w * 0.34, bullet: 'check', at: 0.5 });\n`;
  return code;
}

function codeScene(beat, focusAt) {
  const visual = beat.visual;
  const highlight = visual.highlight?.length ? `, highlight: ${JSON.stringify(visual.highlight)}` : '';
  let code = `    s.text(${js(visual.title ?? beat.claim)}, { x: s.cx, y: s.safe.top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  const steps = visual.steps?.length
    ? `, steps: ${JSON.stringify(visual.steps)}`
    : '';
  if (steps) {
    code += `    s.code(${js(visual.steps.map(step => ({ code: step.code, at: step.at ?? 0.5, highlight: step.highlight })))}, { lang: ${js(visual.language ?? 'cs')}, title: ${js(visual.file ?? 'example.cs')}, x: s.cx, y: s.safe.top + s.safe.h * 0.5, w: Math.min(1180, s.safe.w * 0.84), size: ${visual.size ?? 28}, lineNumbers: true, at: 0 });\n`; 
  } else {
    code += `    s.code(${js(visual.code ?? '')}, { lang: ${js(visual.language ?? 'cs')}, title: ${js(visual.file ?? 'example.cs')}, x: s.cx, y: s.safe.top + s.safe.h * 0.5, w: Math.min(1180, s.safe.w * 0.84), size: ${visual.size ?? 28}, lineNumbers: true${highlight}, at: 0, reveal: 'lines' });\n`;
  }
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

function caveatScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? 'What this does not mean')}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.icon(${js(v.icon ?? 'triangle-alert')}, { x: s.cx, y: top + h * 0.25, size: 64, color: 'yellow', at: -1 });\n`;
  code += `    s.text(${js(v.heading ?? beat.claim)}, { x: s.cx, y: top + h * 0.37, size: 46, align: 'center', at: 0 });\n`;
  if (v.items?.length) code += `    s.list(${js(v.items)}, { x: s.cx - w * 0.3, y: top + h * 0.48, size: 32, width: w * 0.6, bullet: 'dash', bulletColor: 'yellow', stagger: 0.8, at: 0.4 });\n`;
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.86, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function checkScene(beat, focusAt) {
  const visual = beat.visual;
  let code = `    const {top, h} = s.safe;\n`;
  code += `    s.text(${js(visual.title ?? 'Check yourself')}, { x: s.cx, y: top + 80, size: 36, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.text(${js(visual.question ?? beat.narration)}, { id: 'check-question', x: s.cx, y: top + h * 0.4, size: 48, align: 'center', at: 0 });\n`;
  code += `    s.annotate('check-question', { type: 'underline', color: 'accent', padding: 18, at: 0.6 });\n`;
  code += `    s.text('answer', { x: s.cx - Math.min(450, s.safe.w * 0.31), y: top + h * 0.7 - 92, size: 24, color: 'green', align: 'left', at: ${js(focusAt)} });\n`;
  code += `    s.box(${js(visual.answer ?? '')}, { x: s.cx, y: top + h * 0.7, w: Math.min(900, s.safe.w * 0.62), h: 150, size: 38, color: 'green', at: ${js(focusAt)}, enter: 'pop' });\n`;
  return code;
}

function takeawaysScene(beat, focusAt) {
  const visual = beat.visual;
  let code = `    s.text(${js(visual.title ?? beat.claim)}, { x: s.cx, y: s.safe.top + 60, size: 50, align: 'center', at: -1 });\n`;
  code += `    s.list(${js(visual.items ?? [])}, { x: s.safe.left + s.safe.w * 0.12, y: s.safe.top + s.safe.h * 0.28, size: 38, width: s.safe.w * 0.76, bullet: 'number', bulletColor: 'accent', stagger: 1.2, at: 0.4 });\n`;
  if (visual.caption) code += `    s.note(${js(visual.caption)}, { x: s.cx, y: s.safe.top + s.safe.h * 0.82, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}


function memoryScene(beat, focusAt) {
  const v = beat.visual;
  const objects = (v.objects ?? []).slice(0, 4);
  const n = Math.max(1, objects.length);
  // Size each object from the safe width so wide slots never overlap; the gap
  // gives an arrow's label somewhere to sit between two objects.
  const gap = 96;
  const slot = `Math.min(340, (w - ${gap} * ${n - 1}) / ${n})`;
  const step = `(${slot} + ${gap})`;
  const xs = Array.from({length: n}, (_, i) => `s.cx + (${i} - ${(n - 1) / 2}) * ${step}`);
  let code = `    const {top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  objects.forEach((object, i) => {
    const at = i === 0 ? -1 : i * 0.12;
    const fields = object.fields ?? [];
    const cardBottom = 'top + h * 0.30 + 48';
    const fieldTop = 'top + h * 0.30 + 82';
    code += `    s.box(${js(object.label ?? object.id)}, { id: ${js(object.id)}, x: ${xs[i]}, y: top + h * 0.30, w: ${slot}, h: 96, size: 36, color: ${js(color(object.color, 'blue'))}, at: ${at} });\n`;
    if (fields.length) {
      const spineX = `(${xs[i]}) - (${slot}) / 2 + 40`;
      const last = `(${fieldTop}) + ${(fields.length - 1) * 40} + 12`;
      code += `    s.line([[${spineX}, ${cardBottom}], [${spineX}, ${last}]], { color: 'muted', width: 1.5, at: ${at} });\n`;
      fields.forEach((field, f) => {
        const text = typeof field === 'string' ? field : `${field.name}: ${field.value}`;
        const y = `(${fieldTop}) + ${f * 40}`;
        code += `    s.text(${js(String(f))}, { x: (${xs[i]}) - (${slot}) / 2 + 22, y: ${y}, size: 24, color: 'muted', align: 'left', at: ${i === 0 ? -1 : at + 0.12} });\n`;
        code += `    s.text(${js(text)}, { x: (${xs[i]}) - (${slot}) / 2 + 54, y: ${y}, size: 26, color: 'ink', align: 'left', at: ${i === 0 ? -1 : at + 0.12} });\n`;
      });
    }
  });
  for (const ref of v.references ?? []) {
    code += `    s.arrow(${js(ref.from)}, ${js(ref.to)}, { at: ${js(focusAt)}, label: ${js(ref.label ?? '')}, labelSize: 24, labelSide: 'above', color: 'muted' });\n`;
  }
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.84, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function traceScene(beat, focusAt) {
  const v = beat.visual;
  const vars = v.variables ?? [];
  const panelW = 'Math.min(430, w * 0.28)';
  const panelX = 's.cx + w * 0.27';
  const panelTop = 'top + h * 0.29';
  const panelH = `Math.max(240, ${126 + vars.length * 56})`;
  let code = `    const {top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.code(${js(v.code ?? '')}, { lang: ${js(v.language ?? 'js')}, title: ${js(v.file ?? 'trace.js')}, x: s.cx - w * 0.17, y: top + h * 0.52, w: Math.min(980, w * 0.56), size: ${v.size ?? 26}, lineNumbers: true, highlight: ${JSON.stringify(v.highlight ?? [])}, at: 0 });\n`;
  if (vars.length) {
    code += `    s.box({ x: ${panelX}, y: ${panelTop} + (${panelH}) / 2, w: ${panelW}, h: ${panelH}, fill: 'surface', border: false, radius: 20, at: 0.2 });\n`;
    code += `    s.text('state', { x: ${panelX}, y: ${panelTop} + 38, size: 30, color: 'accent', at: 0.2 });\n`;
    code += `    s.line([[${panelX} - (${panelW}) / 2 + 28, ${panelTop} + 64], [${panelX} + (${panelW}) / 2 - 28, ${panelTop} + 64]], { color: 'muted', width: 2, at: 0.25 });\n`;
    vars.forEach((item, i) => {
      const y = `${panelTop} + 96 + ${i * 56}`;
      code += `    s.text(${js(item.name)}, { x: ${panelX} - (${panelW}) / 2 + 28, y: ${y}, size: 26, color: 'muted', align: 'left', at: ${js(focusAt)} });\n`;
      code += `    s.text(${js(String(item.value))}, { x: ${panelX} + (${panelW}) / 2 - 28, y: ${y}, size: 26, color: 'ink', align: 'right', at: ${js(focusAt)} });\n`;
      code += `    s.line([[${panelX} - (${panelW}) / 2 + 24, ${y} + 24], [${panelX} + (${panelW}) / 2 - 24, ${y} + 24]], { color: 'muted', width: 1, at: ${js(focusAt)} });\n`;
    });
  }
  if (v.output) {
    code += `    s.box(${js(String(v.output))}, { x: s.cx - w * 0.17, y: top + h * 0.82, w: Math.min(980, w * 0.56), h: 76, size: 26, color: 'green', at: ${js(focusAt)} });\n`;
  }
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.92, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function graphScene(beat, focusAt) {
  const v = beat.visual;
  const nodes = (v.nodes ?? []).slice(0, 8);
  const n = nodes.length;
  const r = 280;
  let code = `    const {top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  nodes.forEach((node, i) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / Math.max(1, n);
    const x = node.x ?? `s.cx + Math.cos(${angle}) * ${r}`;
    const y = node.y ?? `s.cy + Math.sin(${angle}) * ${r * 0.72}`;
    code += `    s.box(${js(node.label ?? node.id)}, { id: ${js(node.id)}, x: ${x}, y: ${y}, w: 230, h: 82, size: 28, color: ${js(color(node.color, 'blue'))}, at: ${i * 0.08} });\n`;
  });
  for (const edge of v.edges ?? []) {
    code += `    s.arrow(${js(edge.from)}, ${js(edge.to)}, { at: ${js(focusAt)}, label: ${js(edge.label ?? '')}, labelSize: 22, color: 'muted', bend: ${edge.bend ?? 0.12}, width: 3 });\n`;
  }
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.9, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function timelineScene(beat, focusAt) {
  const v = beat.visual;
  const actors = (v.actors ?? []).slice(0, 4);
  const n = actors.length;
  const xs = n ? Array.from({length: n}, (_, i) => `s.cx + (${i} - ${(n - 1) / 2}) * (s.safe.w * 0.7 / ${Math.max(1, n)})`) : [];
  let code = `    const {top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  actors.forEach((actor, i) => {
    code += `    s.box(${js(actor.label ?? actor.id)}, { id: ${js(actor.id)}, x: ${xs[i]}, y: top + h * 0.2, w: 220, h: 72, size: 26, color: ${js(color(actor.color, 'blue'))}, at: ${i * 0.08} });\n`;
    code += `    s.line([[${xs[i]}, top + h * 0.2 + 40], [${xs[i]}, top + h * 0.9]], { color: 'muted', width: 2, at: -1 });\n`;
  });
  (v.messages ?? []).forEach((message, i) => {
    const from = actors.findIndex(actor => actor.id === message.from);
    const to = actors.findIndex(actor => actor.id === message.to);
    const y = `top + h * 0.36 + ${i} * Math.min(84, (h * 0.46) / ${Math.max(1, (v.messages ?? []).length)})`;
    const toneName = message.color ?? actors[from]?.color ?? 'accent';
    const tone = color(toneName, 'accent');
    const labelTone = toneName === 'yellow' ? color('accent') : tone;
    code += `    s.arrow([${xs[from] ?? 's.cx'}, ${y}], [${xs[to] ?? 's.cx'}, ${y}], { at: ${js(focusAt)}, label: ${js(`${i + 1}. ${message.label ?? ''}`)}, labelSize: 26, color: ${js(tone)}, labelColor: ${js(labelTone)}, width: 3, head: 'end' });\n`;
  });
  return code;
}

function stateMachineScene(beat, focusAt) {
  const v = beat.visual;
  const nodes = (v.states ?? []).slice(0, 6);
  const n = nodes.length;
  const r = 280;
  let code = `    const {top, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  nodes.forEach((node, i) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / Math.max(1, n);
    code += `    s.circle({ id: ${js(node.id)}, x: s.cx + Math.cos(${angle}) * ${r}, y: s.cy + Math.sin(${angle}) * ${r * 0.7}, r: 88, label: ${js(node.label ?? node.id)}, size: 30, color: ${js(color(node.color, 'blue'))}, at: ${i * 0.1} });\n`;
  });
  for (const edge of v.transitions ?? []) {
    code += `    s.arrow(${js(edge.from)}, ${js(edge.to)}, { at: ${js(focusAt)}, label: ${js(edge.label ?? '')}, labelSize: 26, color: 'muted', bend: 0.3 });\n`;
  }
  return code;
}

function treeScene(beat, focusAt) {
  const v = beat.visual;
  const root = v.root ?? v.nodes?.[0];
  if (!root) return concept({title: beat.claim, nodes: [{id: 'root', label: beat.claim}]}, beat, beat.id, focusAt, new Set());
  let leaf = 0;
  let code = `    const {top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  const walkTree = (node, depth) => {
    const children = node.children ?? [];
    let x;
    if (!children.length) x = leaf++;
    else {
      const xs = children.map(child => walkTree(child, depth + 1));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    node.__x = x;
    node.__depth = depth;
    return x;
  };
  walkTree(root, 0);
  const leaves = Math.max(1, leaf);
  const path = new Set(v.path ?? []);
  const stepOf = new Map((v.path ?? []).map((id, i) => [id, i + 1]));
  const walkDraw = node => {
    const x = `s.cx + (${node.__x} - ${(leaves - 1) / 2}) * Math.min(220, w * 0.7 / ${leaves})`;
    const y = `top + h * 0.22 + ${node.__depth} * Math.min(140, h * 0.2)`;
    const onPath = path.has(node.id);
    const nodeColor = onPath ? color(v.pathColor, 'accent') : color(node.color, 'blue');
    const label = stepOf.has(node.id) ? `${stepOf.get(node.id)} · ${node.label ?? node.id}` : (node.label ?? node.id);
    code += `    s.box(${js(label)}, { id: ${js(node.id)}, x: ${x}, y: ${y}, w: 210, h: 74, size: ${onPath ? 24 : 26}, color: ${js(nodeColor)}, at: ${node.__depth * 0.18} });\n`;
    // Draw the whole subtree first: an arrow may only refer to an id that has
    // already been drawn.
    (node.children ?? []).forEach(child => walkDraw(child));
    (node.children ?? []).forEach(child => {
      const accent = onPath && path.has(child.id);
      code += `    s.arrow(${js(node.id)}, ${js(child.id)}, { at: ${js(focusAt)}, color: ${js(accent ? color(v.pathColor, 'accent') : 'muted')}, width: ${accent ? 5 : 3} });\n`;
    });
  };
  walkDraw(root);
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.9, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function transformScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  const ox = 's.cx - w * 0.03';
  const oy = 'top + h * 0.55';
  code += `    s.line([[${ox} - 300, ${oy}], [${ox} + 300, ${oy}]], { color: 'muted', width: 2, at: -1 });\n`;
  code += `    s.line([[${ox}, ${oy} - 210], [${ox}, ${oy} + 210]], { color: 'muted', width: 2, at: -1 });\n`;
  (v.vectors ?? []).forEach((vector, i) => {
    code += `    s.arrow([${ox}, ${oy}], [${ox} + ${vector.x} * 100, ${oy} - ${vector.y} * 100], { at: ${i * 0.12}, label: ${js(vector.label ?? '')}, labelSize: 24, color: ${js(color(vector.color, i === 0 ? 'blue' : 'green'))}, width: 5 });\n`;
  });
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.88, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function beforeAfterScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.box(${js(v.before?.title ?? 'Before')}, { x: left + w * 0.24, y: top + h * 0.4, w: Math.min(600, w * 0.36), h: 160, size: 38, color: 'blue', at: 0 });\n`;
  code += `    s.box(${js(v.after?.title ?? 'After')}, { x: left + w * 0.76, y: top + h * 0.4, w: Math.min(600, w * 0.36), h: 160, size: 38, color: 'green', at: 0.15 });\n`;
  code += `    s.arrow([left + w * 0.42, top + h * 0.4], [left + w * 0.58, top + h * 0.4], { at: ${js(focusAt)}, label: ${js(v.label ?? 'change')}, color: 'accent', width: 4 });\n`;
  if (v.before?.points?.length) code += `    s.list(${js(v.before.points)}, { x: left + w * 0.08, y: top + h * 0.58, size: 30, width: w * 0.32, bullet: 'dash', at: ${js(focusAt)} });\n`;
  if (v.after?.points?.length) code += `    s.list(${js(v.after.points)}, { x: left + w * 0.6, y: top + h * 0.58, size: 30, width: w * 0.32, bullet: 'check', at: ${js(focusAt)} });\n`;
  return code;
}

function lineChartScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {top, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.lineChart(${js(v.series ?? v.values ?? [])}, { x: s.cx, y: top + h * 0.56, w: s.safe.w * 0.7, h: h * 0.48, labels: ${js(v.labels ?? [])}, at: 0.2, ...${js(v.options ?? {})} });\n`;
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.9, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function numberScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {top, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 60, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    s.number(${js(v.value ?? 0)}, { x: s.cx, y: top + h * 0.48, size: ${v.size ?? 110}, prefix: ${js(v.prefix ?? '')}, suffix: ${js(v.suffix ?? '')}, at: 0.2 });\n`;
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.8, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function tableScene(beat, focusAt) {
  const v = beat.visual;
  const columns = v.columns ?? [];
  const rows = v.rows ?? [];
  const tableW = 's.safe.w * 0.78';
  const cells = `s.grid(${columns.length}, ${rows.length + 1}, { x: s.cx, y: s.safe.top + s.safe.h * 0.52, w: ${tableW}, h: s.safe.h * 0.56 })`;
  const colCount = Math.max(1, columns.length);
  const first = 0;
  const last = Math.max(0, columns.length - 1);
  const rule = index => `[[cells[${first}].x - cells[${first}].w / 2, cells[${index}].y + cells[${index}].h / 2], [cells[${last}].x + cells[${last}].w / 2, cells[${index}].y + cells[${index}].h / 2]]`;
  let code = `    const {top, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  code += `    const cells = ${cells};\n`;
  if (columns.length) {
    // A quiet header card and a rule above the data.
    code += `    s.box({ x: s.cx, y: cells[0].y, w: ${tableW}, h: cells[0].h, fill: 'surface', border: false, radius: 14, at: -1 });\n`;
    code += `    s.line(${rule(0)}, { color: 'muted', width: 3, at: 0.05 });\n`;
    for (let r = 0; r < rows.length - 1; r++) {
      code += `    s.line(${rule((r + 1) * columns.length)}, { color: 'muted', width: 2, at: 0.15 + ${r} * 0.1 });\n`;
    }
  }
  // Highlighted rows get a card and a left accent bar before their text.
  for (const r of v.highlight ?? []) {
    if (r < 0 || r >= rows.length) continue;
    const idx = (r + 1) * columns.length;
    const at = `0.2 + ${r} * 0.35`;
    code += `    s.box({ x: s.cx, y: cells[${idx}].y, w: ${tableW}, h: cells[${idx}].h, fill: 'surface', border: false, radius: 12, at: ${at} });\n`;
    code += `    s.line([[cells[${first}].x - cells[${first}].w / 2, cells[${idx}].y - cells[${idx}].h / 2], [cells[${first}].x - cells[${first}].w / 2, cells[${idx}].y + cells[${idx}].h / 2]], { color: 'accent', width: 6, at: ${at} });\n`;
  }
  columns.forEach((column, c) => {
    code += `    s.text(${js(String(column))}, { x: cells[${c}].x, y: cells[${c}].y, size: 30, align: 'center', bold: true, at: 0.1 });\n`;
  });
  rows.forEach((row, r) => {
    row.forEach((value, c) => {
      const index = (r + 1) * columns.length + c;
      const color = v.highlight?.includes(r) ? 'accent' : 'ink';
      code += `    s.text(${js(String(value))}, { id: ${js(`cell-${r}-${c}`)}, x: cells[${index}].x, y: cells[${index}].y, size: 28, align: 'center', color: ${js(color)}, at: 0.2 + ${r} * 0.35 });\n`;
    });
  });
  if (v.caption) code += `    s.note(${js(v.caption)}, { x: s.cx, y: top + h * 0.9, size: 28, at: ${js(focusAt)} });\n`;
  return code;
}

function definitionScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {top, h} = s.safe;\n`;
  code += `    s.icon(${js(v.icon ?? 'book-open')}, { x: s.cx, y: top + h * 0.17, size: 64, color: 'accent', at: -1 });\n`;
  code += `    s.text(${js(v.term ?? v.title ?? beat.claim)}, { x: s.cx, y: top + h * 0.36, size: 64, align: 'center', at: -1 });\n`;
  code += `    s.line([[s.cx - 150, top + h * 0.44], [s.cx + 150, top + h * 0.44]], { color: 'accent', width: 4, at: 0.1 });\n`;
  code += `    s.text(${js(v.meaning ?? '')}, { x: s.cx, y: top + h * 0.53, size: 38, align: 'center', at: 0.2 });\n`;
  if (v.example) code += `    s.note(${js(v.example)}, { x: s.cx, y: top + h * 0.76, size: 30, at: ${js(focusAt)} });\n`;
  return code;
}

function annotatedScene(beat, focusAt) {
  const v = beat.visual;
  let code = `    const {left, top, w, h} = s.safe;\n`;
  code += `    s.text(${js(v.title ?? beat.claim)}, { x: s.cx, y: top + 44, size: 34, color: 'muted', align: 'center', at: -1 });\n`;
  const notes = v.notes ?? [];
  const centerY = `top + h * 0.52`;
  const subjectW = `Math.min(760, w * 0.42)`;
  if (v.image) {
    code += `    s.image(${js(v.image)}, { x: s.cx, y: ${centerY}, w: Math.min(1000, w * 0.62), frame: 'card', at: 0 });\n`;
  } else {
    code += `    s.box(${js(v.subject ?? beat.claim)}, { id: 'subject', x: s.cx, y: ${centerY}, w: ${subjectW}, h: 180, size: 40, color: 'blue', at: 0 });\n`;
  }
  notes.forEach((note, i) => {
    const side = note.side ?? (i % 2 ? 'right' : 'left');
    const x = side === 'left' ? `left + w * 0.25` : `left + w * 0.75`;
    const align = side === 'left' ? 'right' : 'left';
    const edge = side === 'left' ? `s.cx - ${subjectW} / 2` : `s.cx + ${subjectW} / 2`;
    const y = `${centerY} + (${i} - ${(notes.length - 1) / 2}) * 64`;
    code += `    s.line([[${edge}, ${y}], [${x}, ${y}]], { color: 'muted', width: 2, at: ${js(focusAt)} });\n`;
    code += `    s.note(${js(note.text)}, { x: ${x}, y: ${y}, size: 26, align: '${align}', at: ${js(focusAt)} });\n`;
  });
  return code;
}


// Shared editorial chrome: a scene number and accent rule at the top-left.
// The numbered sequence gives a live explainer a sense of progress without
// competing with the centred scene title.
function sceneChrome(index, total) {
  const label = String(index + 1).padStart(2, '0');
  const count = String(total ?? index + 1).padStart(2, '0');
  return `    s.text(${js(label)}, { x: s.safe.left + 46, y: s.safe.top + 40, size: 24, color: 'accent', align: 'left', at: -1 });\n`
    + `    s.text(${js(`/ ${count}`)}, { x: s.safe.left + 88, y: s.safe.top + 40, size: 24, color: 'muted', align: 'left', at: -1 });\n`
    + `    s.line([[s.safe.left + 46, s.safe.top + 64], [s.safe.left + 150, s.safe.top + 64]], { color: 'accent', width: 3, at: -1 });\n`;
}

// A claim line under the title. The narration says the long version; the
// claim gives the viewer one sentence to hold while the picture changes.
function claimLine(beat, visual) {
  const skip = new Set(['check', 'takeaways', 'definition']);
  if (skip.has(visual.kind)) return '';
  const title = visual.title ?? beat.claim;
  if (!beat.claim || beat.claim === title) return '';
  const y = visual.kind === 'number' ? 's.safe.top + 96' : 's.safe.top + 80';
  return `    s.text(${js(beat.claim)}, { x: s.cx, y: ${y}, size: 24, color: 'muted', align: 'center', at: -1, maxWidth: s.safe.w * 0.78 });\n`;
}

export function lintSpec(spec) {
  const warnings = [];
  if (!spec.audience) warnings.push('missing audience');
  if (!spec.prerequisites?.length) warnings.push('missing prerequisites');
  if (!spec.misconceptions?.length) warnings.push('missing misconceptions');
  if (!spec.check) warnings.push('missing check question');
  (spec.beats ?? []).forEach((beat, index) => {
    if (beat.visual?.kind === 'flow' && !beat.visual.edges?.length) {
      warnings.push(`beat ${beat.id ?? index}: flow has no edges`);
    }
  });
  return warnings;
}

export function compose(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('compose: expected a JSON object');
  if (!Array.isArray(spec.beats) || !spec.beats.length) throw new Error('compose: beats must be a non-empty array');
  const ids = new Set();
  const sections = [];
  let previousVisible = new Set();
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
    let body = `  ${id}(s) {\n${beat.visual.camera === 'focus' ? '' : '    s.camera([]);\n'}`;
    body += `    // ${beat.claim ?? ''}\n`;
    body += sceneChrome(index, spec.beats.length);
    if (visual.kind === 'concept') body += concept(spec, beat, id, focusAt, previousVisible);
    else if (visual.kind === 'flow') body += flow(spec, beat, id, focusAt, previousVisible);
    else if (visual.kind === 'compare') body += compare(spec, beat, id, focusAt);
    else if (visual.kind === 'code') body += codeScene(beat, focusAt);
    else if (visual.kind === 'bars') body += barsScene(beat, focusAt);
    else if (visual.kind === 'math') body += mathScene(beat, focusAt);
    else if (visual.kind === 'takeaways') body += takeawaysScene(beat, focusAt);
    else if (visual.kind === 'check') body += checkScene(beat, focusAt);
    else if (visual.kind === 'memory') body += memoryScene(beat, focusAt);
    else if (visual.kind === 'trace') body += traceScene(beat, focusAt);
    else if (visual.kind === 'graph') body += graphScene(beat, focusAt);
    else if (visual.kind === 'timeline') body += timelineScene(beat, focusAt);
    else if (visual.kind === 'state-machine') body += stateMachineScene(beat, focusAt);
    else if (visual.kind === 'tree') body += treeScene(beat, focusAt);
    else if (visual.kind === 'transform') body += transformScene(beat, focusAt);
    else if (visual.kind === 'before-after') body += beforeAfterScene(beat, focusAt);
    else if (visual.kind === 'line-chart') body += lineChartScene(beat, focusAt);
    else if (visual.kind === 'number') body += numberScene(beat, focusAt);
    else if (visual.kind === 'table') body += tableScene(beat, focusAt);
    else if (visual.kind === 'definition') body += definitionScene(beat, focusAt);
    else if (visual.kind === 'annotated') body += annotatedScene(beat, focusAt);
    else if (visual.kind === 'caveat') body += caveatScene(beat, focusAt);
    body += claimLine(beat, visual);
    body += `  },`;
    scenes.push(body);
    const currentIds = visual.visible ?? (visual.nodes ?? []).map(node => (typeof node === 'string' ? node : node.id));
    previousVisible = new Set(currentIds);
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
    watermark: spec.watermark ?? video.watermark ?? false,
  };
  fs.writeFileSync(videoPath, JSON.stringify(video, null, 2) + '\n', 'utf8');
  return { dir, ...result };
}
