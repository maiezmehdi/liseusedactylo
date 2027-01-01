/* Outils communs aux scènes 3D : matières, textures dessinées, surfaces. */
import * as T from 'three';
export { T, RoundedBoxGeometry, RoomEnvironment };
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
export const mat = (color, roughness = .5, metalness = 0, o = {}) => new T.MeshPhysicalMaterial({ color, roughness, metalness, ...o });
export const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
/* Surface réglée : une courbe (y, z ou x, y) tirée sur une largeur. */
export function sheet(nu, nv, f) {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const grain = (c, w, h, base) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 90; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '90,60,20' : '255,250,235'},.05)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

export const chrome = mat('#d9d4ca', .2, 1), dark = mat('#17140f', .55, .1), brass = mat('#c89a4a', .28, 1);

export const gold = mat('#e2b55c', .32, 1);
/* Bois : veines étirées dans le sens de la longueur. */
export const wood = (base, vein, w = 1024, h = 512) => { const t = canvasTex(w, h, c => {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) { const y = Math.random() * h, a = Math.random() * 9, f = (1 + Math.floor(Math.random() * 2)) * Math.PI * 2 / w, p = Math.random() * 6; c.strokeStyle = Math.random() < .68 ? vein : '#b9743c'; c.globalAlpha = .02 + Math.random() * .1; c.lineWidth = 1 + Math.random() * 5; c.beginPath(); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * f + p) * a); c.stroke(); }
  c.globalAlpha = 1; }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
export const tile = (t, x, y, turn) => { const c = t.clone(); c.repeat.set(x, y); if (turn) c.rotation = Math.PI / 2; c.needsUpdate = true; return c; };
