// ============================================================================
// FONTS — the map faces, shipped as TTF in fonts/ (SIL Open Font Licence, see
// fonts/OFL.txt). resvg loads the files directly; the SVG also embeds them as
// @font-face so a browser shows the same lettering.
//   LABEL_FONT  IM FELL English (regular + italic): place names, notes, scale bar
//   TITLE_FONT  Ma Shan Zheng: the cartouche title (Latin letters only in this subset)
// ============================================================================
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../fonts/', import.meta.url));
export const LABEL_FONT = 'IM FELL English';
export const TITLE_FONT = 'Ma Shan Zheng';
export const FONT_FILES = ['IMFeENrm28P.ttf', 'IMFeENit28P.ttf', 'MaShanZheng-Regular.ttf'].map((f) => DIR + f);

let css = null;
export function fontCss() {
  if (css) return css;
  const b64 = (f) => readFileSync(DIR + f).toString('base64');
  css = `@font-face{font-family:'${LABEL_FONT}';src:url(data:font/ttf;base64,${b64('IMFeENrm28P.ttf')}) format('truetype')}`
    + `@font-face{font-family:'${LABEL_FONT}';font-style:italic;src:url(data:font/ttf;base64,${b64('IMFeENit28P.ttf')}) format('truetype')}`
    + `@font-face{font-family:'${TITLE_FONT}';src:url(data:font/ttf;base64,${b64('MaShanZheng-Regular.ttf')}) format('truetype')}`;
  return css;
}
