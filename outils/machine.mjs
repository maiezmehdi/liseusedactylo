/* La machine à écrire en 3D. */
import { T, RoundedBoxGeometry, canvasTex, mat, mesh, sheet, grain, chrome, dark, brass } from './base.mjs';

export function typewriter() {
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

