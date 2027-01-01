/* Scènes 3D : l'accueil ici, l'étagère dans etagere.mjs. Compilées dans js/scene3d.js (voir README). */
import { T, RoundedBoxGeometry, RoomEnvironment, canvasTex, mat, mesh, sheet, grain, chrome, dark, brass, gold, wood } from './base.mjs';
import { typewriter } from './machine.mjs';
import { shelf3d } from './etagere.mjs';

function book() {
  const g = new T.Group(), H = 3, L = 2.15;
  const leather = mat('#5e1a18', .55, 0, { clearcoat: .35, clearcoatRoughness: .4 }), edge = mat('#fff', .9, 0, { map: canvasTex(16, 256, (c, w, h) => { for (let y = 0; y < h; y++) { c.fillStyle = y % 5 < 2 ? '#c9b48b' : '#efe2c3'; c.fillRect(0, y, w, 1); } }) });
  edge.map.wrapT = T.RepeatWrapping;
  const curve = u => .1 + .5 * Math.pow(Math.sin(Math.min(1, u * 1.9 + .02) * Math.PI / 2), .75) * (1 - .52 * Math.pow(Math.max(0, u - .22) / .78, 1.25));
  const page = (side, title) => canvasTex(1024, 1400, (c, w, h) => {
    grain(c, w, h, '#f6ecd6'); c.fillStyle = '#0e0905'; const L = title[1]; let y = 330;
    if (side > 0) { c.font = '600 62px Literata,Georgia,serif'; c.textAlign = 'center'; c.fillText(title[0], w / 2, 200); c.fillStyle = '#9c3b32'; c.fillRect(w / 2 - 60, 238, 120, 6); c.fillStyle = '#0e0905'; } else y = 180;
    c.textAlign = 'left'; c.font = '600 47px Literata,Georgia,serif'; L.forEach(l => { c.fillText(l, 140, y); y += 74; });
    const s = c.createLinearGradient(side > 0 ? 0 : w, 0, side > 0 ? w * .3 : w * .7, 0); s.addColorStop(0, 'rgba(80,50,20,.5)'); s.addColorStop(1, 'rgba(80,50,20,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
  });
  const left = ['Maître Corbeau, sur un arbre', 'perché,', 'Tenait en son bec un fromage.', 'Maître Renard, par l’odeur', 'alléché,', 'Lui tint à peu près ce langage :', '« Hé ! bonjour, Monsieur du', 'Corbeau.', 'Que vous êtes joli ! que vous', 'me semblez beau !', 'Sans mentir, si votre ramage', 'Se rapporte à votre plumage,', 'Vous êtes le Phénix des hôtes', 'de ces bois. »'];
  const right = ['La Cigale, ayant chanté', 'Tout l’été,', 'Se trouva fort dépourvue', 'Quand la bise fut venue :', 'Pas un seul petit morceau', 'De mouche ou de vermisseau.', 'Elle alla crier famine', 'Chez la Fourmi sa voisine,', 'La priant de lui prêter', 'Quelque grain pour subsister', 'Jusqu’à la saison nouvelle.'];
  const tex = { [-1]: page(-1, ['', left]), 1: page(1, ['La Cigale et la Fourmi', right]) };
  for (const s of [-1, 1]) {
    const cover = mesh(new RoundedBoxGeometry(L + .2, .09, H + .24, 4, .04), leather, s * (L / 2 + .13), -.02, 0, g); cover.rotation.z = s * .05;
    const half = new T.Shape(); half.moveTo(0, .03); for (let i = 0; i <= 40; i++) half.lineTo(i / 40 * L, curve(i / 40)); half.lineTo(L, .05); half.closePath();
    const eg = new T.ExtrudeGeometry(half, { depth: H, bevelEnabled: false }); eg.translate(0, 0, -H / 2); const uv = eg.attributes.uv, po = eg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, po.getY(i) * 1.6);
    const m = mesh(eg, edge.clone(), 0, 0, 0, g); m.material.side = T.DoubleSide; m.scale.x = s;
    const f = sheet(40, 1, (u, v) => { const x = s > 0 ? u : 1 - u; return [s * x * L * 1.005, curve(x) + .006, (.5 - v) * H]; }); mesh(f, mat('#fff', .85, 0, { map: tex[s] }), 0, 0, 0, g);
  }
  const spine = mesh(new T.CylinderGeometry(.2, .2, H + .24, 24, 1, false, 0, Math.PI), leather, 0, -.0, 0, g); spine.rotation.set(Math.PI / 2, Math.PI / 2, 0); spine.scale.x = .6;
  mesh(sheet(1, 30, (u, v) => { const z = -H / 2 + v * (H + .8), over = Math.max(0, z - H / 2); return [.12 + (u - .5) * .13 + Math.sin(v * 5) * .04, over ? .2 - over * over * 1.1 : .26, z - over * .25]; }), mat('#b8322c', .5, 0, { side: T.DoubleSide, sheen: 1 }), 0, 0, 0, g);
  /* une page qui se tourne */
  const N = 30, leaf = sheet(N, 1, (u, v) => [u, 0, (.5 - v) * H]), pf = mat('#fff', .85, 0, { map: tex[1] }), pb = mat('#fff', .85, 0, { map: tex[-1].clone(), side: T.BackSide }); pb.map.wrapS = T.RepeatWrapping; pb.map.repeat.x = -1;
  const lf = mesh(leaf, pf, 0, 0, 0, g), lb = mesh(leaf, pb, 0, 0, 0, g);
  g.userData.tick = t => {
    const k = (t % 7) / 2.6, on = k < 1; lf.visible = lb.visible = on; if (!on) return;
    const e = k * k * (3 - 2 * k), p = leaf.attributes.position, bend = Math.sin(e * Math.PI) * 1.15; let x = 0, y = .13;
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = e * Math.PI - bend * (u - .35), rx = u * L * (1 - 2 * e >= 0 ? 1 : -1), rest = curve(u) + .012, w = Math.sin(e * Math.PI);
      const m = Math.min(1, w * 2.2); const px = x * m + rx * (1 - m), py = Math.max(y, 0) * m + rest * (1 - m);
      for (const j of [0, 1]) p.setXYZ(j * (N + 1) + i, px, Math.max(py, curve(Math.min(1, Math.abs(px) / L)) + .012), (.5 - j) * H);
      x += Math.cos(a) * L / N; y += Math.sin(a) * L / N;
    }
    p.needsUpdate = true; leaf.computeVertexNormals();
  };
  g.children.forEach(o => { o.position.y -= .25; });
  g.userData.size = [5.1, 4.3]; g.userData.pose = [.82, .36]; return g;
}

