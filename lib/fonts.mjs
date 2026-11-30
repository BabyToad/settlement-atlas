// ============================================================================
// FONTS — map faces, shipped as TTF in fonts/ (each under the SIL Open Font
// License, see fonts/). resvg loads every TTF in the folder, so any family listed
// here can be named by a look; the SVG embeds the families the look uses as
// @font-face so a browser shows the same lettering.
// ============================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../fonts/', import.meta.url));
export const FONT_FILES = readdirSync(DIR).filter((f) => f.toLowerCase().endsWith('.ttf')).map((f) => DIR + f);
// family -> [file, style, weight]
export const FAMILIES = {
  'IM FELL English': [['IMFeENrm28P.ttf', 'normal', 400], ['IMFeENit28P.ttf', 'italic', 400]],
  'Ma Shan Zheng': [['MaShanZheng-Regular.ttf', 'normal', 400]],
  'Pirata One': [['PirataOne-Regular.ttf', 'normal', 400]],
  'Bebas Neue': [['BebasNeue-Regular.ttf', 'normal', 400]],
  'Courier Prime': [['CourierPrime-Regular.ttf', 'normal', 400], ['CourierPrime-Italic.ttf', 'italic', 400]],
  'Fira Sans': [['FiraSans-Regular.ttf', 'normal', 400], ['FiraSans-Italic.ttf', 'italic', 400], ['FiraSans-SemiBold.ttf', 'normal', 600]],
};
// defaults kept for callers that do not know about looks (the contact sheet)
export const LABEL_FONT = 'IM FELL English';
export const TITLE_FONT = 'Ma Shan Zheng';

const cache = new Map();
export function fontCss(families = [LABEL_FONT, TITLE_FONT]) {
  const key = families.join('|');
  if (cache.has(key)) return cache.get(key);
  const css = [...new Set(families)].flatMap((fam) => (FAMILIES[fam] || []).map(([file, style, weight]) =>
    `@font-face{font-family:'${fam}';font-style:${style};font-weight:${weight};src:url(data:font/ttf;base64,${readFileSync(DIR + file).toString('base64')}) format('truetype')}`)).join('');
  cache.set(key, css);
  return css;
}
