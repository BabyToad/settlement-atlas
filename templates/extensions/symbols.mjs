// __NAME__ — a symbol set (how things are drawn). Made with `atlas add symbols __NAME__`.
// Use it: `await useSymbols('__NAME__')`, or `symbols: '__NAME__'` in a look.
// Override any of trees / roofs / floors / vessel / bridge, and add prop kinds. Leave out
// what should stay as the base drawing (lib/render.mjs). Sizes are metres; style with css.
// Worked example: lib/symbols/grim.mjs (dead trees, ruins, gibbets, towers).
import { treesSvg } from '../render.mjs';
const f = (n) => Number(n).toFixed(2);

export default {
  name: '__NAME__',
  // trees: (trees) => treesSvg(trees),            // trees are [[x, y, crownRadius], ...]
  props: {
    // a new prop kind; use it with m.props.push({ kind: 'marker-stone', x, y, ang, r })
    'marker-stone': (p, tr) => `<g class="arch-marker-stone" ${tr}><circle r="${f(p.r || 0.8)}"/></g>`,
  },
  css: '.arch-marker-stone circle{fill:#8a8476;stroke:#2c2a25;stroke-width:.08}',
};
