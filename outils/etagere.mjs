/* L'étagère en 3D. Le HTML reste maître de la mise en page : chaque volume se range là où se trouve son bouton,
   1 unité = 100 px, et le plan z = 0 coïncide avec la page. On ne redessine que lorsque quelque chose bouge. */
import { T, RoundedBoxGeometry, RoomEnvironment, canvasTex, mat, mesh, sheet, grain, chrome, dark, brass, gold, wood, tile } from './base.mjs';
import { typewriter } from './machine.mjs';

const U = .01, DEEP = 1.9, LIP = .44;
const edges = o => canvasTex(128, 128, c => { for (let i = 0; i < 128; i++) { c.fillStyle = ['#efe2c3', '#d8c69d', '#f5ead0', '#c9b48b'][(i * 7 + (i >> 2)) % 4]; o ? c.fillRect(i, 0, 1, 128) : c.fillRect(0, i, 128, 1); } });
const lines = (c, text, max) => { const out = []; let l = ''; for (const w of text.replace(/ ([-–—:;!?»]) /g, '\u00a0$1\u00a0').split(/[ \n\t]+/)) { const n = l ? l + ' ' + w : w; if (l && c.measureText(n).width > max) { out.push(l); l = w; } else l = n; } if (l) out.push(l); return out; };
/* Taille la plus grande qui tient dans la largeur et le nombre de lignes. */
const fit = (c, text, font, from, to, max, rows) => { let s = from, l; for (;; s -= 3) { c.font = font(s); l = lines(c, text, max); if (s <= to || (l.length <= rows && l.every(x => c.measureText(x).width <= max))) break; } if (l.length > rows) { l = l.slice(0, rows); l[rows - 1] += '…'; } return [l.map(x => { while (x.length > 2 && c.measureText(x).width > max) x = x.slice(0, -2) + '…'; return x; }), s]; };

