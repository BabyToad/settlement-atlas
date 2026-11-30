// ============================================================================
// STYLE — the palette and symbol CSS shared by every map. Three modes, chosen by
// finishMap({ mode }): 'atlas' (painted, default), 'ink' (greyscale, prints well)
// and 'flat' (flat colour plan, a base for paint-overs). A new floor kind, prop or
// path class needs a rule here, or it renders black / invisible.
// Stroke widths are in map units (metres); finishMap scales them for small squares.
// ============================================================================
export const MAP_CSS = `
.water-gulf{fill:#376369}
.water-river{fill:#4c6f6c}
.water-shoal{fill:#6a8f88;fill-opacity:.38}
.lake-rim{stroke:#6a8f88;stroke-opacity:.5}
.water-canal{fill:#436461}
.water-lake{fill:#476d68;stroke:#5f8278;stroke-width:.7}
.marsh{fill:#8da076;fill-opacity:.48}
.spit{fill:#e4d6b1;stroke:#8b7b5d;stroke-width:1.1}
.island{fill:#dfd1ad;stroke:#5d4f38;stroke-width:1.0}
.fish-weir path{fill:none;stroke:#c8bc96;stroke-width:.95;stroke-opacity:.78}
.fish-weir circle{fill:#c8bc96;fill-opacity:.82}
.water-ripple{fill:none;stroke:#a2c4bc;stroke-linecap:round}
.r1{stroke-width:1.1;stroke-opacity:.42}
.r2{stroke-width:.8;stroke-opacity:.25}
.r3{stroke-width:.6;stroke-opacity:.14}
.embankment-ticks{fill:none;stroke:#7b694e;stroke-width:.55;stroke-opacity:.72}
.moat{fill:#446864;stroke:#4b3d2a;stroke-width:1.1}
.temple-precinct{fill:#e4d6b3;stroke:#9d8c6c;stroke-width:.95;stroke-dasharray:3 2}
.floor-wat{fill:#ece2c7;stroke:#a8916a;stroke-width:.5}
.floor-lane{fill:#ece0c2;stroke:none}
.floor-rampart{fill:#c9b48a;stroke:#7a6646;stroke-width:.55}
.rampart-ticks{fill:none;stroke:#7a6646;stroke-width:.45}
.floor-garden{fill:#cfd3a4;stroke:#8d8f62;stroke-width:.45}
.floor-pond{fill:#5f8e8c;stroke:#38605e;stroke-width:.5}
.floor-beaten-earth{fill:#dccba5;stroke:#a28d66;stroke-width:.4}
.floor-granary-yard{fill:#ddcca4;stroke:#9e8a63;stroke-width:.45}
.arch-silo .si0{fill:#2a2116;fill-opacity:.28}
.arch-silo .si1{fill:#d8b56f;stroke:#6e5326;stroke-width:.55}
.arch-silo .si2{fill:none;stroke:#8f6e36;stroke-width:.35}
.arch-silo .si3{fill:#8f6e36}
.floor-bed{fill:#9cae6c;stroke:#6f7f47;stroke-width:.3}
.floor-bed2{fill:#b9c486;stroke:#6f7f47;stroke-width:.3}
.floor-farmyard{fill:#e2d4ae;stroke:#b09c76;stroke-width:.45}
.floor-kiln-yard{fill:#cfb08c;stroke:#94704e;stroke-width:.45}
.floor-cremation{fill:#d9cfbb;stroke:#8d8270;stroke-width:.45}
.floor-grave{fill:#a8a194;stroke:#615a4c;stroke-width:.3}
.floor-plaza{fill:#e6d9b8;stroke:none}
.floor-stall{fill:#c76c4a;stroke:#683320;stroke-width:.45;fill-opacity:.92}
.arch-stupa .s0{fill:#e9dfc6;stroke:#6b5a3e;stroke-width:.6}
.arch-stupa .s1{fill:#d9b65a;stroke:#7a5a1c;stroke-width:.5}
.arch-stupa .s2{fill:#f3e3a6;stroke:#7a5a1c;stroke-width:.4}
.floor-basalt-court{fill:#9c968c;stroke:#3d3832;stroke-width:.85}
.rubble-slab{fill:#9c9282;stroke:#4f473d;stroke-width:.6}
.quay-shadow{fill:#1e302e;fill-opacity:.38}
.quay-spine{fill:#ccb993;stroke:#493a27;stroke-width:.8}
.quay-finger{fill:#c3ae86;stroke:#54432e;stroke-width:.6}
.v-shadow{fill:#182725;fill-opacity:.4}
.v-hull{fill:#6f4b32;stroke:#2c1d13;stroke-width:.6}
.v-cabin{fill:#a4442b;stroke:#3b1b11;stroke-width:.45}
.v-sail{fill:#b03c24;stroke:#4c190d;stroke-width:.45}
.v-awning{fill:#d9c89f;stroke:#55432c;stroke-width:.4}
.v-spar{stroke:#2e1f14;stroke-width:.65}
.block-plinth{fill:#dfd2b1;stroke:#9d8b6b;stroke-width:.5}
.block-yard{fill:#e8ddc0;stroke:#a89677;stroke-width:.45}
.stone-plaza{fill:#dfd8c4;stroke:#9b9179;stroke-width:.55}
.terrace-plinth{fill:#d5ccb5;stroke:#786c57;stroke-width:.8}
.stone-walk{fill:none;stroke:#f2ebda;stroke-width:4.4;stroke-linecap:square}
.lotus-water{fill:#5a918a;stroke:#3e6964;stroke-width:1.1}
.lotus-pad{fill:#5e854d;stroke:#355029;stroke-width:.35}
.compound-wall{fill:none;stroke:#5d4d38;stroke-width:1.75;stroke-linejoin:miter}
.market-stall{fill:#c76c4a;stroke:#683320;stroke-width:.45;fill-opacity:.92}
.stall-indigo{fill:#48697c;stroke:#233742;stroke-width:.45;fill-opacity:.92}
.stall-straw{fill:#d7c187;stroke:#756338;stroke-width:.45;fill-opacity:.92}
.quay-strip{fill:none;stroke:#b8a47e;stroke-width:4.5;stroke-linecap:round}
.arch-crane rect{fill:#6a4d32;stroke:#2f2014;stroke-width:.5}
.arch-crane line{stroke:#47311e;stroke-width:1.0;stroke-linecap:round}
.arch-crane circle{fill:#3b2718}
.arch-crate rect,.arch-crate circle{fill:#a88459;stroke:#4c3822;stroke-width:.4}
.arch-slipway line{stroke:#735739;stroke-width:.75;stroke-linecap:round}
.arch-rack line{stroke:#59442c;stroke-width:.65}
.arch-rack rect{fill:#cfa97a;stroke:#5d462a;stroke-width:.35}
.arch-kettle .k0{fill:#594e46;stroke:#25201c;stroke-width:.6}
.arch-kettle .k1{fill:#9e7b56;stroke:#3d2f22;stroke-width:.35}
.arch-kiln .k0{fill:#b48c6a;stroke:#4e3826;stroke-width:.6}
.arch-kiln .k1{fill:#8f684b;stroke:#3f2b1c;stroke-width:.5}
.arch-kiln .k2{fill:#231c18}
.arch-pens rect{fill:#cbb594;fill-opacity:.5;stroke:#5c452d;stroke-width:.65}
.arch-pens line{stroke:#5c452d;stroke-width:.5}
.roof-verdigris{fill:#5a8576;stroke:#28453b;stroke-width:.58}
.arch-well .w0{fill:#a69d8b;stroke:#474136;stroke-width:.5}
.arch-well .w1{fill:#3b5d60}
.arch-steps rect{fill:#d8cbb0;stroke:#5d4e39;stroke-width:.45}
.arch-steps line{stroke:#7d6b52;stroke-width:.35}
.roof-shadows path{fill:#2d2215;fill-opacity:.22}
.roof-inner{fill:#ba6949;stroke:#4d291a;stroke-width:.6}
.roof-inner2{fill:#c8835e;stroke:#52301e;stroke-width:.55}
.roof-shrine{fill:#b2472f;stroke:#4a1d12;stroke-width:.7}
.roof-godown{fill:#b57f58;stroke:#4a3320;stroke-width:.55}
.roof-godown2{fill:#a57654;stroke:#46301f;stroke-width:.55}
.roof-roofA{fill:#c69a6f;stroke:#523c26;stroke-width:.45}
.roof-roofB{fill:#ba8c63;stroke:#4f3924;stroke-width:.45}
.roof-roofC{fill:#ad835e;stroke:#4b3623;stroke-width:.45}
.roof-roofD{fill:#ceb087;stroke:#59442c;stroke-width:.45}
.roof-thatch{fill:#d5be84;stroke:#6e5c35;stroke-width:.45}
.roof-slate{fill:#908e84;stroke:#41403a;stroke-width:.48}
.roof-indigo{fill:#4e6778;stroke:#24343f;stroke-width:.55}
.roof-vault{fill:#c9bfa4;stroke:#595140;stroke-width:.6}
.roof-tannery{fill:#957a62;stroke:#423428;stroke-width:.5}
.roof-ruin{fill:#7c7163;stroke:#3a332b;stroke-width:.6;stroke-dasharray:3 1.5}
.roof-ridges{fill:none;stroke:#5e432c;stroke-width:.38;stroke-opacity:.64}
.tree-shadow{fill:#292114;fill-opacity:.22}
.tree-outline{fill:#3f5230;stroke:#3f5230;stroke-width:1.1;stroke-linejoin:round}.tree-canopy{fill:#6c8754;stroke:#3f5230;stroke-width:.35;stroke-opacity:.16}
.tree-hi{fill:#8da86e;fill-opacity:.52}
.inner-wall-shadow{fill:none;stroke:#241c13;stroke-width:6.5;stroke-opacity:.26}
.inner-wall{fill:none;stroke:#463928;stroke-width:5.2}
.breach-wall{fill:none;stroke:#5d534a;stroke-width:5.6;stroke-dasharray:8 2}
.wall-tower{fill:#6e5c45;stroke:#34291c;stroke-width:.9}
.bridge-shadow{fill:#1a2b29;fill-opacity:.35}
.bridge-deck{fill:#e4d6b5;stroke:#4c3d29;stroke-width:.7}
.bridge-parapet{fill:none;stroke:#3c2f1e;stroke-width:1.3}
.bridge-major .bridge-parapet{stroke-width:1.8}
.bridge-rib{stroke:#998667;stroke-width:.5;stroke-dasharray:2 2}
.seawall{fill:none;stroke:#3a2f20;stroke-width:1.5}
svg[data-mode="ink"] .spit,svg[data-mode="ink"] .island{fill:#d4d4d1;stroke:#50504e}
svg[data-mode="ink"] .water-gulf{fill:#353737}
svg[data-mode="ink"] .water-river,svg[data-mode="ink"] .moat,svg[data-mode="ink"] .water-canal,svg[data-mode="ink"] .water-lake{fill:#434545;stroke:#686a6a}
svg[data-mode="ink"] .water-shoal{fill:#585a5a}
svg[data-mode="ink"] .marsh{fill:#9fa19d}
svg[data-mode="ink"] .water-ripple{stroke:#a7aaaa}
svg[data-mode="ink"] .temple-precinct{fill:#d8d8d5;stroke:#787875}
svg[data-mode="ink"] .floor-basalt-court{fill:#d2d2cf;stroke:#7d7d7a}
svg[data-mode="ink"] .quay-spine{fill:#d5d5d2;stroke:#383836}
svg[data-mode="ink"] .quay-finger{fill:#c7c7c4;stroke:#464644}
svg[data-mode="ink"] .v-hull{fill:#3b3c3c;stroke:#1b1b1b}
svg[data-mode="ink"] .v-cabin,svg[data-mode="ink"] .v-sail,svg[data-mode="ink"] .v-awning{fill:#767878;stroke:#242424}
svg[data-mode="ink"] .block-plinth{fill:#d5d5d2;stroke:#9a9a97}
svg[data-mode="ink"] .block-yard,svg[data-mode="ink"] .stone-plaza{fill:#e0e0dd;stroke:#a8a8a4}
svg[data-mode="ink"] .terrace-plinth{fill:#d2d2cf;stroke:#787875}
svg[data-mode="ink"] .stone-walk{stroke:#efefef}
svg[data-mode="ink"] .lotus-water{fill:#5a5d5d;stroke:#383a3a}
svg[data-mode="ink"] .lotus-pad{fill:#9fa19d;stroke:#585a58}
svg[data-mode="ink"] .compound-wall{stroke:#333331}
svg[data-mode="ink"] .floor-wat,svg[data-mode="ink"] .floor-plaza,svg[data-mode="ink"] .floor-farmyard,svg[data-mode="ink"] .floor-kiln-yard,svg[data-mode="ink"] .floor-cremation,svg[data-mode="ink"] .floor-granary-yard,svg[data-mode="ink"] .floor-garden,svg[data-mode="ink"] .floor-beaten-earth,svg[data-mode="ink"] .floor-rampart,svg[data-mode="ink"] .floor-bed,svg[data-mode="ink"] .floor-bed2{fill:#dcdcd9;stroke:#8d8d8a}
svg[data-mode="ink"] .floor-pond{fill:#9a9a97}
svg[data-mode="ink"] .floor-lane{fill:#e4e4e2}
svg[data-mode="ink"] .arch-silo .si1,svg[data-mode="ink"] .arch-stupa .s1{fill:#c4c4c1;stroke:#4a4a48}
svg[data-mode="ink"] .market-stall,svg[data-mode="ink"] .stall-indigo,svg[data-mode="ink"] .stall-straw,svg[data-mode="ink"] .rubble-slab{fill:#a9a9a6;stroke:#595956}
svg[data-mode="ink"] .roof-inner,svg[data-mode="ink"] .roof-inner2,svg[data-mode="ink"] .roof-indigo,svg[data-mode="ink"] .roof-verdigris{fill:#a2a29f;stroke:#474745}
svg[data-mode="ink"] .quay-strip{stroke:#c7c7c4}
svg[data-mode="ink"] .roof-godown,svg[data-mode="ink"] .roof-godown2,svg[data-mode="ink"] .roof-tannery,svg[data-mode="ink"] .roof-slate{fill:#aeaeab;stroke:#555552}
svg[data-mode="ink"] .roof-roofA,svg[data-mode="ink"] .roof-roofB,svg[data-mode="ink"] .roof-roofC,svg[data-mode="ink"] .roof-roofD,svg[data-mode="ink"] .roof-thatch,svg[data-mode="ink"] .roof-vault{fill:#bfbfbc;stroke:#656562}
svg[data-mode="ink"] .roof-shrine{fill:#858582;stroke:#2d2d2b}
svg[data-mode="ink"] .roof-ruin{fill:#969693;stroke:#444442}
svg[data-mode="ink"] .tree-canopy{fill:#b8bab6;stroke:#5a5c59}svg[data-mode="ink"] .tree-outline{fill:#5a5c59;stroke:#5a5c59}
svg[data-mode="ink"] .tree-hi{fill:#d2d4d0}
svg[data-mode="ink"] .inner-wall{stroke:#262625}
svg[data-mode="ink"] .breach-wall{stroke:#595957}
svg[data-mode="ink"] .wall-tower{fill:#4e4e4c;stroke:#1e1e1d}
svg[data-mode="ink"] .bridge-deck{fill:#e2e2df;stroke:#3d3d3b}
svg[data-mode="ink"] .bridge-parapet{stroke:#242423}
svg[data-mode="flat"] .water-ripple,svg[data-mode="flat"] .embankment-ticks,svg[data-mode="flat"] .roof-shadows,svg[data-mode="flat"] .roof-ridges,svg[data-mode="flat"] .quay-shadow,svg[data-mode="flat"] .bridge-shadow,svg[data-mode="flat"] .v-shadow,svg[data-mode="flat"] .tree-shadow,svg[data-mode="flat"] .tree-hi,svg[data-mode="flat"] .inner-wall-shadow,svg[data-mode="flat"] .seawall{display:none}
svg[data-mode="flat"] .water-gulf,svg[data-mode="flat"] .water-river,svg[data-mode="flat"] .moat,svg[data-mode="flat"] .water-canal,svg[data-mode="flat"] .water-lake,svg[data-mode="flat"] .lotus-water,svg[data-mode="flat"] .water-shoal{fill:#5b8fc0;stroke:none}
svg[data-mode="flat"] .lotus-pad{fill:#4f7a45;stroke:none}
svg[data-mode="flat"] .stone-plaza,svg[data-mode="flat"] .terrace-plinth{fill:#e3d2ad;stroke:none}
svg[data-mode="flat"] .stone-walk{stroke:#e3d2ad}
svg[data-mode="flat"] .spit,svg[data-mode="flat"] .island{fill:#e8d9b0;stroke:none}
svg[data-mode="flat"] .marsh{fill:#b9b98a;stroke:none;fill-opacity:1}
svg[data-mode="flat"] .block-plinth,svg[data-mode="flat"] .block-yard,svg[data-mode="flat"] .temple-precinct{fill:#e3d2ad;stroke:none}
svg[data-mode="flat"] .roof-inner,svg[data-mode="flat"] .roof-inner2,svg[data-mode="flat"] .roof-shrine,svg[data-mode="flat"] .roof-godown,svg[data-mode="flat"] .roof-godown2,svg[data-mode="flat"] .roof-indigo,svg[data-mode="flat"] .roof-vault,svg[data-mode="flat"] .roof-verdigris{fill:#6e2436;stroke:none}
svg[data-mode="flat"] .floor-basalt-court{fill:#e3d2ad;stroke:none}
svg[data-mode="flat"] .arch-pens{display:none}
svg[data-mode="flat"] .quay-strip{stroke:#8f8f8f}
svg[data-mode="flat"] .roof-roofA,svg[data-mode="flat"] .roof-roofB,svg[data-mode="flat"] .roof-roofC,svg[data-mode="flat"] .roof-roofD,svg[data-mode="flat"] .roof-thatch,svg[data-mode="flat"] .roof-slate,svg[data-mode="flat"] .roof-tannery,svg[data-mode="flat"] .market-stall,svg[data-mode="flat"] .stall-indigo,svg[data-mode="flat"] .stall-straw{fill:#c0654a;stroke:none}
svg[data-mode="flat"] .compound-wall{stroke:#8f8f8f}
svg[data-mode="flat"] .floor-lane{fill:#e3d2ad}
svg[data-mode="flat"] .floor-wat,svg[data-mode="flat"] .floor-plaza,svg[data-mode="flat"] .floor-farmyard,svg[data-mode="flat"] .floor-kiln-yard,svg[data-mode="flat"] .floor-cremation,svg[data-mode="flat"] .floor-granary-yard,svg[data-mode="flat"] .floor-garden,svg[data-mode="flat"] .floor-beaten-earth,svg[data-mode="flat"] .floor-rampart,svg[data-mode="flat"] .floor-bed,svg[data-mode="flat"] .floor-bed2{fill:#e3d2ad;stroke:none}
svg[data-mode="flat"] .arch-crane,svg[data-mode="flat"] .arch-crate,svg[data-mode="flat"] .arch-slipway,svg[data-mode="flat"] .arch-rack,svg[data-mode="flat"] .arch-kettle,svg[data-mode="flat"] .arch-kiln,svg[data-mode="flat"] .arch-well,svg[data-mode="flat"] .arch-steps{display:none}
svg[data-mode="flat"] .roof-ruin,svg[data-mode="flat"] .rubble-slab,svg[data-mode="flat"] .wall-tower,svg[data-mode="flat"] .bridge-major .bridge-deck{fill:#8f8f8f;stroke:none}
svg[data-mode="flat"] .inner-wall,svg[data-mode="flat"] .breach-wall,svg[data-mode="flat"] .bridge-major .bridge-parapet{stroke:#8f8f8f}
svg[data-mode="flat"] .quay-spine,svg[data-mode="flat"] .quay-finger,svg[data-mode="flat"] .v-hull,svg[data-mode="flat"] .v-cabin,svg[data-mode="flat"] .v-sail,svg[data-mode="flat"] .v-awning,svg[data-mode="flat"] .bridge-deck{fill:#8a5a35;stroke:none}
svg[data-mode="flat"] .bridge-parapet,svg[data-mode="flat"] .v-spar{stroke:#6b4226}
svg[data-mode="flat"] .tree-canopy{fill:#4f7a45;stroke:none}svg[data-mode="flat"] .tree-outline{display:none}
.floor-meadow{fill:#dcdcb0;stroke:none}
.thorn-bramble{fill:#3e5a2a;stroke:#263a18;stroke-width:.35}
.grass-tuft{fill:none;stroke:#8e9a5e;stroke-width:.45;stroke-linecap:round;stroke-opacity:.75}
.road-rut{fill:none;stroke:#c9b48a;stroke-width:.55;stroke-opacity:.9}
.plot-fence{fill:none;stroke:#7a6a48;stroke-width:.55;stroke-dasharray:2.2 1.2}
.floor-garden-plot{fill:#d2d29e;stroke:none}
.floor-paddy{fill:#9fb977;stroke:#6f7f47;stroke-width:1.3}
.floor-paddy2{fill:#b2c68a;stroke:#6f7f47;stroke-width:1.3}
.floor-paddy-water{fill:#a6bfb3;stroke:#6f7f47;stroke-width:1.3}
.river-flow{fill:none;stroke:#86aaa2;stroke-width:4;stroke-opacity:.45;stroke-linecap:round}
.brook-reeds{fill:#8fa56f;fill-opacity:.55}
.mere-shallow{fill:#6d948b;fill-opacity:.85}
.mere-reeds{fill:#93a66d}
.mere-mud{fill:#a9a777}
.mere-bund{fill:none;stroke:#c3b98a;stroke-linecap:round;stroke-opacity:.9}
.marsh-symbol{fill:none;stroke:#4f6236;stroke-width:2.6;stroke-linecap:round}
.fish-trap{fill:none;stroke:#3d2f1e;stroke-width:5;stroke-dasharray:9 5}
.mere-edge{fill:none;stroke:#6f8352;stroke-width:5;stroke-opacity:.5;stroke-dasharray:30 14 8 14}
.floor-stubble{fill:#cbbf86;stroke:#8f8556;stroke-width:1.3}
.field-ditch{fill:none;stroke:#5f8a86;stroke-width:5;stroke-opacity:.8}
.floor-fallow{fill:#c9c690;stroke:#9a9466;stroke-width:1.3;fill-opacity:.85}
.track-edge{fill:none;stroke:#efe4c6;stroke-width:16;stroke-opacity:.55;stroke-linecap:round;stroke-linejoin:round}
.track{fill:none;stroke:#7a6244;stroke-width:7;stroke-dasharray:34 20;stroke-linecap:round;stroke-linejoin:round}
.old-path{fill:none;stroke:#e7dcc0;stroke-width:6;stroke-dasharray:8 16;stroke-linecap:round;stroke-opacity:.85}
.contour{fill:none;stroke:#8a6f45;stroke-width:3;stroke-opacity:.28;stroke-linecap:round}
.contour-major{fill:none;stroke:#7a5f38;stroke-width:5;stroke-opacity:.38;stroke-linecap:round}
.ferry-line{fill:none;stroke:#2f5866;stroke-width:1.6;stroke-dasharray:6 4;stroke-opacity:.8}
.arch-pile circle{fill:#4a3826;stroke:#2a1f14;stroke-width:.4}
.high-water{fill:none;stroke:#5f7f86;stroke-width:.7;stroke-dasharray:3 2.5}
.floor-reeds{fill:#a8b27a;stroke:none;fill-opacity:.8}
.floor-deck{fill:#c3ae86;stroke:#54432e;stroke-width:.6}
.arch-bamboo circle{fill:#9db86a;stroke:#56722f;stroke-width:.45}
.arch-haystack circle{fill:#d9bd6e;stroke:#7d6430;stroke-width:.5}
.arch-haystack path{fill:none;stroke:#8f7438;stroke-width:.4}
.floor-thorn-wall{fill:#4d6a37;stroke:#2c3f1f;stroke-width:.6}
.thorn-spikes{fill:none;stroke:#2c3f1f;stroke-width:.55}
.floor-palisade-wall{fill:#8c6a45;stroke:#4a3420;stroke-width:.5}
.palisade-spikes{fill:none;stroke:#4a3420;stroke-width:.45}
.village-road{fill:none;stroke:#e9dcbd;stroke-linecap:round;stroke-linejoin:round}
.village-road-edge{fill:none;stroke:#b9a57e;stroke-linecap:round;stroke-linejoin:round}
.map-label{font-family:'IM FELL English',serif;fill:#3a2f1f;paint-order:stroke;stroke:#efe4c6;stroke-width:3px;stroke-linejoin:round;text-anchor:middle}
.map-label.start{text-anchor:start}
.map-label.end{text-anchor:end}
svg[data-mode="ink"] .floor-meadow{fill:#e4e4e2}
svg[data-mode="ink"] .floor-thorn-wall{fill:#6e6e6b;stroke:#333331}
.arch-kiln-lg .soot-halo{fill:#3b3733;fill-opacity:.22}.arch-kiln-lg .kiln-outer{fill:#b58662;stroke:#49301e;stroke-width:.75}.arch-kiln-lg .kiln-mid{fill:#8c5e3f;stroke:#392416;stroke-width:.55}.arch-kiln-lg .kiln-flue{fill:#241b16}
.arch-lime-heap .l0{fill:#eae6d7;stroke:#999482;stroke-width:.45;stroke-dasharray:1.5 1}.arch-lime-heap .l1{fill:#f7f4ea}
.arch-tower .t0{fill:#2a2116;fill-opacity:.3}.arch-tower .t1{fill:#8a7a62;stroke:#34291c;stroke-width:.7}.arch-tower .t2{fill:#a3937a;stroke:#4a3d2a;stroke-width:.4}
.arch-rubble rect{fill:#a59a86;stroke:#4f473d;stroke-width:.12}
.arch-waterwheel .ww0{fill:#8a6a46;stroke:#3f2b18;stroke-width:.15}.arch-waterwheel line{stroke:#4a3420;stroke-width:.12}.arch-waterwheel .ax{stroke:#2a1d12;stroke-width:.3}
.arch-lamp .glow{fill:#f2c46a;fill-opacity:.16}.arch-lamp .glow2{fill:#f6d58c;fill-opacity:.3}.arch-lamp .post{fill:#3a2d1c}
.arch-chimney rect{fill:#4a3a2c;stroke:#1e1712;stroke-width:.2}.arch-chimney .smoke{fill:#6e6a66;fill-opacity:.35;stroke:none}
.arch-barrels circle{fill:#9a7046;stroke:#3f2b18;stroke-width:.08}
.arch-cart rect{fill:#a17c52;stroke:#3f2b18;stroke-width:.1}.arch-cart line{stroke:#3f2b18;stroke-width:.12}.arch-cart .ax{stroke-width:.25}
.floor-stone{fill:#b9b2a3;stroke:#5d564a;stroke-width:.5}.floor-cobbles{fill:#d3c8b0;stroke:#8a7d63;stroke-width:.3}.floor-rubble{fill:#c3b9a6;stroke:#7a7062;stroke-width:.3;stroke-dasharray:1 .8}
.floor-sand{fill:#e3d4ad;stroke:none}.floor-mud{fill:#b9a57e;stroke:none;fill-opacity:.85}.floor-scrub{fill:#a9b07a;stroke:none;fill-opacity:.8}.floor-planks{fill:#b89a6e;stroke:#5a4128;stroke-width:.25}
.town-wall-shadow{fill:none;stroke:#241c13;stroke-opacity:.26}.town-wall{fill:none;stroke:#5b5042;stroke-linecap:butt;stroke-linejoin:round}.town-wall-top{fill:none;stroke:#a39780;stroke-linecap:butt}
.plank-lines{fill:none;stroke:#7a5c3a;stroke-width:.06;stroke-opacity:.8}
svg[data-mode="ink"] .floor-stone,svg[data-mode="ink"] .floor-cobbles,svg[data-mode="ink"] .floor-rubble,svg[data-mode="ink"] .floor-planks{fill:#cfcfcc;stroke:#6d6d6a}
svg[data-mode="ink"] .floor-sand,svg[data-mode="ink"] .floor-mud,svg[data-mode="ink"] .floor-scrub{fill:#d9d9d6}
svg[data-mode="ink"] .town-wall,svg[data-mode="ink"] .arch-tower .t1{stroke:#2b2b2a;fill:#8d8d8a}
svg[data-mode="flat"] .floor-stone,svg[data-mode="flat"] .floor-cobbles,svg[data-mode="flat"] .floor-rubble,svg[data-mode="flat"] .arch-tower .t1,svg[data-mode="flat"] .arch-rubble rect{fill:#8f8f8f;stroke:none}
svg[data-mode="flat"] .town-wall{stroke:#8f8f8f}svg[data-mode="flat"] .town-wall-shadow,svg[data-mode="flat"] .town-wall-top,svg[data-mode="flat"] .plank-lines,svg[data-mode="flat"] .arch-barrels,svg[data-mode="flat"] .arch-cart{display:none}
svg[data-mode="flat"] .floor-sand,svg[data-mode="flat"] .floor-mud,svg[data-mode="flat"] .floor-scrub{fill:#e3d2ad;stroke:none}svg[data-mode="flat"] .floor-planks{fill:#8a5a35;stroke:none}
`;
