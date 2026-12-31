/* Scène 3D de l'accueil : une machine à écrire et un livre qui flottent. Compilée dans js/scene3d.js (voir README). */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const mat = (color, roughness = .5, metalness = 0, o = {}) => new T.MeshPhysicalMaterial({ color, roughness, metalness, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
/* Surface réglée : une courbe (y, z ou x, y) tirée sur une largeur. */
function sheet(nu, nv, f) {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const grain = (c, w, h, base) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 90; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '90,60,20' : '255,250,235'},.05)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

const chrome = mat('#d9d4ca', .2, 1), dark = mat('#17140f', .55, .1), brass = mat('#c89a4a', .28, 1);

function typewriter() {
  const g = new T.Group(), enamel = mat('#1f5a4d', .32, .1, { clearcoat: 1, clearcoatRoughness: .12 }), W = 4;
  /* carrosserie : profil de côté, arrondi, extrudé sur la largeur */
  const s = new T.Shape(); s.moveTo(-1.55, .12); s.lineTo(1.95, .12); s.quadraticCurveTo(2.12, .14, 2.1, .32); s.quadraticCurveTo(2.08, .48, 1.9, .52);
  s.lineTo(.55, .92); s.quadraticCurveTo(.32, 1, .24, 1.2); s.quadraticCurveTo(.1, 1.52, -.25, 1.55); s.lineTo(-1.35, 1.42); s.quadraticCurveTo(-1.62, 1.38, -1.62, 1.1); s.closePath();
  const b = new T.ExtrudeGeometry(s, { depth: W - .3, bevelEnabled: true, bevelThickness: .15, bevelSize: .12, bevelSegments: 8, curveSegments: 20 }); b.translate(0, 0, -(W - .3) / 2); b.rotateY(-Math.PI / 2);
  mesh(b, enamel, 0, 0, 0, g);
  const slope = Math.atan2(.4, 1.35);
  const deck = mesh(new RoundedBoxGeometry(3.5, .1, 1.5, 4, .05), dark, 0, .83, 1.24, g); deck.rotation.x = slope;
  /* corbeille des marteaux */
  const fan = new T.Group(); fan.position.set(0, 1.3, .3); fan.rotation.x = -.62; g.add(fan);
  mesh(new T.CylinderGeometry(.92, .92, .12, 48, 1, false, Math.PI / 2, Math.PI), dark, 0, 0, 0, fan).rotation.set(-Math.PI / 2, 0, 0);
  const rim = mesh(new T.TorusGeometry(.92, .035, 12, 48, Math.PI), chrome, 0, 0, .06, fan); rim.rotation.z = Math.PI;
  for (let i = 0; i < 25; i++) { const a = Math.PI + (i + .5) / 25 * Math.PI, h = mesh(new T.BoxGeometry(.022, .62, .03), chrome, Math.cos(a) * .52, Math.sin(a) * .52, .075, fan); h.rotation.z = a - Math.PI / 2; }
  /* bobines du ruban */
  for (const x of [-1.42, 1.42]) { const p = new T.Group(); p.position.set(x, 1.6, -.28); g.add(p); mesh(new T.CylinderGeometry(.4, .4, .1, 40), dark, 0, 0, 0, p); mesh(new T.CylinderGeometry(.37, .4, .035, 40), chrome, 0, .065, 0, p); mesh(new T.CylinderGeometry(.09, .1, .12, 20), brass, 0, .11, 0, p); }
  /* chariot */
  const car = new T.Group(); car.position.set(0, 1.98, -.86); g.add(car);
  mesh(new RoundedBoxGeometry(4.3, .2, .75, 4, .08), enamel, 0, -.36, -.02, car);
  const along = (r, l, m, x, y, z, seg = 40) => { const o = mesh(new T.CylinderGeometry(r, r, l, seg), m, x, y, z, car); o.rotation.z = Math.PI / 2; return o; };
  along(.29, 4, mat('#1d1a18', .75), 0, 0, 0); along(.05, 4.9, chrome, 0, 0, 0);
  for (const e of [-1, 1]) {
    mesh(new RoundedBoxGeometry(.12, .72, .8, 4, .05), enamel, e * 2.08, -.02, 0, car);
    along(.27, .26, dark, e * 2.42, 0, 0, 28); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; mesh(new T.BoxGeometry(.24, .03, .03), dark, e * 2.42, Math.cos(a) * .275, Math.sin(a) * .275, car); } along(.17, .3, chrome, e * 2.42, 0, 0, 28);
  }
  along(.028, 4, chrome, 0, .33, .26); for (const x of [-.95, .95]) along(.065, .22, dark, x, .33, .26, 20);
  const lever = new T.CatmullRomCurve3([[-2.1, .1, .3], [-2.3, .32, .5], [-2.55, .42, .85], [-2.62, .4, 1.15]].map(p => new T.Vector3(...p)));
  mesh(new T.TubeGeometry(lever, 24, .045, 12), chrome, 0, 0, 0, car); mesh(new T.SphereGeometry(.1, 20, 16), dark, -2.62, .4, 1.17, car);
  /* feuille */
  const text = canvasTex(900, 1000, (c, w, h) => { grain(c, w, h, '#f4ead2'); c.fillStyle = '#120c08'; c.font = '52px "Special Elite",monospace'; ['Cher journal,', '', 'Ce soir, la lampe est', 'allumée et la machine', 'chante. J’écris une', 'lettre, puis je la', 'relirai doucement.'].forEach((l, i) => [...l].forEach((ch, k) => { c.globalAlpha = .88 + Math.random() * .12; c.fillText(ch, 95 + k * 33, 190 + i * 88 + Math.random() * 3); })); c.globalAlpha = 1; });
  const paper = sheet(1, 40, (u, v) => { const x = (u - .5) * 2.7; if (v < .3) { const a = -.5 + v / .3 * 2.3; return [x, Math.sin(a) * .305, Math.cos(a) * .305]; } const t = (v - .3) / .7, a = 1.8; return [x, Math.sin(a) * .305 + t * 2.05, Math.cos(a) * .305 - t * .42 - t * t * .35]; });
  const puv = paper.attributes.uv; for (let i = 0; i < puv.count; i++) puv.setY(i, puv.getY(i) < .3 ? 0 : (puv.getY(i) - .3) / .7);
  mesh(paper, mat('#fff', .85, 0, { map: text, side: T.DoubleSide }), 0, 0, 0, car);
  /* touches */
  const rows = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN,;:!'], keys = [], atlas = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#f1e6cb'; c.fillRect(0, 0, w, h); c.fillStyle = '#0c0806'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '74px "Special Elite",monospace'; [...rows.join('')].forEach((k, i) => c.fillText(k, (i % 10 + .5) * 102.4, (Math.floor(i / 10) + .5) * 102.4 + 5)); });
  const top = mat('#fff', .35, 0, { map: atlas, clearcoat: 1, clearcoatRoughness: .1 }), stem = new T.CylinderGeometry(.03, .03, .3, 8), cap = new T.CylinderGeometry(.135, .12, .07, 28), ring = new T.TorusGeometry(.133, .018, 10, 32);
  const board = new T.Group(); board.position.set(0, .84, 1.24); board.rotation.x = slope; g.add(board);
  rows.forEach((r, j) => [...r].forEach((_, i) => {
    const k = new T.Group(), n = j * 10 + i; k.position.set(-1.45 + i * .315 + j * .09 - .06, .2 - j * .0, -.47 + j * .35); board.add(k);
    mesh(stem, chrome, 0, -.12, 0, k); mesh(cap, dark, 0, 0, 0, k); mesh(ring, chrome, 0, .035, 0, k).rotation.x = Math.PI / 2;
    const d = new T.CircleGeometry(.122, 28), uv = d.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, (n % 10 + uv.getX(q)) / 10, 1 - (Math.floor(n / 10) + 1 - uv.getY(q)) / 5);
    mesh(d, top, 0, .042, 0, k).rotation.x = -Math.PI / 2; keys.push(k);
  }));
  mesh(new RoundedBoxGeometry(2, .08, .17, 4, .04), dark, 0, .16, .6, board);
  /* plaque et pieds */
  const plate = canvasTex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'italic 600 92px Literata,Georgia,serif'; c.fillText('Dactylo', w / 2, 94); });
  const name = mesh(new T.PlaneGeometry(1.1, .275), mat('#e7bf6d', .3, .9, { alphaMap: plate, transparent: true }), 0, .3, 2.245, g); name.castShadow = false;
  for (const x of [-1.6, 1.6]) for (const z of [-1.3, 1.7]) mesh(new T.CylinderGeometry(.16, .2, .16, 20), dark, x, .02, z, g);
  g.children.forEach(o => { o.position.y -= 1.62; });
  let next = 1, hit = null, at = 0;
  g.userData.tick = t => { if (t > next) { hit = keys[Math.floor(Math.random() * keys.length)]; at = t; next = t + .16 + Math.random() * (Math.random() < .15 ? 1.6 : .35); } keys.forEach(k => { const q = k === hit ? Math.max(0, 1 - Math.abs((t - at) / .09 - 1)) : 0; k.position.y += (.2 - q * .11 - k.position.y) * .6; }); car.position.x = Math.sin(t * .18) * -.22; };
  g.userData.size = [6, 6]; g.userData.pose = [.34, -.42]; return g;
}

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

