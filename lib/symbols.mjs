// ============================================================================
// SYMBOLS — how things are drawn, separate from where they are (world) and what
// colour they are (look). The base set is lib/render.mjs. A symbol set is one file,
// lib/symbols/<name>.mjs, default-exporting any of:
//   trees(trees) -> svg       roofs(roofs) -> svg       floors(floors) -> svg
//   vessel(v) -> svg          bridge(p1, p2, w, major) -> svg
//   props: { kind: (p, tr) => svg }   new prop kinds, or replacements for base ones;
//                                      tr is the ready-made transform attribute
//   css: '...'                rules for the classes the set draws
// Anything a set leaves out falls back to the base drawing. Pick a set with
// useSymbols('grim'), or name it in a look (look.symbols = 'grim').
// ============================================================================
import * as base from './render.mjs';
import { importExtension } from './extension.mjs';

const BASE = { name: 'atlas', props: {}, css: '' };
let current = BASE;
const cache = new Map([['atlas', BASE]]);

export async function useSymbols(nameOrSet = 'atlas') {
  if (typeof nameOrSet === 'object') { current = { ...BASE, ...nameOrSet }; return current; }
  // validated and contained before anything is imported (lib/extension.mjs)
  if (!cache.has(nameOrSet)) cache.set(nameOrSet, { ...BASE, ...(await importExtension('symbols', nameOrSet)).default });
  current = cache.get(nameOrSet);
  return current;
}

const fmt = (n) => Number(n).toFixed(2);
export const propTransform = (p) => `transform="translate(${fmt(p.x)},${fmt(p.y)}) rotate(${fmt(p.ang || 0)})${p.s ? ` scale(${p.s})` : ''}"`;

// The drawing functions the composer uses: the current set's, else the base ones.
export function symbols() {
  const c = current;
  return {
    name: c.name,
    trees: c.trees || base.treesSvg,
    roofs: c.roofs || base.roofsSvg,
    floors: c.floors || base.floorsSvg,
    vessel: c.vessel || base.vesselSvg,
    bridge: c.bridge || base.bridgeSvg,
    prop: (p) => (c.props[p.kind] ? c.props[p.kind](p, propTransform(p)) : base.propSvg(p)),
    propKinds: [...base.PROP_KINDS, ...Object.keys(c.props)],
    css: c.css || '',
  };
}
