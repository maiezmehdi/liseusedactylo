/* La machine : mise en page du texte, dessin de la feuille, du cylindre et de la lampe. */
window.App = window.App || {};
App.machine = (() => {
  const S = App.store.settings, play = (...a) => App.audio.play(...a);
  const FONTS = {
    elite:   { css: '"Special Elite"', k: 1.02 },
    courier: { css: '"Courier Prime"', k: 1 },
    cutive:  { css: '"Cutive Mono"', k: 1 }
  };
  const INKS = { n: '#1d1a19', b: '#1f3a78', r: '#a3221d', s: '#6a4122' };
  const PAPERS = { ivoire: [240, 230, 209], blanc: [246, 245, 241], kraft: [207, 173, 128], bleu: [212, 226, 234], rose: [245, 220, 215] };
  const TOP = 7, SIDE = 7;                               // marges, en lignes et en caractères

  let cv, g, stage, doc = null, lines = [], pages = 1;
  let W = 0, H = 0, dpr = 1, cw = 9, lh = 21, fs = 15, pw = 600;
  let cur = { row: 0, col: 0, page: 0 };
  const an = { col: 0, row: 0, view: 0, hit: 0, sheet: 0, lamp: 1 };
  let raf = 0, last = 0, rowCache = new Map(), light, lightCtx, grain, undo = [], redo = [], undoTag = '', undoAt = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = [];
  const emit = () => listeners.forEach(f => f());
  const fmt = (d = doc) => App.FORMATS[d.format] || App.FORMATS.a4;

  /* ---------- mise en page ---------- */
  function layout(t, cols) {
    const out = []; let s = 0, brk = -1;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '\n') { out.push({ s, e: i, hard: true }); s = i + 1; brk = -1; continue; }
      if (i - s >= cols && (c !== ' ' || i - s > cols)) {
        const at = c !== ' ' && brk > s ? brk : i;
        out.push({ s, e: at, hard: false }); s = at; brk = -1;
      }
      if (c === ' ' || c === '-') brk = i + 1;
    }
    out.push({ s, e: t.length, hard: true });
    return out;
  }
  function locate(pos) {
    let a = 0, b = lines.length - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (lines[m].s <= pos) a = m; else b = m - 1; }
    const f = fmt();
    return { line: a, page: Math.floor(a / f.rows), row: a % f.rows, col: Math.min(pos - lines[a].s, f.cols) };
  }
  function relayout() {
    const f = fmt();
    lines = layout(doc.t, f.cols);
    pages = Math.max(1, Math.ceil(lines.length / f.rows));
    cur = locate(doc.caret);
  }

  /* ---------- édition ---------- */
  function snap(tag) {
    const now = Date.now();
    if (tag && tag === undoTag && now - undoAt < 900) { undoAt = now; return; }
    undoTag = tag; undoAt = now;
    undo.push({ t: doc.t, k: doc.k, caret: doc.caret });
    if (undo.length > 200) undo.shift();
    redo = [];
  }
  function swap(from, to) {
    if (!from.length) return;
    to.push({ t: doc.t, k: doc.k, caret: doc.caret });
    Object.assign(doc, from.pop()); undoTag = ''; play('back'); changed();
  }
  function changed(edit = true) {
    const before = cur;
    relayout();
    if (edit) { doc.ts = Date.now(); App.store.save(); }
    if (cur.page !== before.page && !loading) { an.sheet = calm.matches ? 0 : (cur.page > before.page ? 1 : -1); play('feed', { gain: .8 }); an.row = cur.row; }
    an.view = 0; wake(); emit();
    return before;
  }
  let loading = false;

  const CLEAN = s => s.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').replace(/[\u00a0\u202f\u2009]/g, ' ')
    .replace(/[\u200b-\u200d\ufe0f\u2060\ufeff]/g, '').replace(/[\ud800-\udfff]/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').normalize('NFC');
  const pan = () => (cur.col / fmt().cols - .5) * .7;

  function type(s, { quiet = false } = {}) {
    s = CLEAN(s); if (!s) return;
    snap(s.length > 1 ? '' : s === '\n' ? '' : 'type');
    const c = doc.caret, one = s.length === 1;
    doc.t = doc.t.slice(0, c) + s + doc.t.slice(c);
    doc.k = doc.k.slice(0, c) + S.ink.repeat(s.length) + doc.k.slice(c);
    doc.caret = c + s.length;
    const b = changed();
    if (quiet) return;
    const turned = cur.page !== b.page;
    if (one && s === '\n') { if (!turned) play('ret', { gain: .9, pan: -.2 }); }
    else if (one && s === ' ') { play('space', { gain: .8, pan: pan() }); an.hit = .35; }
    else { play('key', { pan: pan() }); an.hit = 1; }
    if (one && s !== '\n') {
      const left = fmt().cols - cur.col;
      if (cur.line === b.line && left === 7 && App.audio.opt.bell) play('bell', { gain: .5, pan: .4, delay: .03 });
      if (cur.line > b.line && !turned) play('ret', { gain: .55, delay: .05 });
    }
  }
  /* Remplace le caractère qu'on vient de frapper (accents, glissé vers le bas). */
  function swapLast(ch) {
    const c = doc.caret; if (!c) return;
    doc.t = doc.t.slice(0, c - 1) + ch + doc.t.slice(c); an.hit = .6; changed();
  }
  function back(word = false) {
    if (!doc.caret) { play('space', { gain: .35 }); return; }
    snap(word ? '' : 'back');
    if (S.correction === 'rature' && doc.t[doc.caret - 1] !== '\n') {
      let i = doc.caret - 1;
      while (i >= 0 && doc.t[i] !== '\n' && (doc.k[i] < 'a' || doc.t[i] === ' ')) i--;
      if (i >= 0 && doc.t[i] !== '\n') {
        let j = i;
        if (word) while (j > 0 && /[^\s]/.test(doc.t[j - 1])) j--;
        doc.k = doc.k.slice(0, j) + doc.k.slice(j, i + 1).toUpperCase() + doc.k.slice(i + 1);
        an.hit = 1; play('key', { pan: pan(), gain: .9 });
        changed(); return;
      }
    }
    let n = 1;
    if (word) { const m = doc.t.slice(0, doc.caret).match(/(\S+\s*|\s+)$/); n = m ? m[0].length : 1; }
    const c = doc.caret;
    doc.t = doc.t.slice(0, c - n) + doc.t.slice(c);
    doc.k = doc.k.slice(0, c - n) + doc.k.slice(c);
    doc.caret = c - n;
    play('back', { gain: .8, pan: pan() }); changed();
  }
  function del() {
    const c = doc.caret; if (c >= doc.t.length) return;
    snap('del');
    doc.t = doc.t.slice(0, c) + doc.t.slice(c + 1); doc.k = doc.k.slice(0, c) + doc.k.slice(c + 1);
    play('back', { gain: .8 }); changed();
  }
  function goto(pos, sound = 'roll') {
    pos = Math.max(0, Math.min(doc.t.length, pos));
    if (pos === doc.caret && !an.view) return;
    doc.caret = pos; undoTag = '';
    if (sound) play(sound, { gain: .5 });
    changed(false); App.store.save();
  }
  function move(dir) {
    const l = lines[cur.line], f = fmt();
    const at = (n, col) => { n = Math.max(0, Math.min(lines.length - 1, n)); const x = lines[n]; return Math.min(x.s + col, x.hard ? x.e : x.e - 1); };
    if (dir === 'left') goto(doc.caret - 1);
    else if (dir === 'right') goto(doc.caret + 1);
    else if (dir === 'up') goto(cur.line ? at(cur.line - 1, cur.col) : 0);
    else if (dir === 'down') goto(cur.line < lines.length - 1 ? at(cur.line + 1, cur.col) : doc.t.length);
    else if (dir === 'home') goto(l.s);
    else if (dir === 'end') goto(l.hard ? l.e : l.e - 1);
    else if (dir === 'start') goto(0);
    else if (dir === 'finish') goto(doc.t.length);
    else if (dir === 'pgup') goto(at((cur.page - 1) * f.rows, 0));
    else if (dir === 'pgdn') goto(cur.page < pages - 1 ? at((cur.page + 1) * f.rows, 0) : doc.t.length);
  }

  function load(d) {
    loading = true;
    doc = d; undo = []; redo = []; undoTag = ''; rowCache.clear();
    S.current = d.id; App.store.saveSettings();
    changed(false); measure();
    an.row = cur.row; an.col = 0; an.sheet = calm.matches ? 0 : 1;
    loading = false; wake();
  }

  /* ---------- dimensions ---------- */
  function measure() {
    if (!cv || !doc) return;
    const r = stage.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(120, r.height);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const f = fmt(), all = f.cols + SIDE * 2;
    cw = Math.max(8.2, Math.min(11.2, Math.min(W * .86, 830) / all)) * S.zoom;
    fs = cw / .6; lh = Math.round(fs * 1.36); pw = all * cw;
    rowCache.clear();
    light.width = Math.ceil(W / 4); light.height = Math.ceil(H / 4);
    wake();
  }
  const typeY = () => H - (H < 260 ? 66 : 92);
  function headX(col) {
    const c = (SIDE + col) * cw;
    if (pw <= W - 20) return (W - pw) / 2 + c;
    const edge = Math.min(74, W * .17);
    return edge + (W - edge * 2) * (col / fmt().cols);
  }
  /* La feuille monte à plat puis s'enroule vers l'arrière. */
  function curl(d) {
    const h = typeY() - (H < 260 ? 46 : 64), flat = h * .62, r = Math.max(20, h - flat);
    if (d <= flat) return { y: d, k: 1 };
    const a = (d - flat) / r;
    return a >= Math.PI / 2 ? { y: flat + r, k: 0 } : { y: flat + r * Math.sin(a), k: Math.cos(a) };
  }

  /* ---------- dessin ---------- */
  const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function glyphs(c, line, n, cw, fs, base) {
    const F = FONTS[S.font] || FONTS.elite, l = lines[n], cols = fmt().cols;
    c.font = `${fs * F.k}px ${F.css}, "Courier New", monospace`;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (let i = l.s; i < l.e; i++) {
      const col = i - l.s; if (col > cols) break;
      const ch = doc.t[i], k = doc.k[i], struck = k < 'a';
      if (ch === ' ' && !struck) continue;
      const q = (n + 1) * 131 + col, r1 = hash(q), r2 = hash(q * 7 + 3), r3 = hash(q * 13 + ch.charCodeAt(0));
      const x = (col + .5) * cw + (r1 - .5) * cw * .07, y = base + (r2 - .5) * fs * .075;
      c.fillStyle = INKS[k.toLowerCase()] || INKS.n;
      c.save(); c.translate(x, y); c.rotate((r3 - .5) * .035);
      c.globalAlpha = .74 + r3 * .26;
      if (ch !== ' ') c.fillText(ch, 0, 0);
      if (r1 > .72 && ch !== ' ') { c.globalAlpha = .3; c.fillText(ch, cw * .035, 0); }   // frappe appuyée
      if (struck) { c.globalAlpha = .92; c.fillText('x', cw * .04, 0); c.globalAlpha = .5; c.fillText('x', -cw * .03, fs * .02); }
      c.restore();
    }
  }
  function rowImage(n) {
    const l = lines[n]; if (!l || l.e <= l.s) return null;
    const key = n + '|' + doc.t.slice(l.s, l.e) + '|' + doc.k.slice(l.s, l.e);
    let im = rowCache.get(key);
    if (!im) {
      if (rowCache.size > 140) rowCache.clear();
      im = document.createElement('canvas');
      im.width = Math.ceil((fmt().cols + 2) * cw * dpr); im.height = Math.ceil(lh * 1.5 * dpr);
      const c = im.getContext('2d'); c.scale(dpr, dpr); c.translate(cw * .5, 0);
      glyphs(c, l, n, cw, fs, lh);
      rowCache.set(key, im);
    }
    return im;
  }
  const rgb = (a, m = 1) => `rgb(${a.map(v => Math.round(Math.min(255, v * m))).join()})`;

  function draw() {
    const c = g, ty = typeY(), f = fmt(), row = an.row + an.view, hx = headX(an.col);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const left = hx - (SIDE + an.col) * cw, barY = ty + 45;
    const slide = an.sheet, drop = slide > 0 ? Math.pow(slide, 1.4) : 0;
    const ext = Math.max(8, (row + TOP) * lh), top = curl(ext);
    const yTop = ty - top.y + (drop ? drop * (top.y + 40) : 0) - (slide < 0 ? -slide * H * .2 : 0);

    /* halo sur le fond */
    if (an.lamp > .01) {
      const h = c.createRadialGradient(hx, ty, 10, hx, ty, H * .95);
      h.addColorStop(0, `rgba(255,205,130,${.13 * an.lamp * S.glow})`); h.addColorStop(1, 'rgba(255,205,130,0)');
      c.fillStyle = h; c.fillRect(0, 0, W, H);
      const e = c.createLinearGradient(0, H - 70, 0, H);                       // pas de bord net sous la scène
      e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, '#000');
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = e; c.fillRect(0, H - 70, W, 70); c.globalCompositeOperation = 'source-over';
    }

    /* feuille */
    const x0 = left, x1 = left + pw, inset = pw * .014, rx = pw * .125, ry = Math.min(pw * .15, Math.max(10, (barY - yTop) * .4));
    const path = () => {
      c.beginPath(); c.moveTo(x0 - inset, barY);
      c.bezierCurveTo(x0 - inset * .5, (barY + yTop) / 2, x0, yTop + ry * 1.5, x0 + inset * .3, yTop + ry);
      c.bezierCurveTo(x0 + rx * .12, yTop + ry * .28, x0 + rx * .42, yTop + 3, x0 + rx * 1.15, yTop + 1);
      c.quadraticCurveTo((x0 + x1) / 2, yTop - 6, x1 - rx * 1.15, yTop + 1);
      c.bezierCurveTo(x1 - rx * .42, yTop + 3, x1 - rx * .12, yTop + ry * .28, x1 - inset * .3, yTop + ry);
      c.bezierCurveTo(x1, yTop + ry * 1.5, x1 + inset * .5, (barY + yTop) / 2, x1 + inset, barY);
      c.closePath();
    };
    c.save();
    path();
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 34 * dpr; c.shadowOffsetY = 6 * dpr;
    c.fillStyle = rgb(PAPERS[S.paper] || PAPERS.ivoire); c.fill();
    c.shadowColor = 'transparent';
    c.clip();
    c.globalAlpha = .5; c.fillStyle = grain; c.fillRect(x0 - 20, yTop - 10, pw + 40, barY - yTop + 20); c.globalAlpha = 1;

    /* lignes */
    const first = cur.page * f.rows, lastRow = Math.min(f.rows, lines.length - first);
    const lift = yTop - (ty - top.y);
    for (let r = Math.min(lastRow - 1, Math.ceil(row + 1.6)); r >= 0; r--) {
      const d = (row - r) * lh, p = curl(d);
      if (p.k < .06) break;
      const im = rowImage(first + r); if (!im) continue;
      c.globalAlpha = Math.min(1, p.k * 1.5);
      c.drawImage(im, left + (SIDE - .5) * cw, ty - p.y - lh * p.k + lift, im.width / dpr, im.height / dpr * p.k);
    }
    c.globalAlpha = 1;

    /* ombre de la courbure */
    let sh = c.createLinearGradient(0, yTop, 0, yTop + Math.max(60, (barY - yTop) * .55));
    sh.addColorStop(0, 'rgba(30,20,12,.42)'); sh.addColorStop(1, 'rgba(30,20,12,0)');
    c.fillStyle = sh; c.fillRect(x0 - 20, yTop - 10, pw + 40, H);
    sh = c.createLinearGradient(x0, 0, x1, 0);
    sh.addColorStop(0, 'rgba(30,20,12,.3)'); sh.addColorStop(.12, 'rgba(30,20,12,0)'); sh.addColorStop(.88, 'rgba(30,20,12,0)'); sh.addColorStop(1, 'rgba(30,20,12,.3)');
    c.fillStyle = sh; c.fillRect(x0 - 20, yTop - 10, pw + 40, H);

    /* lumière : la carte d'éclairage multiplie la feuille */
    drawLight(hx, ty);
    c.globalCompositeOperation = 'multiply'; c.imageSmoothingQuality = 'high';
    c.drawImage(light, 0, 0, light.width * 4, light.height * 4);
    c.restore();

    drawPlaten(c, hx, ty, barY);
  }

  function drawLight(hx, ty) {
    const l = lightCtx, L = an.lamp, mix = (a, b) => a + (b - a) * L;
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1;
    l.fillStyle = `rgb(${mix(214, 96)},${mix(206, 84)},${mix(193, 71)})`; l.fillRect(0, 0, light.width, light.height);
    if (L < .01) return;
    const R = Math.max(260, Math.min(H * 1.05, 720)) * (.8 + .2 * S.glow), im = cone(Math.round(R / 4));
    l.globalCompositeOperation = 'lighter'; l.globalAlpha = Math.min(1, L * S.glow * .8);
    l.drawImage(im, hx / 4 - im.width / 2, (ty + 30) / 4 - im.width / 2);
    l.globalAlpha = 1;
  }
  /* Le faisceau, calculé une fois au pixel près : un bord doux sans paliers de couleur. */
  let coneIm = null, coneR = 0;
  function cone(R) {
    if (coneIm && coneR === R) return coneIm;
    coneR = R; coneIm = document.createElement('canvas'); coneIm.width = coneIm.height = R * 2;
    const c = coneIm.getContext('2d'), d = c.createImageData(R * 2, R * 2), smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    for (let y = 0, i = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++, i += 4) {
      const dx = x + .5 - R, dy = y + .5 - R, q = Math.hypot(dx, dy) / R, ang = Math.abs(Math.atan2(dx, -dy) + .06);
      const v = q >= 1 ? 0 : (1 - smooth(.97, 1.36, ang)) * Math.pow(1 - q * q, 1.5) * 1.02, n = Math.random();   // le hasard casse les paliers
      d.data[i] = 190 * v + n; d.data[i + 1] = 164 * v + n; d.data[i + 2] = 117 * v + n; d.data[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return coneIm;
  }

  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); } };
  function drawPlaten(c, hx, ty, y) {
    const w = Math.min(W - 20, pw + 74), x = Math.max(10, (W - w) / 2);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 16 * dpr; c.shadowOffsetY = 7 * dpr;
    let gr = c.createLinearGradient(0, y - 9, 0, y + 9);
    gr.addColorStop(0, '#3a3532'); gr.addColorStop(.28, '#1d1a18'); gr.addColorStop(1, '#0a0908');
    c.fillStyle = gr; rr(c, x + 8, y - 8, w - 16, 16, 6); c.fill();
    c.shadowColor = 'transparent';
    gr = c.createLinearGradient(0, y - 14, 0, y + 14);
    gr.addColorStop(0, '#4a4440'); gr.addColorStop(.4, '#26211f'); gr.addColorStop(1, '#0c0a0a');
    c.fillStyle = gr;
    for (const k of [x, x + w - 20]) { rr(c, k, y - 13, 20, 26, 5); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.35)';
    for (const k of [x, x + w - 20]) for (let i = 0; i < 5; i++) c.fillRect(k + 3 + i * 3.4, y - 11, 1, 22);

    /* tête : guide, tige, capsule et voyants */
    const lit = an.lamp, up = an.hit * (lh * .3), bh = 44, bw = 104;
    if (lit > .02) {
      c.globalAlpha = lit; c.shadowColor = '#ffcf82'; c.shadowBlur = 18 * dpr; c.fillStyle = '#ffdc9e';
      rr(c, hx - 13, y - 24, 26, 4, 2); c.fill(); c.globalAlpha = 1; c.shadowColor = 'transparent';
    }
    c.strokeStyle = '#171311'; c.lineWidth = 3; c.lineCap = 'round';
    const tip = ty + 9 - up;
    c.beginPath(); c.moveTo(hx, y - 18); c.lineTo(hx, tip + 2); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(hx - 8, tip); c.lineTo(hx + 8, tip); c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,196,110,.55)'; c.beginPath(); c.moveTo(hx - 8, tip - 1.6); c.lineTo(hx + 8, tip - 1.6); c.stroke();
    c.strokeStyle = '#c9953f'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 10, y - 20); c.lineTo(hx + 10, y - 20); c.stroke();
    c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 20 * dpr; c.shadowOffsetY = 8 * dpr;
    gr = c.createLinearGradient(0, y - bh / 2, 0, y + bh / 2);
    gr.addColorStop(0, '#4b433e'); gr.addColorStop(.12, '#37312d'); gr.addColorStop(1, '#1d1917');
    c.fillStyle = gr; rr(c, hx - bw / 2, y - bh / 2 + 2, bw, bh, 17); c.fill();
    c.shadowColor = 'transparent'; c.shadowOffsetY = 0; c.strokeStyle = 'rgba(255,240,220,.09)'; c.lineWidth = 1; c.stroke();
    const p = an.col / fmt().cols, near = fmt().cols - cur.col <= 7;
    [0, .34, .67].forEach((t, i) => {
      const on = p >= t || i === 0, col = near ? '#ff5a3c' : '#ff9c3a';
      c.fillStyle = on ? col : '#4a2d17';
      if (on) { c.shadowColor = col; c.shadowBlur = 9 * dpr; }
      c.beginPath(); c.arc(hx - 32 + i * 13, y + 3, 3.6, 0, 7); c.fill(); c.shadowColor = 'transparent';
    });
    c.restore();
  }

  /* ---------- animation ---------- */
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now;
    const ease = (k, to, sp, eps) => { const v = an[k]; an[k] = calm.matches || Math.abs(to - v) < eps ? to : v + (to - v) * (1 - Math.exp(-dt * sp)); return an[k] !== to; };
    let busy = false;
    busy = ease('col', cur.col, Math.abs(cur.col - an.col) > 4 ? 15 : 42, .004) || busy;
    busy = ease('row', cur.row, 20, .003) || busy;
    busy = ease('hit', 0, 24, .01) || busy;
    busy = ease('sheet', 0, 7, .004) || busy;
    busy = ease('lamp', S.lamp ? 1 : 0, 12, .01) || busy;
    if (!drag && Math.abs(vel) > .02) { scrollBy(vel * dt); vel *= Math.exp(-dt * 5); busy = true; } else if (!drag) vel = 0;
    if (doc && W) draw();
    if (busy) raf = requestAnimationFrame(tick);
  }

  /* ---------- gestes sur la feuille : glisser fait tourner le cylindre, toucher place la tête ---------- */
  let drag = null, vel = 0, lastTick = 0;
  function scrollBy(rows) {
    const onPage = Math.min(fmt().rows, lines.length - cur.page * fmt().rows);
    const v = Math.max(-cur.row, Math.min(onPage - 1 - cur.row, an.view + rows));
    if (v === an.view) { vel = 0; return; }
    an.view = v;
    const t = Math.round(v); if (t !== lastTick) { lastTick = t; play('roll', { gain: .45 }); }
    wake();
  }
  function pick(px, py) {
    const row = an.row + an.view, ty = typeY();
    let best = 0, bd = 1e9;
    const f = fmt(), n = Math.min(f.rows, lines.length - cur.page * f.rows);
    for (let r = 0; r < n; r++) { const p = curl((row - r) * lh), e = Math.abs(ty - p.y - lh * .3 * p.k - py); if (p.k > .06 && e < bd) { bd = e; best = r; } }
    const l = lines[cur.page * f.rows + best], left = headX(an.col) - (SIDE + an.col) * cw;
    const col = Math.max(0, Math.round((px - left) / cw - SIDE));
    goto(Math.min(l.s + col, l.hard ? l.e : l.e - 1));
  }

  function init(canvas) {
    cv = canvas; stage = cv.parentElement; g = cv.getContext('2d');
    light = document.createElement('canvas'); lightCtx = light.getContext('2d');
    const t = document.createElement('canvas'); t.width = t.height = 160;
    const c = t.getContext('2d'), im = c.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random(); im.data[i] = 70; im.data[i + 1] = 50; im.data[i + 2] = 30; im.data[i + 3] = v * v * 26; }
    c.putImageData(im, 0, 0);
    c.strokeStyle = 'rgba(90,65,40,.10)';
    for (let i = 0; i < 26; i++) { const x = Math.random() * 160, y = Math.random() * 160; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.random() * 9 - 4, y + Math.random() * 9 - 4); c.stroke(); }
    grain = g.createPattern(t, 'repeat');

    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ly: e.clientY, lt: e.timeStamp, moved: false }; vel = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientY - drag.y) < 7) return;
      drag.moved = true;
      const dr = -(e.clientY - drag.ly) / lh, dt = Math.max(1, e.timeStamp - drag.lt) / 1000;
      vel = vel * .5 + dr / dt * .5; drag.ly = e.clientY; drag.lt = e.timeStamp;
      scrollBy(dr);
    });
    const end = e => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved && e.type === 'pointerup') { const r = cv.getBoundingClientRect(); vel = 0; pick(e.clientX - r.left, e.clientY - r.top); }
      else if (e.timeStamp - d.lt > 90) vel = 0;
      wake();
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => { e.preventDefault(); scrollBy(e.deltaY * (e.deltaMode ? 1 : 1 / 34) * .6); }, { passive: false });
    new ResizeObserver(measure).observe(stage);
    document.fonts.addEventListener?.('loadingdone', () => { rowCache.clear(); wake(); });
  }

  /* ---------- exports ---------- */
  function pageCanvas(p) {
    const f = fmt(), cw = 14, fs = cw / .6, lh = Math.round(fs * 1.36), w = (f.cols + SIDE * 2) * cw, h = Math.round(w * f.ratio), mt = (h - f.rows * lh) / 2;
    const o = document.createElement('canvas'), s = 1.5; o.width = w * s; o.height = h * s;
    const c = o.getContext('2d'); c.scale(s, s);
    c.fillStyle = rgb(PAPERS[S.paper] || PAPERS.ivoire); c.fillRect(0, 0, w, h);
    c.fillStyle = grain; c.globalAlpha = .5; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    for (let r = 0; r < f.rows && p * f.rows + r < lines.length; r++) {
      c.save(); c.translate(SIDE * cw, mt + r * lh - lh * .3);
      glyphs(c, null, p * f.rows + r, cw, fs, lh); c.restore();
    }
    return o;
  }

  return {
    init, load, type, swapLast, back, del, move, measure, pageCanvas, INKS, PAPERS, FONTS,
    undo: () => swap(undo, redo), redo: () => swap(redo, undo),
    refresh() { rowCache.clear(); wake(); }, wake,
    reformat(id) { doc.format = id; S.defFormat = id; App.store.saveSettings(); changed(); measure(); an.sheet = calm.matches ? 0 : 1; play('feed', { gain: .8 }); },
    onchange: f => listeners.push(f),
    get doc() { return doc; }, get cur() { return cur; }, get pages() { return pages; }, get lines() { return lines; }, get cell() { return { cw, lh, fs, W, H, pw }; }
  };
})();