window.App = window.App || {};
App.scene3d = (canvas, host, slots) => {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .92; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setScissorTest(true);
  const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), ptr = { x: 0, y: 0 };
  const views = [typewriter(), book()].map((o, i) => {
    const s = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60), hold = new T.Group(); s.environment = env; s.environmentIntensity = .42; hold.add(o); s.add(hold);
    const key = new T.DirectionalLight('#ffe2b0', 2.5); key.position.set(-3.5, 6.5, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; s.add(key);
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
      const [ow, oh] = v.o.userData.size, asp = b.width / b.height, dist = Math.max(oh, ow / asp) / 2 / Math.tan(13 * Math.PI / 180) + 1.6;
      v.cam.aspect = asp; v.cam.position.set(0, .25, dist); v.cam.lookAt(0, 0, 0); v.cam.updateProjectionMatrix();
      v.hover += ((v.want || 0) - v.hover) * .1; const q = still.matches ? 0 : 1, T0 = t + v.ph, [rx, ry] = v.o.userData.pose;
      v.hold.position.y = q * Math.sin(T0 * 1.05) * .13 + v.hover * .12; v.hold.rotation.set(rx + q * (Math.sin(T0 * .7) * .045 + sy * .12), ry + q * (Math.sin(T0 * .45) * .16 + sx * .3), q * Math.sin(T0 * .6) * .03); v.hold.scale.setScalar(1 + v.hover * .05);
      if (q) v.o.userData.tick(t); else if (!v.once) { v.once = true; v.o.userData.tick(3); }
      r.setViewport(x, y, b.width, b.height); r.setScissor(x, y, b.width, b.height); r.render(v.s, v.cam);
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