/* Reliure : le même dessin sert à la couleur et aux reliefs (rouge : creux, vert : rugosité, bleu : métal). */
function cloth(w, h, color, draw) {
  const map = canvasTex(w, h, c => { c.fillStyle = color; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 26; i++) { c.fillStyle = Math.random() < .5 ? '#0000001f' : '#ffffff12'; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, .6 + Math.random() * 1.8, 0, 7); c.fill(); }
    const v = c.createRadialGradient(w / 2, h / 2, h * .2, w / 2, h / 2, h * .75); v.addColorStop(0, '#0000'); v.addColorStop(1, '#0007'); c.fillStyle = v; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#f3cd7c'; draw(c); });
  const data = canvasTex(w, h, c => { c.fillStyle = 'rgb(150,150,0)'; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 26; i++) { c.fillStyle = Math.random() < .5 ? 'rgb(110,165,0)' : 'rgb(185,135,0)'; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, .6 + Math.random() * 1.8, 0, 7); c.fill(); } c.fillStyle = c.strokeStyle = 'rgb(60,85,215)'; draw(c); });
  data.colorSpace = T.NoColorSpace; for (const t of [map, data]) t.onUpdate = () => { t.image.width = t.image.height = 0; t.onUpdate = null; };   // une fois sur la carte graphique, le dessin ne sert plus
  return new T.MeshPhysicalMaterial({ map, roughnessMap: data, metalnessMap: data, bumpMap: data, bumpScale: 1.4, roughness: 1, metalness: 1, clearcoat: .1, clearcoatRoughness: .5 });
}
const lozenge = (c, x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x + r * .25, y - r * .25, x + r, y); c.quadraticCurveTo(x + r * .25, y + r * .25, x, y + r); c.quadraticCurveTo(x - r * .25, y + r * .25, x - r, y); c.quadraticCurveTo(x - r * .25, y - r * .25, x, y - r); c.fill(); };
const front = (b, w, h) => c => {
  c.lineWidth = 5; c.strokeRect(26, 26, w - 52, h - 52); c.lineWidth = 2; c.strokeRect(38, 38, w - 76, h - 76);
  for (const x of [58, w - 58]) for (const y of [58, h - 58]) { lozenge(c, x, y, 15); c.beginPath(); c.arc(x, y, 24, 0, 7); c.stroke(); }
  c.textAlign = 'center'; const [l, s] = fit(c, b.title, s => `600 ${s}px Literata,Georgia,serif`, 58, 26, w - 120, 5); let y = h * .2 + s * .4;
  for (const x of l) { c.fillText(x, w / 2, y); y += s * 1.14; }
  const m = Math.max(y + 20, h * .62); if (m < h * .74) { lozenge(c, w / 2, m, 30); for (const e of [-1, 1]) { lozenge(c, w / 2 + e * 50, m, 11); c.fillRect(w / 2 + e * 102 - 32, m - 1, 64, 2); } }
  if (b.author) { const [a, q] = fit(c, b.author, s => `500 ${s}px Literata,Georgia,serif`, 30, 20, w - 130, 2); a.forEach((x, i) => c.fillText(x, w / 2, h - 82 - (a.length - 1 - i) * q * 1.2)); }
};
const back = (b, w, h) => c => {
  for (const y of [.06, .2, .78, .92]) { c.fillRect(0, h * y, w, 5); c.fillRect(0, h * y + 10, w, 2); }
  c.save(); c.translate(w / 2, h * .49); c.rotate(Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; const [l, s] = fit(c, b.title, s => `600 ${s}px Literata,Georgia,serif`, Math.min(54, w * .5), 18, h * .54, w > 110 ? 2 : 1); l.forEach((x, i) => c.fillText(x, 0, (i - (l.length - 1) / 2) * s * 1.05)); c.restore(); lozenge(c, w / 2, h * .13, 13); lozenge(c, w / 2, h * .85, 13);
};
const shared = {}; const once = (k, f) => shared[k] || (shared[k] = f());
const paperX = () => once('px', () => mat('#fff', .95, 0, { map: edges(true) })), paperY = () => once('py', () => mat('#fff', .95, 0, { map: edges(false) })), blank = () => once('bl', () => mat('#fff', .9, 0, { map: canvasTex(256, 384, (c, w, h) => { grain(c, w, h, '#f6ecd6'); c.fillStyle = '#6a5a48'; for (let y = 70; y < 320; y += 17) c.fillRect(38, y, y % 5 ? 180 : 120, 3); }) }));

function volume(b, w, h, t) {
  const g = new T.Group(), skin = cloth(448, Math.round(448 * h / w), b.color, front(b, 448, Math.round(448 * h / w))), side = cloth(Math.max(64, Math.round(448 * t * 1.25 / w)), 672, b.color, back(b, Math.max(64, Math.round(448 * t * 1.25 / w)), 672)), plain = once(b.color, () => mat(b.color, .6, 0, { clearcoat: .2 }));
  const hinge = new T.Group(); hinge.position.set(-w / 2, 0, t / 2 - .02); g.add(hinge);
  mesh(new RoundedBoxGeometry(w, h, .04, 3, .018), plain, w / 2, 0, 0, hinge); mesh(new T.PlaneGeometry(w - .02, h - .02), skin, w / 2, 0, .0212, hinge).castShadow = false; const end = mesh(new T.PlaneGeometry(w - .06, h - .06), once('end', () => mat('#d8b98a', .9)), w / 2, 0, -.0212, hinge); end.rotation.y = Math.PI; end.castShadow = false;
  mesh(new RoundedBoxGeometry(w, h, .04, 3, .018), plain, 0, 0, -t / 2 + .02, g);
  mesh(sheet(18, 1, (u, v) => { const a = u * Math.PI; return [-w / 2 - Math.sin(a) * Math.min(.09, t * .3) + .004, (v - .5) * h, -Math.cos(a) * t / 2]; }), side, 0, 0, 0, g);
  for (const y of [-.3, -.02, .28]) { const r = mesh(sheet(18, 4, (u, v) => { const a = u * Math.PI, k = Math.sin(v * Math.PI) * .018; return [-w / 2 - Math.sin(a) * (Math.min(.09, t * .3) + k), (v - .5) * .05, -Math.cos(a) * (t / 2 + k * .3)]; }), plain, 0, h * y + (y > 0 ? .0 : 0), 0, g); r.visible = y !== -.02; }
  mesh(new T.BoxGeometry(w - .07, h - .1, t - .07), [paperX(), plain, paperY(), paperY(), blank(), blank()], -.015, 0, 0, g);
  if (b.pc) { const z = (.5 - b.pc / 100) * (t - .1), rb = mesh(sheet(1, 10, (u, v) => [(u - .5) * .09 + Math.sin(v * 3) * .01, v * .2, z + v * v * .12]), once('rb', () => mat('#c2352c', .5, 0, { side: T.DoubleSide, sheen: 1 })), w * .22, h / 2 - .06, 0, g); rb.castShadow = true; }
  g.userData.hinge = hinge; return g;
}
function typed(b, w, h) {
  const g = new T.Group(), W = 448, H = Math.round(448 * h / w), t = .1;
  const page = canvasTex(W, H, c => { grain(c, W, H, '#fbf3df'); c.fillStyle = '#1d1611'; const s = 25, cw = s * .6, n = Math.floor((W - 84) / cw); c.font = `${s}px "Special Elite",monospace`; let y = 104, rows = [];
    for (const p of (b.text || '').split('\n')) { let l = ''; for (const q of p.split(' ')) { if (l && (l + ' ' + q).length > n) { rows.push(l); l = q; } else l = l ? l + ' ' + q : q; } rows.push(l); if (rows.length > 30) break; }
    for (const l of rows) { if (y > H - 46) break; [...l].slice(0, n).forEach((ch, i) => { c.globalAlpha = .78 + Math.random() * .22; c.fillText(ch, 44 + i * cw, y + Math.random() * 1.6); }); y += s * 1.5; } c.globalAlpha = 1;
    if (!b.text) { c.fillStyle = '#9d8d77'; c.textAlign = 'center'; c.font = '30px "Special Elite",monospace'; c.fillText('Feuille vierge', W / 2, H * .5); } });
  mesh(new RoundedBoxGeometry(w, h, .05, 3, .02), once('clip', () => mat('#fff', .5, 0, { map: wood('#6e4324', '#2c1508', 512, 256), clearcoat: .5 })), 0, 0, -t / 2, g);
  for (const i of [2, 1]) { const o = mesh(new T.PlaneGeometry(w - .14, h - .2), once('sh', () => mat('#f1e6cb', .95)), i * .012, -.03 - i * .008, -.02 + (2 - i) * .01, g); o.rotation.z = -i * .012; }
  const hinge = new T.Group(); g.add(hinge); mesh(sheet(20, 20, (u, v) => { const q = Math.max(0, u + 1 - v - 1.45); return [(u - .5) * (w - .14) - q * .12, (v - .5) * (h - .2) - .02 + q * .12, .005 + q * q * 1.3]; }), mat('#fff', .88, 0, { map: page, side: T.DoubleSide }), 0, 0, 0, hinge);
  mesh(new RoundedBoxGeometry(w * .42, .13, .07, 3, .025), brass, 0, h / 2 - .06, .03, g); const r = mesh(new T.TorusGeometry(.075, .018, 10, 28), brass, 0, h / 2 + .03, .02, g); r.castShadow = true;
  return g;
}

/* ---------- objets posés : largeur et hauteur en unités, pied en y = 0 ---------- */
const lathe = (pts, m, seg = 48) => mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg), m);
function lamp() {
  const g = new T.Group(); g.add(lathe([[0, 0], [.5, 0], [.52, .05], [.44, .1], [.16, .14], [.07, .22], [.05, .4], [.09, .46], [.045, .54], [.045, 1.5], [.08, 1.55], [0, 1.6]], brass));
  const s = sheet(40, 18, (u, v) => { const a = v * Math.PI * .5, x = (u - .5) * 1.7, r = .36 * Math.min(1, Math.pow(1 - Math.pow(Math.abs(u - .5) * 2, 6), .4) + .25); return [x, 1.52 + Math.sin(a + .1) * r * .95, .1 + Math.cos(a * 2 - .1) * r]; });
  mesh(s, mat('#0b5a41', .12, 0, { side: T.DoubleSide, clearcoat: 1, emissive: '#0c7a52', emissiveIntensity: .3 }), 0, 0, 0, g);
  const bulb = mesh(new T.CapsuleGeometry(.07, .9, 6, 16), new T.MeshBasicMaterial({ color: '#fff0c4' }), 0, 1.56, .1, g); bulb.rotation.z = Math.PI / 2; bulb.castShadow = false;
  const l = new T.PointLight('#ffb25c', 16, 8, 1.6); l.position.set(0, 1.25, .35); g.add(l); const ch = mesh(new T.CylinderGeometry(.008, .008, .4, 6), brass, .45, 1.34, .2, g); ch.castShadow = false; mesh(new T.SphereGeometry(.03, 12, 8), brass, .45, 1.13, .2, g); return g;
}
function hourglass() {
  const g = new T.Group(), glass = new T.MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .22, roughness: .04, metalness: 0, clearcoat: 1, side: T.DoubleSide, depthWrite: false }), sand = mat('#d99a4e', .95), w = mat('#fff', .5, 0, { map: wood('#5a3019', '#200e05', 256, 128), clearcoat: .5 });
  for (const y of [.05, 1.35]) { const o = mesh(new T.CylinderGeometry(.38, .4, .1, 40), w, 0, y, 0, g); o.castShadow = true; } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6; mesh(new T.CylinderGeometry(.028, .028, 1.25, 14), brass, Math.cos(a) * .32, .7, Math.sin(a) * .32, g); }
  const p = []; for (let i = 0; i <= 40; i++) { const k = i / 40 * 2 - 1; p.push([.03 + .22 * Math.pow(Math.sin(Math.min(1, Math.abs(k) * 1.08) * Math.PI * .5), 1.5) * (Math.abs(k) > .93 ? .97 : 1), .7 + k * .59]); } const o = lathe(p, glass); o.castShadow = false; g.add(o);
  g.add(lathe([[0, .1], [.23, .1], [.235, .2], [.13, .33], [0, .42]], sand)); g.add(lathe([[0, .74], [.03, .74], [.12, .88], [.17, .96], [0, .93]], sand)); mesh(new T.CylinderGeometry(.008, .008, .4, 6), sand, 0, .58, 0, g); return g;
}
function plant() {
  const g = new T.Group(), leaf = mat('#3f6b38', .5, 0, { side: T.DoubleSide, clearcoat: .3 }), leaf2 = mat('#57863f', .5, 0, { side: T.DoubleSide, clearcoat: .3 });
  g.add(lathe([[0, 0], [.28, 0], [.38, .5], [.43, .5], [.43, .62], [.37, .62], [.35, .54], [0, .54]], mat('#9a4a28', .85))); let r = 3; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const a = i * 2.4, out = .25 + rnd() * .55, up = .55 + rnd() * .75, W = .1 + rnd() * .06; const f = sheet(4, 14, (u, v) => { const q = (u - .5) * 2 * W * Math.sin(Math.min(1, v * 1.02) * Math.PI) * (1.25 - v * .5), d = out * v * (1 + v * .3); return [Math.cos(a) * d - Math.sin(a) * q, .52 + up * Math.sin(v * 2) * .95 + Math.abs(q) * .35, Math.sin(a) * d * .75 + Math.cos(a) * q]; }); mesh(f, i % 3 ? leaf : leaf2, 0, 0, 0, g); } return g;
}
function pile() {
  const g = new T.Group(); let y = 0; [['#24504c', 1.3, .2, .1], ['#7a2e2a', 1.2, .16, -.14], ['#b07a35', 1.05, .13, .22]].forEach(([c, w, t, a]) => { const o = new T.Group(); o.position.y = y + t / 2; o.rotation.y = a; g.add(o); const m = mat(c, .5, 0, { clearcoat: .3 }); for (const s of [-1, 1]) mesh(new RoundedBoxGeometry(w, .03, .86, 3, .012), m, 0, s * (t / 2 - .015), 0, o); mesh(new T.BoxGeometry(w - .06, t - .05, .8), paperY(), 0, 0, 0, o); mesh(new RoundedBoxGeometry(w, t, .05, 3, .02), m, 0, 0, .42, o); for (const x of [-.36, .36]) mesh(new T.BoxGeometry(.03, t + .004, .055), gold, x * w, 0, .42, o); y += t; });
  const cup = new T.Group(); cup.position.y = y; g.add(cup); const china = mat('#f5ecd9', .2, 0, { clearcoat: 1, side: T.DoubleSide }); cup.add(lathe([[0, .015], [.18, .015], [.32, .06], [.33, .075], [.17, .035], [0, .035]], china), lathe([[0, .04], [.1, .04], [.12, .08], [.2, .2], [.215, .32], [.2, .32], [.18, .2], [.1, .09], [0, .08]], china)); mesh(new T.CircleGeometry(.195, 30), mat('#4a2410', .15, 0), 0, .27, 0, cup).rotation.x = -Math.PI / 2; mesh(new T.TorusGeometry(.07, .018, 10, 24), china, .25, .2, 0, cup); return g;
}
function inkwell() {
  const g = new T.Group(); g.add(lathe([[0, 0], [.3, 0], [.33, .05], [.33, .3], [.25, .4], [.14, .43], [.14, .52], [.17, .54], [.17, .58], [.1, .58], [.1, .45], [0, .44]], mat('#14233a', .1, 0, { clearcoat: 1 }))); g.add(lathe([[.17, .5], [.185, .52], [.185, .57], [.17, .59]], brass));
  const f = new T.Group(); f.position.set(.02, .42, 0); f.rotation.z = -.42; g.add(f); mesh(new T.CylinderGeometry(.012, .018, 1.5, 8), mat('#efe6d2', .6), 0, .75, 0, f);
  mesh(sheet(8, 30, (u, v) => { const q = (u - .5) * 2, W = .17 * Math.pow(Math.sin(Math.min(1, v + .04) * Math.PI), .6) * (u < .5 ? 1 : .75); return [q * W + v * v * .1 - .02, .4 + v * 1.15 - Math.abs(q) * .1 + Math.sin(v * 70) * .006, Math.abs(q) * .03 + .015]; }), mat('#c9d3cf', .85, 0, { side: T.DoubleSide, sheen: 1 }), 0, 0, 0, f); return g;
}
const mini = k => () => { const g = new T.Group(), t = typewriter(); t.userData.tick(0); t.scale.setScalar(k); t.position.y = 1.68 * k; t.rotation.y = -.32; g.add(t); return g; };
const PROPS = [[['lamp', lamp, 1.95, 2], ['hourglass', hourglass, .95, 1.45], ['plant', plant, 1.7, 1.75], ['pile', pile, 1.55, .95]], [['machine', mini(.47), 2.9, 1.85], ['inkwell', inkwell, 1.5, 1.75], ['pile2', pile, 1.55, .95]]];