/* Les quatre objets des raccourcis. tick(t, h) : h va de 0 à 1 quand on les survole. */
function leafAndPen() {
  const g = new T.Group(), tex = canvasTex(512, 700, (c, w, h) => { grain(c, w, h, '#f7edd5'); c.strokeStyle = '#7f97a866'; c.lineWidth = 3; for (let y = 150; y < h - 40; y += 62) { c.beginPath(); c.moveTo(50, y); c.lineTo(w - 50, y); c.stroke(); } c.strokeStyle = '#b8322c88'; c.beginPath(); c.moveTo(95, 0); c.lineTo(95, h); c.stroke(); });
  const curl = (u, v) => { const q = Math.max(0, u + 1 - v - 1.42); return [(u - .5) * 1.75 - q * .35, (v - .5) * 2.4 + q * .25, Math.sin(v * 3) * .1 + q * q * 2.6]; };
  for (const i of [1, 0]) { const o = mesh(sheet(24, 24, curl), mat('#fff', .85, 0, { map: tex, side: T.DoubleSide }), i * .13, -i * .09, -i * .1, g); o.rotation.z = -i * .1; }
  const pen = new T.Group(); g.add(pen); const lac = mat('#1f5a4d', .2, .1, { clearcoat: 1 });
  mesh(new T.CylinderGeometry(.1, .085, .95, 28), lac, 0, .85, 0, pen); mesh(new T.CylinderGeometry(.085, .1, .55, 28), lac, 0, 1.64, 0, pen); mesh(new T.SphereGeometry(.085, 20, 12), lac, 0, 1.91, 0, pen);
  mesh(new T.CylinderGeometry(.108, .108, .07, 28), gold, 0, 1.35, 0, pen); mesh(new T.CylinderGeometry(.08, .055, .26, 24), dark, 0, .26, 0, pen); mesh(new T.ConeGeometry(.055, .24, 20), gold, 0, .02, 0, pen).rotation.x = Math.PI;
  pen.rotation.set(.5, 0, -.5);
  g.userData.tick = (t, h) => { const w = .05 + h * .3; pen.position.set(-.1 + Math.sin(t * 3.1) * w, .12 + Math.sin(t * 6.3) * .035 * (1 + h), .26); };
  g.userData.size = [2.6, 2.7]; g.userData.pose = [-.3, -.18]; return g;
}
function bookcase() {
  const g = new T.Group(), m = mat('#fff', .5, 0, { map: wood('#7a4a28', '#3a1e0d'), clearcoat: .4, clearcoatRoughness: .4 }), W = 2.3, H = 2.5, cols = ['#7a2e2a', '#2c4a5e', '#56703f', '#a86a2c', '#5d4674', '#24605a'], pull = [];
  const box = (w, h, d, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 3, .03), m, x, y, z, g);
  for (const x of [-1, 1]) box(.12, H, .8, x * W / 2, 0, 0); for (const y of [-1, 0, 1]) box(W, .12, .8, 0, y * (H / 2 - .06), 0); box(W, H, .06, 0, 0, -.38);
  let n = 0;
  for (const y of [-1.13, .06]) { let x = -W / 2 + .1; while (x < W / 2 - .32) { const t = .14 + (n * 7 % 5) * .025, h = .72 + (n * 5 % 4) * .07, b = new T.Group(); b.position.set(x + t / 2, y + h / 2, .02); g.add(b); const c = mat(cols[n % 6], .5, 0, { clearcoat: .3 });
    mesh(new RoundedBoxGeometry(t - .01, h, .6, 3, .03), c, 0, 0, 0, b); for (const k of [-.32, .32]) mesh(new T.BoxGeometry(t - .005, .025, .61), gold, 0, k * h, 0, b); x += t; n++; if (n === 4 || n === 13) pull.push(b); } }
  g.userData.tick = (t, h) => pull.forEach((b, i) => { const k = Math.max(h, Math.max(0, Math.sin(t * .9 + i * 3))); b.position.z = .02 + k * .36; b.rotation.x = k * .12; });
  g.userData.size = [3, 3.1]; g.userData.pose = [.16, -.5]; return g;
}
function crate() {
  const g = new T.Group(), m = mat('#fff', .55, 0, { map: wood('#96602f', '#4a260f'), clearcoat: .3 }), W = 2.5, D = 1.7, H = 1.05, leaves = [];
  const wall = (w, h, d, x, y, z, p = g) => mesh(new RoundedBoxGeometry(w, h, d, 3, .03), m, x, y, z, p);
  wall(W, .1, D, 0, -H / 2, 0); for (const s of [-1, 1]) { wall(W, H, .1, 0, 0, s * D / 2); wall(.1, H, D, s * W / 2, 0, 0); for (const z of [-1, 1]) mesh(new RoundedBoxGeometry(.2, .2, .2, 3, .03), brass, s * (W / 2 - .03), -H / 2 + .07, z * (D / 2 - .03), g); }
  const lid = new T.Group(); lid.position.set(0, H / 2, -D / 2); g.add(lid); wall(W + .08, .12, D + .1, 0, .06, D / 2, lid);
  const paper = canvasTex(256, 200, (c, w, h) => { grain(c, w, h, '#f6ecd6'); c.fillStyle = '#4a4038'; c.font = '17px "Special Elite",monospace'; ['Cher journal,', 'Ce soir, la lampe', 'est allumée et'].forEach((l, i) => c.fillText(l, 26, 44 + i * 30)); });
  for (let i = 0; i < 6; i++) { const o = mesh(new T.BoxGeometry(2.1, 1.1, .025), mat(i % 3 === 1 ? '#e7c98d' : '#fff', .9, 0, { map: paper }), (i % 2) * .08 - .04, 0, .55 - i * .21, g); o.rotation.x = -.1; leaves.push(o); }
  mesh(new RoundedBoxGeometry(.62, .3, .03, 3, .01), brass, 0, .05, D / 2 + .06, g); const tag = mesh(new T.PlaneGeometry(.5, .2), mat('#f6ecd6', .9), 0, .05, D / 2 + .08, g); tag.castShadow = false;
  g.userData.tick = (t, h) => { lid.rotation.x = -1.35 - Math.sin(t * .8) * .09 - h * .35; leaves.forEach((o, i) => { o.position.y = .16 + Math.max(0, Math.sin(t * 1.1 - i * .9)) * .1 + h * (i === 1 ? .42 : .1); }); };
  g.children.forEach(o => { o.position.y -= .35; }); leaves.forEach((o, i) => { const f = g.userData.tick; if (!i) g.userData.tick = (t, h) => { f(t, h); leaves.forEach(q => { q.position.y -= .35; }); }; });
  g.userData.size = [3.5, 3.2]; g.userData.pose = [.42, -.5]; return g;
}
function gears() {
  const g = new T.Group(), gear = (r, n, m, hub) => {
    const s = new T.Shape(), p = Math.PI * 2 / n; for (let i = 0; i < n; i++) for (const [k, q] of [[0, r], [.16, r + .2], [.42, r + .2], [.58, r]]) { const a = (i + k) * p; s[i || k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
    if (r > .6) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, h = new T.Path(); h.absarc(Math.cos(a) * r * .6, Math.sin(a) * r * .6, r * .2, 0, Math.PI * 2); s.holes.push(h); }
    const e = new T.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelSize: .03, bevelThickness: .04, bevelSegments: 4, curveSegments: 20 }); e.translate(0, 0, -.1); const o = new T.Group(); mesh(e, m, 0, 0, 0, o); mesh(new T.CylinderGeometry(hub, hub, .44, 32), chrome, 0, 0, 0, o).rotation.x = Math.PI / 2; const sl = mesh(new T.BoxGeometry(hub * 1.5, hub * .22, .04), dark, 0, 0, .21, o); sl.rotation.z = .6; g.add(o); return o; };
  const a = gear(.95, 16, brass, .2), b = gear(.47, 8, mat('#1f5a4d', .3, .4, { clearcoat: 1 }), .14); a.position.set(-.32, -.22, 0); b.position.set(.86, .84, 0);
  let ang = 0, last = 0; g.userData.tick = (t, h) => { ang += Math.min(.1, Math.max(0, t - last)) * (.35 + h * 1.8); last = t; a.rotation.z = ang; b.rotation.z = -ang * 2 + .28; };
  g.userData.size = [3.2, 3]; g.userData.pose = [-.22, -.5]; return g;
}

