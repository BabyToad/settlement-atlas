// ============================================================================
// GRIM — symbols for dark fantasy. Added as an extension, the way an agent would:
// one file, no change to the engine. Trees become dead, forked silhouettes or
// ragged dark conifers; new props for a blighted land.
//   gibbet       post, arm and hanging cage (true scale, arm ~2.5 m)
//   headstone    a leaning stone (0.8 x 0.35 m); grave-mound: a turned-earth mound (2 x 1 m)
//   ruined-tower a broken round tower: wall ring with gaps, rubble inside (r = radius, default 4 m)
//   pyre         a burnt-out pyre or beacon: charred ring with embers (r default 2 m)
//   dead-tree    one large dead tree as a landmark (r = crown radius)
// Used by lib/looks/grim.mjs (symbols: 'grim'); works under any look.
// ============================================================================
import { roofsSvg } from '../render.mjs';
const f = (n) => Number(n).toFixed(2);
const hash = (x, y, k = 0) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453) % 1;

// A dead tree seen from above: trunk dot, 5-7 branches with forks, a thin cast shadow.
function deadTree(x, y, r) {
  const n = 5 + Math.floor(hash(x, y) * 3), w = Math.max(0.12, r * 0.09);
  let d = '', sh = '';
  for (let i = 0; i < n; i++) {
    const a = hash(x, y, i) * 0.9 + (i * Math.PI * 2) / n, L = r * (0.6 + 0.4 * hash(x, y, i + 9));
    const mx = x + Math.cos(a) * L * 0.55, my = y + Math.sin(a) * L * 0.55, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    d += `M${f(x)} ${f(y)}L${f(mx)} ${f(my)}L${f(ex)} ${f(ey)}`;
    for (const s of [-1, 1]) if (hash(x, y, i * 3 + s) > 0.35) { const b = a + s * 0.6; d += `M${f(mx)} ${f(my)}L${f(mx + Math.cos(b) * L * 0.4)} ${f(my + Math.sin(b) * L * 0.4)}`; }
    sh += `M${f(x + r * 0.3)} ${f(y + r * 0.35)}L${f(ex + r * 0.3)} ${f(ey + r * 0.35)}`;
  }
  return `<path class="tree-dead-shadow" d="${sh}" style="stroke-width:${f(w * 1.4)}"/><path class="tree-dead" d="${d}" style="stroke-width:${f(w)}"/><circle class="tree-dead-trunk" cx="${f(x)}" cy="${f(y)}" r="${f(w * 1.3)}"/>`;
}
// A ragged conifer: a spiky star with a darker core.
function conifer(x, y, r) {
  const n = 9 + Math.floor(hash(x, y, 4) * 4);
  const ring = (rr, k) => Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n + hash(x, y, 7) * 2, q = i % 2 ? rr * 0.58 : rr * (0.9 + 0.2 * hash(x, y, i + k)); return `${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`; }).join('L');
  return `<path class="tree-conifer-shadow" d="M${ring(r, 1)}Z" transform="translate(${f(r * 0.3)},${f(r * 0.35)})"/><path class="tree-conifer" d="M${ring(r, 1)}Z"/><path class="tree-conifer-core" d="M${ring(r * 0.45, 2)}Z"/>`;
}

// A ruined building seen from above: the floor open to the sky, broken wall stubs along the
// old outline (gaps where they fell), and rubble inside. Replaces the 'ruin' roof tone.
function ruin(pts) {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const span = Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy)));
  let walls = '', rub = '';
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.6));
    for (let k = 0; k < n; k++) {
      if (hash(p[0] + k, p[1], i) < 0.35) continue;                           // a fallen stretch
      const a = k / n, b = (k + 0.8) / n;
      walls += `M${f(p[0] + (q[0] - p[0]) * a)} ${f(p[1] + (q[1] - p[1]) * a)}L${f(p[0] + (q[0] - p[0]) * b)} ${f(p[1] + (q[1] - p[1]) * b)}`;
    }
  });
  for (let i = 0; i < 6; i++) { const a = hash(cx, cy, i) * 6.28, q = span * 0.55 * hash(cx, cy, i + 9), s = span * 0.09; rub += `<rect x="${f(cx + Math.cos(a) * q - s)}" y="${f(cy + Math.sin(a) * q - s)}" width="${f(s * 2)}" height="${f(s * 1.4)}" transform="rotate(${f(a * 50)} ${f(cx + Math.cos(a) * q)} ${f(cy + Math.sin(a) * q)})"/>`; }
  return `<path class="ruin-floor" d="M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z"/><path class="ruin-wall" d="${walls}" style="stroke-width:${f(Math.max(0.4, span * 0.09))}"/><g class="ruin-rubble">${rub}</g>`;
}

