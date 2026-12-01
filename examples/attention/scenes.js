// A clean 2D attention diagram. The row, the query and the weights are one
// layout; each scene adds one idea rather than moving everything at once.

const TOKENS = ['The', 'cat', 'sat', 'on', 'mat'];
const XS = s => s.row(5, { width: 1000, x: 650 });
const BAR_VALUES = [0.05, 0.18, 0.55, 0.18, 0.04];

function tokens(s, { at = -1, stagger = 0.08, out } = {}) {
  const xs = XS(s);
  TOKENS.forEach((word, i) => {
    const query = i === 2;
    s.box(word, {
      id: `t${i}`,
      x: xs[i],
      y: 380,
      w: 170,
      h: 92,
      size: 40,
      color: query ? 'accent' : 'blue',
      width: query ? 4 : 2,
      at: at < 0 ? -1 : at === 0 && i === 0 ? -1 : at + i * stagger,
      enter: 'pop',
      ...(out ? { out } : {}),
    });
  });
  return xs;
}

function scoreBars(s, { at = -1, out } = {}) {
  const start = at < 0 ? -1 : typeof at === 'number' ? at : s.time(at);
  s.bars(
    TOKENS.map((label, i) => ({ label, value: BAR_VALUES[i], color: i === 2 ? 'accent' : 'blue', at: start < 0 ? -1 : start + i * 0.06 })),
    {
      x: 760,
      y: 680,
      w: 1000,
      h: 180,
      max: 0.6,
      values: true,
      format: v => v.toFixed(2),
      labelSize: 28,
      valueSize: 24,
      ...(out ? { out } : {}),
    },
  );
}

function fullFormula(s, at) {
  return s.math(String.raw`\mathrm{softmax}\!\left(\frac{QK^{\top}}{\sqrt{d_k}}\right)V`, {
    id: 'formula',
    x: 1510,
    y: 390,
    size: 50,
    color: 'ink',
    at,
  });
}

export default {
  tokens(s) {
    s.text('attention', { x: 140, y: 120, size: 30, color: 'muted', align: 'left', at: -1 });
    tokens(s, { at: 0 });
    s.note('query', { x: 650, y: 290, color: 'accent', at: '#query' });
  },

  keys(s) {
    s.text('attention', { x: 140, y: 120, size: 30, color: 'muted', align: 'left', at: -1 });
    tokens(s);
    s.note('keys', { x: 220, y: 290, color: 'blue', at: '#keys' });
    s.annotate('t2', { type: 'circle', color: 'accent', at: -1 });
  },

  scores(s) {
    s.text('attention', { x: 140, y: 120, size: 30, color: 'muted', align: 'left', at: -1 });
    tokens(s);
    s.note('keys', { x: 220, y: 290, color: 'blue', at: -1 });
    scoreBars(s, { at: '#scores' });
    s.math(String.raw`\frac{QK^{\top}}{\sqrt{d_k}}`, { id: 'scoreFormula', x: 1510, y: 390, size: 52, color: 'ink', at: '#scores' });
  },

  weights(s) {
    s.text('attention', { x: 140, y: 120, size: 30, color: 'muted', align: 'left', at: -1 });
    tokens(s);
    scoreBars(s);
    s.math(String.raw`\frac{QK^{\top}}{\sqrt{d_k}}`, { id: 'scoreFormula', x: 1510, y: 390, size: 52, color: 'ink', at: -1, out: '#weights' });
    fullFormula(s, '#weights');
    s.note('softmax', { x: 1510, y: 490, color: 'accent', at: s.mark('weights') + 0.2 });
  },

  output(s) {
    s.text('attention', { x: 140, y: 120, size: 30, color: 'muted', align: 'left', at: -1 });
    tokens(s, { out: '#output' });
    scoreBars(s, { out: '#output' });
    fullFormula(s, -1);
    s.note('softmax', { x: 1510, y: 490, color: 'accent', at: -1 });
    s.arrow([760, 560], [760, 780], { at: '#output', color: 'accent', width: 5, bend: 0 });
    s.box('weighted sum of values', {
      id: 'out',
      x: 760,
      y: 845,
      w: 760,
      h: 86,
      size: 38,
      color: 'green',
      at: '#output',
      enter: 'pop',
    });
  },
};