window.App = window.App || {};
App.shelf3d = shelf3d;
App.scene3d = (canvas, host, slots) => {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .92; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setScissorTest(true); r.autoClear = false;
  const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), ptr = { x: 0, y: 0 };
  const views = [typewriter, book, leafAndPen, bookcase, crate, gears].slice(0, slots.length).map((f, i) => {
    const o = f();
    const s = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60), hold = new T.Group(); s.environment = env; s.environmentIntensity = .42; hold.add(o); s.add(hold);
    const key = new T.DirectionalLight('#ffe2b0', 2.5); key.position.set(-3.5, 6.5, 5); key.castShadow = true; key.shadow.mapSize.setScalar(i < 2 ? 1024 : 512); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; s.add(key);
    const back = new T.PointLight('#ff9d4a', 40, 14); back.position.set(3.5, 2.5, -3.5); s.add(back);
    return { s, cam, hold, o, slot: slots[i], hover: 0, ph: i * 2.1 };
  });
  slots.forEach((e, i) => { const b = e.closest('button'); b.addEventListener('pointerenter', () => { views[i].want = 1; }); b.addEventListener('pointerleave', () => { views[i].want = 0; }); });
  const move = e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }; let raf = 0, t0 = 0, sx = 0, sy = 0;
  function frame(now) {
    const t = now / 1000 - t0, w = canvas.clientWidth, h = canvas.clientHeight, pr = Math.min(2, devicePixelRatio || 1), box = canvas.getBoundingClientRect();
    if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) { r.setPixelRatio(pr); r.setSize(w, h, false); }
    sx += (ptr.x - sx) * .06; sy += (ptr.y - sy) * .06; r.setScissor(0, 0, w, h); r.setViewport(0, 0, w, h); r.clear();
    for (const v of views) {
      const b = v.slot.getBoundingClientRect(), x = b.left - box.left, y = box.bottom - b.bottom; if (!b.width || !b.height) continue;
      const [ow, oh] = v.o.userData.size, asp = b.width / b.height, dist = Math.max(oh, ow / asp) / 2 / Math.tan(13 * Math.PI / 180) + 1.6, small = v.o.userData.size[0] < 4;
      v.cam.aspect = asp; v.cam.zoom = 1 / 1.5; v.cam.position.set(0, .25, dist); v.cam.lookAt(0, 0, 0); v.cam.updateProjectionMatrix();
      v.hover += ((v.want || 0) - v.hover) * .1; const q = still.matches ? 0 : 1, T0 = t + v.ph, [rx, ry] = v.o.userData.pose;
      v.hold.position.y = q * Math.sin(T0 * 1.05) * (small ? .06 : .13) + v.hover * .12; v.hold.rotation.set(rx + q * (Math.sin(T0 * .7) * .045 + sy * .12), ry + q * (Math.sin(T0 * .45) * .16 + sx * .3), q * Math.sin(T0 * .6) * .03); v.hold.scale.setScalar(1 + v.hover * (small ? .1 : .05));
      if (q) v.o.userData.tick(t, v.hover); else if (!v.once) { v.once = true; v.o.userData.tick(3, 0); }
      /* la vue déborde de sa case pour ne jamais couper l'objet */
      const ex = b.width / 4, ey = b.height / 4; r.setViewport(x - ex, y - ey, b.width * 1.5, b.height * 1.5); r.setScissor(x - ex, y - ey, b.width * 1.5, b.height * 1.5); r.clearDepth(); r.render(v.s, v.cam);
    }
    canvas.classList.add('on'); raf = still.matches ? 0 : requestAnimationFrame(frame);
  }
  const again = () => { if (still.matches && !raf && on) requestAnimationFrame(frame); }; let on = false;
  addEventListener('resize', again); host.addEventListener('scroll', again);
  return {
    start() { if (on) return; on = true; host.addEventListener('pointermove', move); if (!t0) t0 = performance.now() / 1000; raf = requestAnimationFrame(frame); },
    stop() { on = false; cancelAnimationFrame(raf); raf = 0; host.removeEventListener('pointermove', move); },
    _r: r
  };
};