export default {
  name: 'grim',
  roofs: (roofs) => roofsSvg(roofs.filter((r) => r.tone !== 'ruin')) + roofs.filter((r) => r.tone === 'ruin').map((r) => ruin(r.pts)).join(''),
  // about half the trees are dead; the rest are dark conifers
  trees: (trees) => trees.map(([x, y, r]) => (hash(x, y, 5) < 0.5 ? deadTree(x, y, r) : conifer(x, y, r))).join(''),
  props: {
    'dead-tree': (p) => deadTree(p.x, p.y, p.r || 6),
    gibbet: (p, tr) => `<g class="arch-gibbet" ${tr}><path class="shadow" d="M.6 .8h2.8"/><rect class="post" x="-.2" y="-.2" width=".4" height=".4"/><path class="arm" d="M0 0H2.6"/><path class="rope" d="M2.6 0v.5"/><circle class="cage" cx="2.6" cy=".9" r=".45"/></g>`,
    headstone: (p, tr) => `<g class="arch-headstone" ${tr}><rect class="shadow" x="-.3" y="-.05" width=".8" height=".35" rx=".1"/><rect class="stone" x="-.4" y="-.17" width=".8" height=".35" rx=".12"/></g>`,
    'grave-mound': (p, tr) => `<g class="arch-grave-mound" ${tr}><ellipse rx="1" ry=".5"/><path d="M-.6 0H.6"/></g>`,
    'ruined-tower': (p, tr) => {
      const r = p.r || 4, segs = 14;
      let wall = '', rub = '';
      for (let i = 0; i < segs; i++) {
        if (hash(p.x, p.y, i) < 0.3) continue;                                   // gaps where the wall fell
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 0.85) / segs) * Math.PI * 2;
        wall += `M${f(Math.cos(a0) * r)} ${f(Math.sin(a0) * r)}A${f(r)} ${f(r)} 0 0 1 ${f(Math.cos(a1) * r)} ${f(Math.sin(a1) * r)}`;
      }
      for (let i = 0; i < 9; i++) { const a = hash(p.x, p.y, i + 30) * 6.28, q = r * (0.3 + 0.9 * hash(p.x, p.y, i + 40)), s = r * 0.12; rub += `<rect x="${f(Math.cos(a) * q - s)}" y="${f(Math.sin(a) * q - s)}" width="${f(s * 2)}" height="${f(s * 1.5)}" transform="rotate(${f(a * 50)} ${f(Math.cos(a) * q)} ${f(Math.sin(a) * q)})"/>`; }
      return `<g class="arch-ruined-tower" ${tr}><circle class="floor" r="${f(r)}"/><path class="wall" d="${wall}" style="stroke-width:${f(r * 0.28)}"/><g class="rubble">${rub}</g></g>`;
    },
    pyre: (p, tr) => { const r = p.r || 2; let e = ''; for (let i = 0; i < 7; i++) { const a = hash(p.x, p.y, i) * 6.28, q = r * 0.6 * hash(p.x, p.y, i + 3); e += `<circle cx="${f(Math.cos(a) * q)}" cy="${f(Math.sin(a) * q)}" r="${f(r * 0.08)}"/>`; } return `<g class="arch-pyre" ${tr}><circle class="ash" r="${f(r)}"/><circle class="char" r="${f(r * 0.65)}"/><g class="ember">${e}</g></g>`; },
  },
  css: `
.tree-dead{fill:none;stroke:#1c1813;stroke-linecap:round;stroke-linejoin:round}.tree-dead-shadow{fill:none;stroke:#000;stroke-opacity:.22;stroke-linecap:round}.tree-dead-trunk{fill:#1c1813}
.tree-conifer{fill:#26301f;stroke:#0c100a;stroke-width:.35}.tree-conifer-core{fill:#1b2417}.tree-conifer-shadow{fill:#000;fill-opacity:.3}
.arch-gibbet .post{fill:#2a1f16}.arch-gibbet .arm{stroke:#2a1f16;stroke-width:.25}.arch-gibbet .rope{stroke:#6b5a40;stroke-width:.06}.arch-gibbet .cage{fill:none;stroke:#1a1410;stroke-width:.12}.arch-gibbet .shadow{stroke:#000;stroke-opacity:.3;stroke-width:.3}
.arch-headstone .stone{fill:#8a8476;stroke:#2c2a25;stroke-width:.06}.arch-headstone .shadow{fill:#000;fill-opacity:.3}
.arch-grave-mound ellipse{fill:#4a3f30;stroke:#221c14;stroke-width:.08}.arch-grave-mound path{stroke:#221c14;stroke-width:.08}
.arch-ruined-tower .floor{fill:#3d372f}.arch-ruined-tower .wall{fill:none;stroke:#7a7263;stroke-linecap:butt}.arch-ruined-tower .rubble rect{fill:#8a8272;stroke:#2c2a25;stroke-width:.05}
.ruin-floor{fill:#3a332b;fill-opacity:.85}.ruin-wall{fill:none;stroke:#8a8070;stroke-linecap:square}.ruin-rubble rect{fill:#8a8272;stroke:#2c2a25;stroke-width:.05}
.arch-pyre .ash{fill:#3a342c}.arch-pyre .char{fill:#17130f}.arch-pyre .ember circle{fill:#c4491d}
`,
};
