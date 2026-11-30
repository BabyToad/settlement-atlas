// ============================================================================
// CONTACT SHEET — one PNG an agent (or a person) can look at to judge a render:
// the whole map with a labelled coordinate grid in map units, numbered boxes, and
// three close crops of the busiest areas at full detail. Audit issues are ringed
// in magenta on both. Also gridOverlay() for `atlas view`.
// ============================================================================
import { renderSvg, cropSvg } from './raster.mjs';
import { LABEL_FONT } from './fonts.mjs';

const nice = (t) => { const p = 10 ** Math.floor(Math.log10(t)); return [1, 2, 2.5, 5, 10].map((f) => f * p).filter((v) => v <= t).pop() || p; };

// Grid lines every `step` map units over box, labelled along the top and left edge.
// k = map units per output pixel, so text and lines stay a fixed size on screen.
export function gridOverlay(box, k, step = nice(Math.max(box.w, box.h) / 8)) {
  let lines = '', text = '';
  const fs = 12 * k, sw = 0.8 * k;
  for (let x = Math.ceil(box.x / step) * step; x <= box.x + box.w; x += step) {
    lines += `M${x} ${box.y}V${box.y + box.h}`;
    text += `<text x="${x + 2 * k}" y="${box.y + fs}" font-size="${fs}">${+x.toFixed(1)}</text>`;
  }
  for (let y = Math.ceil(box.y / step) * step; y <= box.y + box.h; y += step) {
    lines += `M${box.x} ${y}H${box.x + box.w}`;
    text += `<text x="${box.x + 2 * k}" y="${y - 2 * k}" font-size="${fs}">${+y.toFixed(1)}</text>`;
  }
  return `<g><path d="${lines}" fill="none" stroke="#1d3fbf" stroke-width="${sw}" stroke-opacity=".45"/>`
    + `<g font-family="${LABEL_FONT}" fill="#1d3fbf" paint-order="stroke" stroke="#fff" stroke-width="${2.5 * k}">${text}</g></g>`;
}

export function issueRings(issues, k) {
  const pts = Object.values(issues || {}).flat();
  return pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${9 * k}" fill="none" stroke="#e0168f" stroke-width="${2.2 * k}"/>`).join('');
}

export function contactSheet(svg, frame, m, report, { metres = Infinity } = {}) {
  const small = metres < 150;            // battle maps: one big overview, no close-ups
  const W = 1500, ov = Math.min(W, Math.round((small ? 1400 : 1000) * frame.w / frame.h));
  const kOv = frame.w / ov;
  const boxes = small ? [] : report.hotspots;
  const boxSvg = boxes.map((b, i) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#c0161f" stroke-width="${2.5 * kOv}"/><text x="${b.x + 6 * kOv}" y="${b.y + 22 * kOv}" font-size="${20 * kOv}" font-family="${LABEL_FONT}" fill="#c0161f" paint-order="stroke" stroke="#fff" stroke-width="${3 * kOv}">${i + 1}</text>`).join('');
  const overview = renderSvg(cropSvg(svg, frame, gridOverlay(frame, kOv) + issueRings(report.issues, kOv) + boxSvg), ov);
  const cw = Math.floor((W - 20) / 3);
  const crops = boxes.map((b) => renderSvg(cropSvg(svg, b, gridOverlay(b, b.w / cw) + issueRings(report.issues, b.w / cw)), cw));
  const H = overview.height + 30 + (crops.length ? cw + 30 : 0);
  const img = (r, x, y) => `<image href="data:image/png;base64,${Buffer.from(r.png()).toString('base64')}" x="${x}" y="${y}" width="${r.width}" height="${r.height}"/>`;
  const warn = auditCaption(report);
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>`
    + img(overview, Math.round((W - overview.width) / 2), 0)
    + `<text x="10" y="${overview.height + 21}" font-family="${LABEL_FONT}" font-size="16" fill="#222">whole frame, grid in map units; red boxes = close-ups below; magenta rings = audit issues; ${warn}</text>`
    + crops.map((c, i) => img(c, 10 * (i + 1) - 10 + i * cw, overview.height + 30) + `<text x="${i * (cw + 10) + 8}" y="${overview.height + 30 + cw + 20}" font-family="${LABEL_FONT}" font-size="15" fill="#c0161f">${i + 1}: x ${boxes[i].x}-${+(boxes[i].x + boxes[i].w).toFixed(1)}, y ${boxes[i].y}-${+(boxes[i].y + boxes[i].h).toFixed(1)}</text>`).join('')
    + '</svg>';
  return renderSvg(sheet, W).png();
}

// What the sheet says about the audit: never "clean" for a map that was not audited.
export function auditCaption(report) {
  if (report.assessed === false) return 'audit not assessed (no report)';
  return report.warnings.length ? `${report.warnings.length} audit warning(s), see report` : 'audit clean';
}
