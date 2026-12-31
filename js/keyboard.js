/* Clavier à l'écran. La lettre s'imprime dès l'appui ; glisser vers le bas donne le petit
   caractère du haut de la touche, rester appuyé ouvre les accents. */
window.App = window.App || {};
App.keyboard = (() => {
  const S = App.store.settings, M = App.machine;
  const I = (d, x = '') => `<svg viewBox="0 0 24 24" aria-hidden="true">${d.split('|').map(p => `<path d="${p}"/>`).join('')}${x}</svg>`;
  const ICON = {
    tab: I('M4 12h13|M12 7l5 5-5 5|M20 6v12'), caps: I('M12 4l7 8h-4v4H9v-4H5z|M9 20h6'), shift: I('M12 4l8 9h-4v6H8v-6H4z'),
    back: I('M9 5h11v14H9l-6-7z|M12 9.5l5 5|M17 9.5l-5 5'), enter: I('M19 6v7H6|M10 9l-4 4 4 4'),
    globe: I('M3.5 12h17|M12 3.5c5 5 5 12 0 17|M12 3.5c-5 5-5 12 0 17', '<circle cx="12" cy="12" r="8.5"/>'), hide: I('M3.5 5h17v10h-17z|M7 8.5h.1|M10.500 8.500h.1|M14 8.500h.1|M17 8.500h.1|M8 12h8|M9.500 18l2.500 2.500 2.500-2.500')
  };
  const ACC = { a: 'àâæä', e: 'éèêë', i: 'îï', o: 'ôœö', u: 'ùûü', c: 'ç', y: 'ÿ', n: 'ñ', '.': '…:', ',': ';', "'": '’"', é: 'èêë', à: 'âù', '-': '—–', '"': '«»' };
  const row = (keys, subs) => [...keys].map((c, i) => ({ c, s: [...subs][i] }));
  const L = {
    azerty: {
      name: 'AZERTY', a: row('azertyuiop', '1234567890'), b: row('qsdfghjklm', '@éèêç()ù"-'),
      c: row('wxcvbn', '&«»—/…'), phone: [{ c: 'é', s: 'è' }, { c: "'", s: 'à' }], wide: [{ c: 'é', s: 'è' }, { c: 'à', s: 'ç' }, { c: "'", s: '-' }]
    },
    qwerty: {
      name: 'QWERTY', a: row('qwertyuiop', '1234567890'), b: row('asdfghjkl', '@#$&*()\'"'),
      c: row('zxcvbnm', '%-+=/;:'), phone: [], wide: []
    },
    sym: { a: row('1234567890', '          '), b: row('@#€&*()\'"-', '          '), c: row('/%+=;:', '      '), phone: [{ c: '!' }, { c: '?' }], wide: [{ c: '«' }, { c: '»' }, { c: '…' }] }
  };
  let el, pop, shift = 0, sym = false, wide = false, lastShift = 0;
  const live = new Map();

  const cap = c => shift && c.length === 1 ? c.toUpperCase() : c;
  const buzz = () => { if (S.haptic && navigator.vibrate) try { navigator.vibrate(8); } catch (e) {} };

  function keyHTML(k) {
    if (k.f) return `<button type="button" tabindex="-1" class="key fn ${k.f}" data-f="${k.f}" style="flex-grow:${k.w || 1}" aria-label="${k.l}">${ICON[k.f] || `<span>${k.t || ''}</span>`}</button>`;
    const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const s = k.s && k.s !== ' ' ? k.s : '';
    return `<button type="button" tabindex="-1" class="key" data-c="${esc(k.c)}" data-s="${esc(s)}" aria-label="${esc(k.c)}"><small>${esc(s)}</small><b>${esc(k.c)}</b></button>`;
  }
  function render() {
    if (!el) return;
    wide = el.clientWidth >= 680;
    const l = sym ? L.sym : L[S.layout] || L.azerty;
    const punct = [{ c: ',', s: S.layout === 'azerty' ? '?' : '!' }, { c: '.', s: S.layout === 'azerty' ? '!' : '?' }];
    const f = (f, l, w, t) => ({ f, l, w, t }), symKey = w => f('sym', sym ? 'Lettres' : 'Chiffres et symboles', w, sym ? 'abc' : '.?123');
    const space = { f: 'space', l: 'Espace', w: wide ? 9 : 5, t: '' };
    const rows = wide ? [
      [f('tab', 'Tabulation', 1.15), ...l.a, f('back', 'Effacer', 1.15)],
      [f('caps', 'Verrouillage majuscules', 1.45), ...l.b, f('enter', 'Retour du chariot', l.b.length > 9 ? 1.45 : 2)],
      [f('shift', 'Majuscule', 1.8), ...l.c, ...l.wide, ...punct, f('shift', 'Majuscule', 1.5)],
      [f('globe', 'Changer de disposition', 1.1), symKey(1.3), space, symKey(1.3), f('hide', 'Masquer le clavier', 1.1)]
    ] : [
      l.a, l.b,
      [f('shift', 'Majuscule', 1.35), ...l.c, ...l.phone, f('back', 'Effacer', 1.35)],
      [symKey(1.35), f('globe', 'Changer de disposition', 1), punct[0], space, punct[1], f('enter', 'Retour du chariot', 1.7)]
    ];
    el.innerHTML = rows.map((r, i) => `<div class="row${!wide && i === 1 && r.length === 9 ? ' nine' : ''}">${r.map(keyHTML).join('')}</div>`).join('');
    paintShift();
  }
  function paintShift() {
    el.classList.toggle('up', !!shift);
    el.querySelectorAll('.shift').forEach(b => b.classList.toggle('on', shift === 1));
    el.querySelectorAll('.caps').forEach(b => b.classList.toggle('on', shift === 2));
    if (!wide) el.querySelectorAll('.shift').forEach(b => b.classList.toggle('lock', shift === 2));
    el.querySelectorAll('[data-c]').forEach(b => { b.lastChild.textContent = cap(b.dataset.c); });
  }
  function setShift(v) { shift = v; paintShift(); }
  const used = () => { if (shift === 1) setShift(0); };

  function fire(f) {
    if (f === 'space') M.type(' ');
    else if (f === 'enter') M.type('\n');
    else if (f === 'tab') M.type('    ');
    else if (f === 'back') M.back();
    else if (f === 'shift') { const n = performance.now(); setShift(shift ? (shift === 1 && n - lastShift < 350 ? 2 : 0) : 1); lastShift = n; App.audio.play('space', { gain: .4 }); }
    else if (f === 'caps') { setShift(shift === 2 ? 0 : 2); App.audio.play('space', { gain: .45 }); }
    else if (f === 'sym') { sym = !sym; App.audio.play('roll', { gain: .4 }); render(); }
    else if (f === 'globe') { S.layout = S.layout === 'azerty' ? 'qwerty' : 'azerty'; sym = false; App.store.saveSettings(); App.audio.play('roll', { gain: .4 }); render(); App.toast('Clavier ' + L[S.layout].name); }
    else if (f === 'hide') App.ui.keyboard(false);
  }

  function openPop(p) {
    const base = p.b.dataset.c, alts = [...(ACC[base] || '')], s = p.b.dataset.s;
    if (s && !alts.includes(s)) alts.push(s);
    if (!alts.length) return;
    p.alts = alts.map(c => p.up ? c.toUpperCase() : c); p.sel = 0;
    pop.innerHTML = ''; p.alts.forEach(c => { const i = document.createElement('i'); i.textContent = c; pop.append(i); });
    pop.hidden = false;
    const r = p.b.getBoundingClientRect(), w = pop.offsetWidth;
    p.px = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - 23));
    pop.style.transform = `translate(${p.px}px,${r.top - pop.offsetHeight - 8}px)`;
    paintPop(p); buzz();
  }
  const paintPop = p => [...pop.children].forEach((c, i) => c.classList.toggle('on', i === p.sel));

  function down(e) {
    const b = e.target.closest('.key'); if (!b) return;
    e.preventDefault(); App.audio.unlock(); buzz(); App.ui.focusInk();
    b.classList.add('down');
    const p = { b, x: e.clientX, y: e.clientY, up: !!shift };
    live.forEach(o => { clearTimeout(o.t); });              // frappe à deux pouces : pas d'accent parasite
    live.set(e.pointerId, p);
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    if (b.dataset.c) {
      M.type(cap(b.dataset.c)); used();
      p.t = setTimeout(() => openPop(p), 380);
    } else {
      const f = b.dataset.f; fire(f);
      if (f === 'back') { const rep = () => { M.back(); p.t = setTimeout(rep, 85); }; p.t = setTimeout(rep, 420); }
    }
  }
  function moveP(e) {
    const p = live.get(e.pointerId); if (!p || !p.b.dataset.c) return;
    if (p.alts) { const i = Math.max(0, Math.min(p.alts.length - 1, Math.floor((e.clientX - p.px - 5) / 46))); if (i !== p.sel) { p.sel = i; paintPop(p); } }
    else if (!p.flick && p.b.dataset.s && e.clientY - p.y > 22 && Math.abs(e.clientX - p.x) < 40) {
      p.flick = true; clearTimeout(p.t); p.b.classList.add('flick'); M.swapLast(p.b.dataset.s);
    }
  }
  function upP(e) {
    const p = live.get(e.pointerId); if (!p) return;
    live.delete(e.pointerId); clearTimeout(p.t);
    p.b.classList.remove('down', 'flick');
    if (p.alts) { if (e.type === 'pointerup') M.swapLast(p.alts[p.sel]); pop.hidden = true; }
    if (p.b.dataset.c || p.b.dataset.f === 'space') App.audio.play('up', { gain: .5 });
  }

  /* Le clavier dessiné suit le clavier physique. */
  function mirror(key, on) {
    if (!el) return;
    const f = { Backspace: 'back', Enter: 'enter', ' ': 'space', Tab: 'tab', Shift: 'shift', CapsLock: 'caps' }[key];
    const k = key.toLowerCase();
    const b = f ? el.querySelectorAll('.' + f) : [...el.querySelectorAll('[data-c]')].filter(b => b.dataset.c === k || (on && b.dataset.s && b.dataset.s === key)).slice(0, 1);
    if (on) b.forEach(x => x.classList.add('down')); else if (f) b.forEach(x => x.classList.remove('down'));
    else el.querySelectorAll('[data-c].down').forEach(x => x.classList.remove('down'));
  }

  function init(node, popup) {
    el = node; pop = popup;
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', moveP);
    el.addEventListener('pointerup', upP); el.addEventListener('pointercancel', upP);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });   // ni zoom ni sélection
    el.addEventListener('click', e => {                                                 // lecteurs d'écran
      const b = e.target.closest('.key'); if (!b || e.detail || e.pointerType) return;
      if (b.dataset.c) { M.type(cap(b.dataset.c)); used(); } else fire(b.dataset.f);
    });
    let w = 0; new ResizeObserver(() => { const n = el.clientWidth >= 680; if (el.clientWidth && (n !== wide || !w)) { w = 1; render(); } }).observe(el);
    render();
  }
  return { init, render, mirror, shiftFrom: e => { if (el && !live.size) { const s = e.getModifierState('CapsLock') ? 2 : e.shiftKey ? 1 : 0; if (s !== shift) setShift(s); } } };
})();
