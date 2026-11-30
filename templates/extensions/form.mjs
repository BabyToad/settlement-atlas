// __NAME__ — a forms preset (what gets built in blocks). Made with `atlas add form __NAME__`.
// Use it: import __NAME__ from '../../lib/forms/__NAME__.mjs'; fillBlocks(m, blocks, rng, __NAME__).
// Every field is explained in lib/forms/README.md. Worked examples: terrace, old-town, suburb, downtown.
export default {
  name: '__NAME__',
  frontage: [6, 9], depth: [10, 14], setback: 0, buildDepth: 1, sideGap: 0, fill: 0.95,
  tones: ['roofA', 'roofB', 'roofC'], hipped: 0.2, flat: false,
  court: 'yard', plaza: 0.03, yard: 0.02, chimneys: 0, fences: false,
};
