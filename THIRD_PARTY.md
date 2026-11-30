# Third-party components

| Component | Version | Licence | How it is used |
|---|---|---|---|
| `@resvg/resvg-js` | 2.6.2 (exact pin) | MPL-2.0 | npm dependency, unmodified; renders SVG to pixels. MPL is file-level copyleft: using it unmodified as a dependency puts no terms on this repo's code or on the maps. If its source files are ever modified and redistributed, those files stay MPL. |
| resvg-js platform binaries (`@resvg/resvg-js-*`) | 2.6.2 | MPL-2.0 | prebuilt native binaries pulled as optional dependencies; no install scripts run. |
| `jpeg-js` | 0.4.4 (exact pin) | BSD-3-Clause | npm dependency; JPG encoding. Keep its copyright notice if redistributing node_modules. |
| IM FELL English (regular, italic) | Google Fonts `ofl/imfellenglish` | SIL OFL 1.1, Reserved Font Name | `fonts/`, unmodified TTF files; `fonts/OFL-IMFell.txt`. Embedded in output SVGs. |
| Ma Shan Zheng (Latin subset) | Google Fonts | SIL OFL 1.1, no Reserved Font Name | `fonts/`, converted WOFF2 → TTF; `fonts/OFL-MaShanZheng.txt`. |

Not used: `settlemaker` (GPL-3.0-only) is neither imported nor shipped. An earlier private
pipeline that this engine grew out of listed it as a dependency without using it in the code
carried over; the geometry code was compared with settlemaker's and shares none of it.

Maps you make are yours. Nothing above places terms on rendered images (the OFL
permits embedding the fonts in documents).
