/* Assemblage : barre d'outils, panneaux, clavier physique, exports. */
{
  const $ = s => document.querySelector(s), S = App.store.settings, M = App.machine, A = App.audio, ink = $('#ink'), dlg = $('#panel');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  let downloads = null;
  const framed = window.top !== window, home = $('#home');

  /* ---------- messages ---------- */
  let tt = 0;
  App.toast = (msg, ms = 2600, action, fn) => {
    const t = $('#toast'); t.textContent = msg;
    if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
    const host = dlg.open ? dlg : document.body; if (t.parentElement !== host) host.append(t);
    t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, ms);
  };

  /* ---------- interface ---------- */
  App.ui = {
    focusInk() { if (!dlg.open && !App.reader.open && home.hidden && document.activeElement !== ink) ink.focus({ preventScroll: true }); },
    keyboard(on) {
      S.keyboard = on; if (on) S.native = false;
      App.store.saveSettings(); paint(); App.audio.play('roll', { gain: .4 });
    }
  };
  function paint() {
    document.body.classList.toggle('nokeys', !S.keyboard);
    $('#keysToggle').hidden = S.keyboard;
    ink.inputMode = S.native ? 'text' : 'none';
    const set = (id, on) => $(id).setAttribute('aria-pressed', String(on));
    set('#tLamp', S.lamp); set('#tBell', S.bell); set('#tFocus', document.body.classList.contains('focus'));
    $('#tRibbon').style.setProperty('--ink', { n: '#e9dfc9', b: '#7fa0ea', r: '#ee7a6c', s: '#d09a62' }[S.ink]);
    A.set({ on: S.sound, volume: S.volume, profile: S.profile, bell: S.bell, ambience: S.ambience, ambVolume: S.ambVolume });
    status();
  }
  function status() {
    const f = App.FORMATS[M.doc.format] || App.FORMATS.a4, w = (App.store.clean(M.doc).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
    $('#chip').textContent = `${f.name} ${M.cur.page + 1}/${M.pages}`;
    $('#chip').setAttribute('aria-label', `Feuille ${f.name}, page ${M.cur.page + 1} sur ${M.pages}`);
    $('#words').textContent = w + (w > 1 ? ' mots' : ' mot');
    $('#pPrev').hidden = $('#pNext').hidden = M.pages < 2;
    $('#pPrev').disabled = M.cur.page === 0; $('#pNext').disabled = M.cur.page >= M.pages - 1;
  }

  /* ---------- panneaux ---------- */
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  function panel(title, build) {
    $('#panelTitle').textContent = title; const b = $('#panelBody'); b.innerHTML = ''; build(b);
    if (!dlg.open) { dlg.showModal(); A.play('roll', { gain: .5 }); }
    b.scrollTop = 0;
  }
  function choice(b, label, key, opts, after) {
    const f = el(`<fieldset><legend></legend><div class="opts"></div></fieldset>`); f.firstChild.textContent = label;
    opts.forEach(([v, t, extra]) => {
      const l = el(`<label class="opt"><input type="radio" name="f-${key}"><span></span></label>`), i = l.firstChild;
      l.lastChild.textContent = t; if (extra) { const s = el('<i class="sw"></i>'); s.style.background = extra; l.lastChild.prepend(s); }
      i.checked = S[key] === v; i.onchange = () => { S[key] = v; App.store.saveSettings(); paint(); M.refresh(); after && after(v); };
      f.lastChild.append(l);
    });
    b.append(f);
  }
  function range(b, label, key, min, max, stepv, after, show = v => Math.round(v * 100) + ' %') {
    const id = 'r-' + key, d = el(`<div class="line"><label for="${id}"></label><input type="range" id="${id}" min="${min}" max="${max}" step="${stepv}"><output></output></div>`);
    d.children[0].textContent = label; const i = d.children[1], o = d.children[2]; i.value = S[key]; o.textContent = show(S[key]);
    i.oninput = () => { S[key] = +i.value; o.textContent = show(S[key]); App.store.saveSettings(); paint(); M.wake(); after && after(); };
    b.append(d);
  }
  function check(b, label, key, after) {
    const l = el(`<label class="line sw-line"><span></span><input type="checkbox" role="switch"></label>`); l.firstChild.textContent = label;
    const i = l.lastChild; i.checked = !!S[key]; i.onchange = () => { S[key] = i.checked; App.store.saveSettings(); paint(); M.wake(); after && after(i.checked); }; b.append(l);
  }
  const btn = (t, fn, cls = '') => { const x = el(`<button type="button" class="btn ${cls}"></button>`); x.textContent = t; x.onclick = fn; return x; };
  const group = (b, ...x) => { const d = el('<div class="btns"></div>'); d.append(...x); b.append(d); };

  const slug = s => (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'feuille').slice(0, 40);
  async function saveFile(name, blob) {
    if (downloads) { try { await downloads.save({ filename: name, data: blob }); } catch (e) { App.toast('Téléchargement annulé'); } return; }
    if (framed && window.claude) { App.toast('Le téléchargement n’est pas disponible ici : utilisez « Copier le texte ».', 5000); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); App.toast('Texte copié'); }
    catch (e) { App.toast('La copie a été refusée par le navigateur.'); }
  }
  async function print() {
    const p = $('#print'); p.innerHTML = '';
    for (let i = 0; i < M.pages; i++) { const im = new Image(); im.src = M.pageCanvas(i).toDataURL('image/jpeg', .9); im.alt = ''; await im.decode().catch(() => {}); p.append(im); }
    dlg.close(); window.print();
  }

  /* ---------- accueil ---------- */
  let view = null, asked = false;
  function scene(on) {                                                       // la 3D n'est chargée qu'à la première visite de l'accueil
    if (view) return on ? view.start() : view.stop();
    if (!on || asked) return; asked = true;
    App.ui.load3d().then(() => { view = App.scene3d($('#scene'), home, [...home.querySelectorAll('.slot')]); if (!home.hidden) view.start(); }).catch(() => { asked = false; /* sans WebGL, les icônes restent */ });
  }
  let lib = null;
  App.ui.load3d = () => lib || (lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/scene3d.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('3D')); }; document.head.append(s); })
    .then(() => Promise.all(['40px "Special Elite"', '600 40px Literata', '500 40px Literata'].map(f => document.fonts.load(f))).catch(() => {})));
  App.ui.home = on => {
    if (home.hidden === !on) return;
    home.hidden = !on; document.body.classList.toggle('athome', on);
    scene(on);
    if (!on) { M.measure(); App.ui.focusInk(); return; }
    A.play('roll', { gain: .4 }); home.focus();
    $('#hDoc').textContent = M.doc.t ? 'Reprendre « ' + App.store.title(M.doc) + ' »' : 'Une feuille blanche vous attend';
    $('#hBook').textContent = 'Choisir un livre'; $('#hRead').onclick = () => { App.ui.home(false); App.reader.enter(); };
    App.reader.last().then(b => { if (!b || home.hidden) return; $('#hBook').textContent = `Reprendre « ${b.title} »${b.pc ? ', ' + b.pc + ' %' : ''}`; $('#hRead').onclick = () => { App.ui.home(false); b.open(); }; }).catch(() => {});
  };

  /* ---------- voix naturelle : installation ---------- */
  App.ui.voiceSetup = then => panel('Une voix plus naturelle', b => {
    b.append(el('<p>Cette voix est calculée sur votre appareil, sans rien envoyer sur internet. Il faut la télécharger une seule fois, environ 150 Mo : le Wi-Fi est conseillé. Ensuite, elle marche sans connexion.</p>'));
    const bar = el('<div class="gauge" hidden><progress max="1" value="0" aria-label="Téléchargement de la voix"></progress><p class="tip"></p></div>'), note = bar.lastChild;
    const yes = btn('Télécharger la voix', () => {
      App.voix.unlock(); yes.disabled = true; bar.hidden = false; note.textContent = 'Connexion…';
      App.voix.load(p => { bar.firstChild.value = p; note.textContent = p < 1 ? `Téléchargement, ${Math.floor(p * 100)} %. Vous pouvez fermer cette fenêtre, il continue.` : 'Préparation de la voix…'; })
        .then(() => { if (dlg.open && bar.isConnected) { dlg.close(); then(); } else App.toast('La voix naturelle est prête : touchez le haut-parleur.', 5000); })
        .catch(() => { yes.disabled = false; bar.hidden = true; App.toast('Le téléchargement de la voix a échoué. Vérifiez la connexion et réessayez : il reprendra là où il en était.', 7000); });
    }, 'main');
    const no = btn('Voix de l’appareil', () => { S.rVoix = 's:'; App.store.saveSettings(); App.reader.fillVoices(); dlg.close(); then(); });
    b.append(bar); group(b, ...(window.speechSynthesis ? [yes, no] : [yes]));
    b.append(el('<p class="tip">Dix voix au choix, cinq de femme et cinq d’homme, dans le menu « Aa » de la liseuse.</p>'));
  });

  function newDoc() { App.ui.home(false); App.store.saveNow(); const d = App.store.newDoc(); App.store.save(); M.load(d); dlg.close(); A.play('feed'); }
  const box = () => panel('Boîte', b => {
    const cur = M.doc, S0 = App.store;
    b.append(el('<label class="field"><span>Titre de la feuille</span><input type="text" id="docTitle" maxlength="80" autocomplete="off"></label>'));
    const ti = b.querySelector('#docTitle'); ti.value = cur.title; ti.placeholder = S0.title(cur);
    ti.oninput = () => { cur.title = ti.value.trim(); S0.save(); const n = b.querySelector('[aria-current] strong'); if (n) n.textContent = S0.title(cur); };
    group(b, btn('Nouvelle feuille', newDoc, 'main'), btn('Lire dans la liseuse', () => { dlg.close(); App.ui.home(false); App.reader.enter(M.doc); }));
    const ul = el('<ul class="docs"></ul>');
    S0.docs.forEach((d, i) => {
      const li = el('<li><button type="button" class="doc"><strong></strong><span></span></button><button type="button" class="mini">Supprimer</button></li>');
      li.querySelector('strong').textContent = S0.title(d);
      li.querySelector('span').textContent = new Date(d.ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + (App.FORMATS[d.format] || App.FORMATS.a4).name;
      if (d === cur) li.firstChild.setAttribute('aria-current', 'true');
      li.firstChild.onclick = () => { M.load(d); dlg.close(); App.ui.home(false); A.play('feed'); };
      li.lastChild.setAttribute('aria-label', 'Supprimer ' + S0.title(d));
      li.lastChild.onclick = () => {
        S0.remove(d.id); if (d === cur) M.load(S0.docs[0] || S0.newDoc()); box();
        App.toast('Feuille supprimée', 6000, 'Annuler', () => { S0.restore(d, i); M.load(d); if (dlg.open) box(); });
      };
      ul.append(li);
    });
    b.append(ul);
    b.append(el('<h3>Exporter cette feuille</h3>'));
    const n = () => slug(S0.title(M.doc)), x = [btn('Copier le texte', () => copy(S0.clean(M.doc)))];
    if (downloads || !(framed && window.claude)) x.push(
      btn('Fichier texte', () => saveFile(n() + '.txt', new Blob([S0.clean(M.doc)], { type: 'text/plain;charset=utf-8' }))),
      btn('Image de la page', () => M.pageCanvas(M.cur.page).toBlob(q => saveFile(`${n()}-page-${M.cur.page + 1}.png`, q), 'image/png')));
    if (!framed) x.push(btn('Imprimer ou PDF', print));
    group(b, ...x);
  });
  /* ---------- installation ---------- */
  let ask = null;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const canInstall = () => !framed && !installed() && /^https?:$/.test(location.protocol);
  async function install() {
    if (ask) { const p = ask; ask = null; dlg.close(); p.prompt(); return; }
    const steps = ios
      ? ['Ouvrez cette page dans Safari.', 'Touchez le bouton Partager, le carré avec une flèche vers le haut.', 'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».']
      : /Android/.test(ua) ? ['Ouvrez le menu du navigateur, les trois points.', 'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».']
      : ['Dans Chrome ou Edge, cliquez sur l’icône d’installation à droite de la barre d’adresse.', 'Dans Safari sur Mac, menu Fichier, puis « Ajouter au Dock ».'];
    panel('Installer l’application', b => {
      const o = el('<ol class="steps"></ol>'); steps.forEach(t => { const l = document.createElement('li'); l.textContent = t; o.append(l); }); b.append(o);
      if (ios) b.append(el('<p class="tip">L’application installée a sa propre Boîte, séparée de celle du navigateur. Copiez d’abord les textes que vous voulez y retrouver.</p>'));
    });
  }
  const offer = () => { if (S.offered || !canInstall()) return; S.offered = true; App.store.saveSettings(); App.toast('Installer Dactylo sur cet appareil ?', 12000, 'Installer', install); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; setTimeout(offer, 4000); });
  addEventListener('appinstalled', () => { ask = null; App.toast('Application installée'); });
  if (ios) setTimeout(offer, 6000);

  const ribbon = () => panel('Ruban et caractères', b => {
    choice(b, 'Encre', 'ink', [['n', 'Noir', M.INKS.n], ['b', 'Bleu', M.INKS.b], ['r', 'Rouge', M.INKS.r], ['s', 'Sépia', M.INKS.s]]);
    choice(b, 'Caractères', 'font', [['elite', 'Usés'], ['courier', 'Nets'], ['cutive', 'Fins']]);
    choice(b, 'Touche effacer', 'correction', [['efface', 'Efface la lettre'], ['rature', 'Rature avec un x']]);
  });
  const sheet = () => panel('Feuille', b => {
    S.defFormat = M.doc.format;
    choice(b, 'Format', 'defFormat', Object.entries(App.FORMATS).map(([k, f]) => [k, f.name]), v => M.reformat(v));
    choice(b, 'Papier', 'paper', [['ivoire', 'Ivoire'], ['blanc', 'Blanc'], ['kraft', 'Kraft'], ['bleu', 'Bleu'], ['rose', 'Rose']].map(([k, n]) => [k, n, `rgb(${M.PAPERS[k]})`]));
    range(b, 'Zoom', 'zoom', .7, 1.8, .05, () => M.measure());
  });
  const prefs = () => panel('Réglages', b => {
    if (canInstall()) { b.append(el('<h3>Application</h3>')); b.append(el('<p class="tip">Installez-la sur votre écran d’accueil : elle s’ouvre en plein écran et marche sans connexion.</p>')); group(b, btn('Installer l’application', install, 'main')); }
    b.append(el('<h3>Son</h3>'));
    check(b, 'Sons de la machine', 'sound', v => v && A.play('key'));
    range(b, 'Volume', 'volume', 0, 1, .05);
    choice(b, 'Machine', 'profile', [['bureau', 'De bureau'], ['portative', 'Portative'], ['electrique', 'Électrique'], ['feutree', 'Feutrée']], () => { [0, .13, .24, .4].forEach(d => A.play('key', { delay: d })); });
    choice(b, 'Ambiance', 'ambience', [['off', 'Aucune'], ['pluie', 'Pluie'], ['feu', 'Cheminée'], ['vent', 'Vent']]);
    range(b, 'Volume de l’ambiance', 'ambVolume', 0, 1, .05);
    const vx = el('<div></div>'); b.append(vx);
    App.voix.saved().then(ok => { if (!ok) return; vx.append(el('<h3>Voix de lecture</h3>'), el('<p class="tip">La voix naturelle est installée et occupe environ 160 Mo.</p>')); group(vx, btn('Supprimer la voix', async () => { await App.voix.remove(); vx.innerHTML = ''; App.toast('Voix supprimée. Elle pourra être téléchargée à nouveau.'); })); });
    b.append(el('<h3>Clavier</h3>'));
    choice(b, 'Disposition', 'layout', [['azerty', 'AZERTY'], ['qwerty', 'QWERTY']], () => App.keyboard.render());
    check(b, 'Clavier de la machine à l’écran', 'keyboard', v => { if (v) S.native = false; paint(); });
    check(b, 'Utiliser plutôt le clavier du téléphone', 'native', v => { S.keyboard = !v; App.store.saveSettings(); prefs(); paint(); });
    if (navigator.vibrate) check(b, 'Vibration des touches', 'haptic');
    b.append(el('<h3>Lumière</h3>'));
    range(b, 'Intensité de la lampe', 'glow', .4, 1.4, .05);
    b.append(el('<p class="tip">Sur le clavier à l’écran, glissez une touche vers le bas pour obtenir son petit caractère, ou restez appuyé pour les accents. Touchez la feuille pour placer la tête, glissez-la pour faire tourner le cylindre.</p>'));
  });
  $('#panelClose').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { document.body.append($('#toast')); App.ui.focusInk(); });

  /* ---------- barre ---------- */
  $('#tBox').onclick = $('#boxBtn').onclick = box; $('#tRibbon').onclick = ribbon; $('#tSheet').onclick = $('#chip').onclick = sheet; $('#tPrefs').onclick = prefs;
  $('#homeBtn').onclick = () => App.ui.home(true); $('#hWrite').onclick = () => { App.ui.home(false); A.play('feed', { gain: .5 }); }; $('#hNew').onclick = newDoc;
  $('#hShelf').onclick = () => { App.ui.home(false); App.reader.enter(); }; $('#hBox').onclick = box; $('#hPrefs').onclick = prefs;
  $('#tRead').onclick = () => { A.play('page'); App.reader.enter(); };
  $('#tLamp').onclick = () => { S.lamp = !S.lamp; A.play('lamp'); App.store.saveSettings(); paint(); M.wake(); App.ui.focusInk(); };
  $('#tBell').onclick = () => { S.bell = !S.bell; App.store.saveSettings(); paint(); if (S.bell) A.play('bell', { gain: .5 }); App.toast(S.bell ? 'Sonnette de marge activée' : 'Sonnette de marge coupée'); App.ui.focusInk(); };
  $('#tFold').onclick = () => { const c = $('#tools').classList.toggle('folded'); $('#tFold').setAttribute('aria-expanded', String(!c)); $('#tFold').setAttribute('aria-label', c ? 'Déplier la barre' : 'Replier la barre'); A.play('roll', { gain: .4 }); App.ui.focusInk(); };
  const focusMode = on => { document.body.classList.toggle('focus', on); paint(); A.play('roll', { gain: .4 }); if (on) App.toast('Concentration : touchez le losange pour revenir'); App.ui.focusInk(); };
  $('#tFocus').onclick = () => focusMode(!document.body.classList.contains('focus'));
  $('#keysToggle').onclick = () => App.ui.keyboard(true);
  $('#pPrev').onclick = () => { M.move('pgup'); App.ui.focusInk(); }; $('#pNext').onclick = () => { M.move('pgdn'); App.ui.focusInk(); };

  /* ---------- réglages de la liseuse ---------- */
  document.querySelectorAll('#rset [data-key]').forEach(i => {
    const k = i.dataset.key, num = i.type === 'range';
    i.addEventListener(num ? 'input' : 'change', () => { S[k] = num ? +i.value : i.value; App.store.saveSettings(); if (k.startsWith('amb')) paint(); else if (k !== 'rVoice') App.reader.theme(); });
  });
  App.ui.syncReader = () => document.querySelectorAll('#rset [data-key]').forEach(i => { const v = S[i.dataset.key]; if (i.type === 'range') i.value = v; else i.checked = v === i.value; });
  App.ui.syncReader();

  /* ---------- clavier physique et clavier du système ---------- */
  const SEED = ' '.repeat(40); let prev = SEED, composing = false;
  const seed = () => { ink.value = prev = SEED; ink.setSelectionRange(SEED.length, SEED.length); };
  function diff() {
    const v = ink.value; let p = 0; while (p < v.length && p < prev.length && v[p] === prev[p]) p++;
    for (let n = Math.min(prev.length - p, 60); n-- > 0;) M.back();
    if (v.length > p) M.type(v.slice(p));
    prev = v;
  }
  ink.addEventListener('focus', seed);
  ink.addEventListener('compositionstart', () => { composing = true; });
  ink.addEventListener('compositionend', () => { composing = false; setTimeout(() => { if (!composing) { diff(); seed(); } }, 0); });
  ink.addEventListener('input', () => { if (composing && !S.native) return; diff(); if (!composing) seed(); });
  ink.addEventListener('paste', e => { e.preventDefault(); M.type(e.clipboardData.getData('text/plain')); });

  const NAV = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end', PageUp: 'pgup', PageDown: 'pgdn' };
  addEventListener('keydown', e => {
    if (App.reader.open) return App.reader.key(e);
    if (!home.hidden) { if (!dlg.open && e.key === 'Escape') App.ui.home(false); return; }
    if (dlg.open || e.isComposing || e.keyCode === 229) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key, alt = e.getModifierState && e.getModifierState('AltGraph');
    if (e.target !== ink && e.target.closest && e.target.closest('button') && (k === 'Tab' || k === 'Enter' || k === ' ')) return;
    A.unlock(); App.keyboard.shiftFrom(e);
    if (mod && !alt) {
      const c = k.toLowerCase();
      if (c === 'z') { e.preventDefault(); e.shiftKey ? M.redo() : M.undo(); }
      else if (c === 'y') { e.preventDefault(); M.redo(); }
      else if (c === 'c' || c === 'a') { if (c === 'c') { e.preventDefault(); copy(App.store.clean(M.doc)); } else e.preventDefault(); }
      else if (c === 's') { e.preventDefault(); App.store.saveNow(); App.toast('Enregistré sur cet appareil'); }
      else if (k === 'Backspace') { e.preventDefault(); M.back(true); }
      else if (k === 'Home') { e.preventDefault(); M.move('start'); } else if (k === 'End') { e.preventDefault(); M.move('finish'); }
      return;
    }
    App.ui.focusInk();
    if (NAV[k]) { e.preventDefault(); M.move(NAV[k]); return; }
    if (k === 'Escape' && document.body.classList.contains('focus')) { focusMode(false); return; }
    if (k === 'Tab' && e.shiftKey) return;                                    // sortie au clavier vers la barre
    App.keyboard.mirror(k, true);
    if (k === 'Backspace') { e.preventDefault(); M.back(e.altKey); }
    else if (k === 'Delete') { e.preventDefault(); M.del(); }
    else if (k === 'Enter') { e.preventDefault(); if (!e.repeat) M.type('\n'); }
    else if (k === 'Tab') { e.preventDefault(); M.type('    '); }
  });
  addEventListener('keyup', e => {
    if (App.reader.open || dlg.open || !home.hidden) return;
    App.keyboard.mirror(e.key, false); App.keyboard.shiftFrom(e);
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) A.play('up', { gain: .4 });
  });
  addEventListener('blur', () => document.querySelectorAll('.key.down').forEach(k => k.classList.remove('down')));
  addEventListener('pointerdown', () => A.unlock(), true);
  addEventListener('pointerup', () => A.unlock(), true);                    // Safari n'accepte que le relâchement
  $('#paper').addEventListener('pointerup', () => App.ui.focusInk());

  /* Avec le clavier du système, on reste dans la partie visible de l'écran. */
  if (window.visualViewport) {
    const fit = () => { const v = visualViewport, on = S.native && innerHeight - v.height > 120; document.documentElement.style.setProperty('--vh', on ? v.height + 'px' : ''); if (on) scrollTo(0, 0); };
    visualViewport.addEventListener('resize', fit);
  }

  /* ---------- départ ---------- */
  M.onchange(status);
  M.init($('#paper')); App.reader.init($('#reader'));
  M.load(App.store.get(S.current) || App.store.docs[0] || App.store.newDoc());
  App.keyboard.init($('#keys'), $('#pop'));
  paint();
  Promise.all(['16px "Special Elite"', '16px "Courier Prime"', '16px "Cutive Mono"'].map(f => document.fonts.load(f))).then(() => M.refresh()).catch(() => {});
  if (fine.matches) App.ui.focusInk();
  if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
  else if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  const go = new URLSearchParams(location.search).get('ouvrir');            // raccourcis de l'icône
  if (go) history.replaceState(null, '', location.pathname);
  if (go === 'liseuse') App.reader.enter(); else if (go === 'feuille' && M.doc.t) newDoc();
  if (window.launchQueue) launchQueue.setConsumer(async p => {               // livre ouvert depuis l'explorateur de fichiers
    if (!p.files || !p.files.length) return;
    const f = await Promise.all(p.files.map(h => h.getFile()));
    App.ui.home(false); if (!App.reader.open) App.reader.enter(); App.reader.addFiles(f);
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