export function shelf3d(canvas, scroller, lists) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .95; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(); s.background = new T.Color('#120b07'); s.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .3;
  const key = new T.DirectionalLight('#ffd6a0', 2.1); key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.bias = -.0006; key.shadow.normalBias = .02; s.add(key, key.target);
  const glow = new T.PointLight('#ffb566', 1, 0, 1.4); s.add(glow);
  const still = matchMedia('(prefers-reduced-motion: reduce)'), W1 = wood('#5c3014', '#1c0a02'), W2 = wood('#40200e', '#120602');
  const front = mat('#fff', .42, 0, { clearcoat: .35, clearcoatRoughness: .4 }), wall = mat('#fff', .85), made = new Map(), props = new Map(), ptr = { x: 0, y: 0 };
  let frameG = null, vols = [], on = false, raf = 0, w = 0, h = 0, D = 20, sx = 0, sy = 0, fresh = false, opening = null, lost = false, fine = 1, last = 0, slow = 0, cur = 0, rest = 0, sharp = false;
  const size = (k, force) => { if (k === cur && !force) return; cur = k; r.setPixelRatio(Math.min(2, devicePixelRatio || 1) * k); r.setSize(w, h, false); };
  const px = v => v * U, kick = () => { if (on && !raf && !lost) raf = requestAnimationFrame(draw); };

  function furniture(rows, top, total) {
    if (frameG) { s.remove(frameG); frameG.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.userData.own) { o.material.map.dispose(); o.material.dispose(); } } }); }
    frameG = new T.Group(); s.add(frameG); const WW = px(w) + .5, cx = px(w) / 2;
    const plank = (ww, hh, dd, x, y, z, tex = W1, turn) => { const m = (turn || tex === W2 ? wall : front).clone(); m.map = tile(tex, turn ? hh / 7 : ww / 7, turn ? ww / 1.6 : hh / 1.6, turn); m.map.offset.set(Math.random(), Math.random()); const o = mesh(new RoundedBoxGeometry(ww, hh, dd, 2, Math.min(.035, hh / 3, ww / 3)), m, x, y, z, frameG); o.userData.own = true; return o; };
    /* fond en lames verticales */
    const n = Math.max(3, Math.round(px(w) / 1.5)), lw = (WW + 3) / n, H = px(total) + 4; for (let i = 0; i < n; i++) plank(lw - .025, H, .1, cx - (WW + 3) / 2 + (i + .5) * lw, -px(total) / 2, -DEEP - .05, W2, true).castShadow = false;
    const gut = Math.min(.3, Math.max(.07, px(w) * .014)); for (const e of [0, 1]) plank(gut * 2, H, DEEP + .2, e ? px(w) : 0, -px(total) / 2, -DEEP / 2 + .12, W1, true);
    plank(WW, .5, DEEP + .1, cx, .27, -DEEP / 2 + .05);
    for (const y of rows) plank(WW - .1, LIP, DEEP + .1, cx, -px(y) - LIP / 2, -DEEP / 2 + .05);
    plank(WW, .5, .5, cx, -px(total) - .1, -.1);
    /* meuble bas : des tiroirs s'il reste de la place */
    const low = rows.length ? rows[rows.length - 1] + 44 : 0, rest = total - low;
    if (rest > 70) { const k = Math.max(1, Math.round(rest / 190)), hh = px(rest) / k, c = Math.max(1, Math.round(px(w) / 5)), ww = (px(w) - gut * 2) / c;
      for (let j = 0; j < k; j++) for (let i = 0; i < c; i++) { const x = gut + (i + .5) * ww, y = -px(low) - (j + .5) * hh; plank(ww, hh, .3, x, y, -.35, W2); plank(ww - .16, hh - .16, .14, x, y, -.14); plank(ww - .5, hh - .5, .06, x, y, -.05);
        const kn = mesh(new T.SphereGeometry(.1, 24, 16), brass, x, y, .1, frameG), pl = mesh(new T.CylinderGeometry(.13, .15, .05, 28), brass, x, y, -.01, frameG); pl.rotation.x = Math.PI / 2; kn.userData.keep = pl.userData.keep = true; } }
  }
  function layout() {
    w = scroller.clientWidth; h = scroller.clientHeight; if (!w || !h) return; const total = Math.max(scroller.scrollHeight, h), base = scroller.getBoundingClientRect(), off = scroller.scrollTop - base.top, rows = [];
    D = Math.min(26, Math.max(10, px(w) * 1.35)); size(fine, true);
    for (const v of vols) { const b = v.el.getBoundingClientRect(); v.r = { x: b.left - base.left, y: b.top + off, w: b.width, h: b.height }; if (!b.height) continue; const y = Math.round(v.r.y + b.height); if (!rows.some(q => Math.abs(q - y) < 3)) rows.push(y); v.stale = true; }
    rows.sort((a, b) => a - b); furniture(rows, 0, total);
    props.forEach(p => { p.visible = false; });
    lists.forEach((l, k) => { const c = l.children, e = c.length && c[c.length - 1].firstElementChild.getBoundingClientRect(); if (!e || !e.height) return; const y = e.bottom + off, hh = px(e.height), pad = 16 + w * .012; let free = px(w - pad - (e.right - base.left)) - .3, x0 = px(e.right - base.left) + .25; const use = [], scale = hh / 2.55;
      for (const p of PROPS[k]) { if (p[2] * scale + .25 <= free) { use.push(p); free -= p[2] * scale + .25; } }
      if (k === 0 && use.length > 2) use.push(use.shift()); const gap = Math.min(2.4, free / (use.length + .5)); let x = x0 + (gap < 2.4 ? gap : Math.min(free * .3, 2.4)); if (gap >= 2.4) x = px(w - pad) - use.reduce((a, p) => a + p[2] * scale + .25, 0) - gap * (use.length - 1) - .4;
      for (const p of use) { let o = props.get(p[0]); if (!o) { o = p[1](); props.set(p[0], o); s.add(o); } o.visible = true; o.scale.setScalar(scale); o.position.set(x + p[2] * scale / 2, -px(y) + .004, -.75); x += p[2] * scale + .25 + gap; } });
  }
  /* seuls les volumes proches de l'écran existent vraiment */
  function near(v, mid) { const d = Math.abs(v.r.y + v.r.h / 2 - mid); if (!v.r.h) return false; if (d < h * .5 + v.r.h * 1.5) { if (v.stale || !v.g) build(v); } else if (v.g && d > h * 2) { s.remove(v.g); drop(v.key); v.g = v.key = null; } return !!v.g; }
  function drop(k) { const g = made.get(k); if (!g) return; made.delete(k); const keep = new Set(Object.values(shared)); g.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); [].concat(o.material).forEach(m => { if (keep.has(m) || m === brass) return; for (const t of ['map', 'roughnessMap']) if (m[t]) m[t].dispose(); m.dispose(); }); }); }
  function build(v) {
    v.stale = false;
    const W = px(v.r.w), H = px(v.r.h), k = v.id + '|' + v.title + '|' + v.pc + '|' + Math.round(W * 50) + '|' + (v.text || '').slice(0, 900); v.a = v.typed ? .2 : .36; v.t = v.typed ? .12 : Math.min(.55, .2 + Math.sqrt(v.size || 0) / 2600) * W / 1.7;
    if (v.key !== k) { let g = made.get(k); if (!g) { const bw = (W - v.t * Math.sin(v.a)) / Math.cos(v.a); g = v.typed ? typed(v, bw, H - .06) : volume(v, bw, H - .05 - (v.size || 0) % 7 * .012, v.t); g.userData.box = [bw, new T.Box3().setFromObject(g)]; made.set(k, g); } if (v.g && v.g !== g) s.remove(v.g); v.key = k; v.g = g; }
    s.add(v.g); v.bw = v.g.userData.box[0]; const x = px(v.r.x + v.r.w / 2), look = Math.atan((px(w) / 2 - x) / D) * .75;
    v.home = { x, y: -px(v.r.y + v.r.h) - v.g.userData.box[1].min.y + .004, z: -(v.bw / 2 * Math.sin(v.a) + v.t / 2) - .02, ry: v.a + look }; if (v.cur) return; v.cur = { ...v.home, op: 0 };
  }
  function draw(now) {
    raf = 0; if (!on || !w) return; let busy = false; const q = still.matches, top = scroller.scrollTop, ease = (o, k, to, f = .16) => { const d = to - o[k]; if (q || Math.abs(d) < .0008) { o[k] = to; return; } o[k] += d * f; busy = true; };
    const P = { x: sx, y: sy }; ease(P, 'x', q ? 0 : ptr.x, .08); ease(P, 'y', q ? 0 : ptr.y, .08); sx = P.x; sy = P.y;
    /* la caméra se décale un peu, le plan de la page reste fixe */
    const cx = px(w) / 2, cy = -px(top + h / 2), dx = sx * .9, dy = -sy * .5, n = .5, f = D + 6, a = n / D; cam.position.set(cx + dx, cy + dy, D); cam.near = n; cam.far = f; cam.projectionMatrix.makePerspective((-px(w) / 2 - dx) * a, (px(w) / 2 - dx) * a, (px(h) / 2 - dy) * a, (-px(h) / 2 - dy) * a, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const R = Math.max(px(w), px(h)) / 2 + 2.5; key.target.position.set(cx, cy, -.5); key.position.set(cx - 7, cy + 9, 15); if (key.R !== R) { key.R = R; Object.assign(key.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 40 }); key.shadow.camera.updateProjectionMatrix(); }
    glow.position.set(cx, cy + px(h) * .2, 7); glow.intensity = 7 + px(w) * .5;
    vols.forEach(v => {
      if (!near(v, top + h / 2)) return; const c = v.cur, m = v.home, lift = v.hover && !opening ? 1 : 0;
      if (opening && opening.v === v) {
        const k = Math.min(1, (now - opening.t) / 620), e = 1 - Math.pow(1 - Math.min(1, k * 1.5), 3), o = Math.max(0, (k - .3) / .7), z = Math.max(1, D - D * px(v.r.h) / (px(h) * .74)); c.x = opening.f.x + (cx + (v.typed ? 0 : v.bw * .42 * o) - opening.f.x) * e; c.y = opening.f.y + (cy - opening.f.y) * e; c.z = opening.f.z + (Math.min(z, D * .8) - opening.f.z) * e; c.ry = opening.f.ry * (1 - e); c.op = v.typed ? 0 : o * o * (3 - 2 * o) * 2.75; busy = true;
        if (k === 1 && opening.done) { const d = opening.done; opening.done = null; d(); }
      } else {
        if (v.wait) { if (now < v.wait) { busy = true; v.g.visible = false; return; } v.wait = 0; c.z = m.z + 2.2; c.y = m.y + .5; c.ry = m.ry - .9; } v.g.visible = true;
        ease(c, 'x', m.x + lift * .02); ease(c, 'y', m.y + lift * .07); ease(c, 'z', m.z + lift * .85); ease(c, 'ry', m.ry - lift * v.a * .55); ease(c, 'op', lift && !v.typed ? .16 : 0);
      }
      v.g.position.set(c.x, c.y, c.z); v.g.rotation.set(0, c.ry, 0); const hg = v.g.userData.hinge; if (hg) hg.rotation.y = -c.op;
    });
    /* appareil à la peine : on dessine moins fin pendant les mouvements, puis net au repos */
    if (last && now - last > 50) { if (++slow > 8 && fine > .6) { slow = 0; fine *= .75; } } else if (slow) slow--; last = busy ? now : 0;
    clearTimeout(rest); if (fine < 1) { if (!sharp) size(fine); else { sharp = false; size(1); } if (!busy) { rest = setTimeout(() => { if (cur < 1) { sharp = true; kick(); } }, 180); } }
    r.render(s, cam); canvas.parentElement.classList.add('on3d'); if (busy) kick();
  }
  const move = e => { const b = scroller.getBoundingClientRect(); if (e.pointerType === 'touch') return; ptr.x = (e.clientX - b.left) / b.width * 2 - 1; ptr.y = (e.clientY - b.top) / b.height * 2 - 1; kick(); };
  const hot = e => { const el = e.target.closest && e.target.closest('.cover'), yes = e.type === 'pointerover' || e.type === 'focusin'; vols.forEach(v => { if (v.el === el) v.hover = yes && (e.type !== 'focusin' || el.matches(':focus-visible')); }); kick(); };
  scroller.addEventListener('scroll', kick, { passive: true }); scroller.addEventListener('pointermove', move); for (const t of ['pointerover', 'pointerout', 'focusin', 'focusout']) scroller.addEventListener(t, hot);
  new ResizeObserver(() => { if (on && (scroller.clientWidth !== w || scroller.clientHeight !== h)) { layout(); kick(); } }).observe(scroller);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.parentElement.classList.remove('on3d'); }); 
  return {
    /* items : { el, id, title, author, color, typed, text, size, pc } */
    set(items) {
      const old = new Map(vols.map(v => [v.id, v])); opening = null; canvas.parentElement.classList.remove('opening');
      vols = items.map((it, i) => { const p = old.get(it.id); old.delete(it.id); return p ? Object.assign(p, it, { hover: false }) : { ...it, wait: still.matches ? 0 : performance.now() + 80 + Math.min(i, 14) * 70 }; });
      old.forEach(v => { if (v.g) s.remove(v.g); });
      /* on libère les volumes qui ne servent plus */
      on = true; canvas.parentElement.classList.add('laid'); layout(); const used = new Set(vols.map(v => v.key)); made.forEach((g, k) => { if (!used.has(k)) drop(k); });
      kick();
    },
    open(id, done) { const v = vols.find(v => v.id === id); if (!on || lost || still.matches || !v || !v.cur || opening) return opening ? undefined : done(); opening = { v, t: performance.now(), f: { ...v.cur }, done }; canvas.parentElement.classList.add('opening'); kick(); },
    stop() { on = false; opening = null; canvas.parentElement.classList.remove('opening'); cancelAnimationFrame(raf); raf = 0; vols.forEach(v => { v.hover = false; v.cur = v.home && { ...v.home, op: 0 }; }); }
  };
}
