/* La liseuse : étagère, pagination par colonnes, lecture à voix haute. */
window.App = window.App || {};
App.reader = (() => {
  const S = App.store.settings, $ = s => root.querySelector(s);
  const FONTS = { literata: 'Literata, Georgia, serif', elite: '"Special Elite", "Courier New", monospace', courier: '"Courier Prime", "Courier New", monospace', sans: 'system-ui, sans-serif' };
  let root, flow, book = null, ch = 0, page = 0, count = 1, step = 0, open = false, shelfBooks = [], speaking = null;

  const fromDoc = d => {
    const f = App.FORMATS[d.format] || App.FORMATS.a4;
    const paras = App.store.clean(d).split('\n'), blocks = [];
    let run = [];
    const flush = () => { if (run.length) blocks.push(['p', run.join('\n')]); run = []; };
    paras.forEach(p => p.trim() ? run.push(p.trimEnd()) : flush()); flush();
    return { id: 'doc-' + d.id, title: App.store.title(d), author: `Tapé à la machine, ${f.name}`, lang: 'fr', typed: true, chapters: [{ title: App.store.title(d), blocks: blocks.length ? blocks : [['p', 'Cette feuille est encore vierge.']] }] };
  };
  const progress = (id, chapters) => {
    const p = App.store.positions[id]; if (!p) return 0;
    if (!chapters) return Math.round((p.f || 0) * 100);
    const len = chapters.map(c => c.blocks.reduce((a, b) => a + b[1].length, 1)), tot = len.reduce((a, b) => a + b, 0);
    return Math.min(100, Math.round((len.slice(0, p.c).reduce((a, b) => a + b, 0) + (len[p.c] || 0) * p.f) / tot * 100));
  };

  /* ---------- étagère ---------- */
  function cover(b, o) {
    const li = document.createElement('li'), bt = document.createElement('button');
    let n = 0; for (const c of b.title) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    bt.className = 'cover' + (o.typed ? ' typed' : ''); bt.type = 'button';
    if (!o.typed) bt.style.setProperty('--c', ['#7a2e2a', '#2c4a5e', '#3f4f37', '#6b4a2b', '#4b3a5c', '#24504c'][n % 6]);
    const t = document.createElement('strong'), a = document.createElement('span'), p = document.createElement('em');
    t.textContent = b.title; a.textContent = b.author || ''; const pc = o.pc; p.textContent = pc ? (pc >= 100 ? 'Terminé' : pc + ' %') : 'Nouveau';
    bt.append(t, a); bt.onclick = o.open; li.append(bt, p);
    if (o.del) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'mini'; x.textContent = 'Retirer';
      x.setAttribute('aria-label', 'Retirer ' + b.title); x.onclick = o.del; li.append(x);
    }
    return li;
  }
  async function shelf() {
    stopVoice(); book = null; root.dataset.view = 'shelf';
    shelfBooks = await App.store.books.all();
    if (book) return;
    const L = $('#shelfBooks'), D = $('#shelfDocs'); L.innerHTML = D.innerHTML = '';
    for (const b of [...shelfBooks, App.fables]) L.append(cover(b, {
      pc: progress(b.id, b.chapters), open: () => show(b),
      del: b.builtin ? null : async () => { await App.store.books.del(b.id); await shelf(); App.toast('« ' + b.title + ' » retiré de l’étagère', 5000, 'Annuler', async () => { await App.store.books.put(b); if (open && !book) shelf(); }); }
    }));
    App.store.docs.forEach(d => { const b = fromDoc(d); D.append(cover(b, { typed: true, pc: progress(b.id, b.chapters), open: () => show(b) })); });
  }
  async function addFiles(files) {
    for (const f of files) {
      App.toast('Ouverture de « ' + f.name + ' »…', 20000);
      try {
        const b = await App.importer.file(f), kept = await App.store.books.put(b);
        App.toast(kept ? '« ' + b.title + ' » est sur l’étagère' : '« ' + b.title + ' » est ouvert, mais cet appareil ne peut pas le conserver après fermeture');
        if (files.length === 1) return show(b);
      } catch (e) { App.toast(e.message || 'Fichier illisible.', 6000); }
    }
    shelf();
  }

  /* ---------- lecture ---------- */
  function show(b) {
    book = b; root.dataset.view = 'book'; root.classList.remove('bare');
    $('#bookTitle').textContent = b.title;
    const toc = $('#toc'); toc.innerHTML = '';
    b.chapters.forEach((c, i) => { const o = document.createElement('option'); o.value = i; o.textContent = c.title; toc.append(o); });
    toc.parentElement.hidden = b.chapters.length < 2;
    const p = App.store.positions[b.id] || { c: 0, f: 0 };
    chapter(Math.min(p.c, b.chapters.length - 1), p.f);
    App.audio.play('page'); root.focus();
  }
  function chapter(i, f = 0) {
    ch = i; flow.innerHTML = '';
    const c = book.chapters[i], frag = document.createDocumentFragment();
    if (!book.typed && c.blocks[0][0] !== 'h') { const h = document.createElement('h2'); h.textContent = c.title; frag.append(h); }
    c.blocks.forEach(([t, s]) => {
      const e = document.createElement(t === 'h' ? 'h2' : t === 'q' ? 'blockquote' : 'p');
      if (s.includes('\n')) e.className = 'vers';
      e.textContent = s; frag.append(e);
    });
    flow.append(frag); $('#toc').value = i;
    paginate(f);
  }
  function paginate(f) {
    if (!book) return;
    const box = $('#pageBox'), h = box.clientHeight, area = $('#pageArea').clientWidth; if (!area) return;
    const two = area > 1000 && area > h * 1.3; root.classList.toggle('two', two);
    const w = box.clientWidth, gap = two ? 72 : 48, col = two ? (w - gap) / 2 : w;
    flow.style.cssText = `height:${h}px;column-width:${col}px;column-gap:${gap}px;font:${S.rSize}px/${S.rLine} ${FONTS[book.typed && S.rFont === 'literata' ? 'elite' : S.rFont]}`;
    step = w + gap;
    count = Math.max(1, Math.ceil((flow.scrollWidth + gap - 4) / step));
    go(Math.min(count - 1, Math.round(f * count)), false);
  }
  function go(p, anim = true) {
    page = Math.max(0, Math.min(count - 1, p));
    flow.style.transition = anim ? '' : 'none';
    flow.style.transform = `translateX(${-page * step}px)`;
    App.store.savePos(book.id, { c: ch, f: page === count - 1 && ch === book.chapters.length - 1 ? 1 : page / count });
    const pc = progress(book.id, book.chapters);
    $('#where').textContent = `Page ${page + 1} sur ${count}`; $('#pct').textContent = pc + ' %';
    $('#bar').style.width = pc + '%';
  }
  function turn(d, bySpeech) {
    if (!book) return;
    const n = page + d;
    if (n < 0 && ch === 0) return;
    if (n >= count && ch === book.chapters.length - 1) { if (!bySpeech) App.toast('Fin du livre'); return; }
    App.audio.play('page', { pan: d * .3 });
    root.classList.remove('turnL', 'turnR'); void root.offsetWidth; root.classList.add(d > 0 ? 'turnR' : 'turnL');
    if (n < 0) chapter(ch - 1, 1); else if (n >= count) chapter(ch + 1, 0); else go(n);
    if (!bySpeech && speaking) { stopVoice(); voice(); }
  }

  /* ---------- voix ---------- */
  const synth = window.speechSynthesis;
  function sentences() {                                  // chaque phrase devient un repère à surligner
    if (flow.querySelector('.ph')) return [...flow.querySelectorAll('.ph')];
    [...flow.children].forEach(e => {
      const t = e.textContent; e.textContent = '';
      (t.match(/[^.!?…]+[.!?…»"\s]*|[.!?…]+\s*/g) || [t]).forEach(s => { const n = document.createElement('span'); n.className = 'ph'; n.textContent = s; e.append(n); });
    });
    return [...flow.querySelectorAll('.ph')];
  }
  const pageOf = e => { const a = e.getClientRects()[0], b = flow.getBoundingClientRect(); return a ? Math.floor((a.left - b.left + 4) / step) : page; };
  function voice() {
    if (!synth || !book) return;
    const list = sentences(); let i = list.findIndex(e => pageOf(e) >= page); if (i < 0) i = 0;
    const tok = speaking = {}; $('#voice').setAttribute('aria-pressed', 'true');
    const lang = (book.lang || 'fr').toLowerCase(), v = synth.getVoices().find(v => v.lang.toLowerCase().replace('_', '-').startsWith(lang.slice(0, 2)));
    let heard = false;
    const next = () => {
      if (speaking !== tok) return;
      flow.querySelectorAll('.ph.on').forEach(e => e.classList.remove('on'));
      const e = list[i++];
      if (!e) { const c = ch; if (c < book.chapters.length - 1) { chapter(c + 1); App.audio.play('page'); voice(); } else stopVoice(); return; }
      if (!e.textContent.trim()) return next();
      const p = pageOf(e); if (p !== page) { App.audio.play('page', { gain: .7 }); go(p); }
      e.classList.add('on');
      const u = tok.u = new SpeechSynthesisUtterance(e.textContent); u.lang = v ? v.lang : lang.length > 2 ? lang : 'fr-FR'; if (v) u.voice = v; u.rate = S.rVoice;
      u.onstart = () => heard = true; u.onend = next;
      u.onerror = x => { if (speaking !== tok || x.error === 'interrupted' || x.error === 'canceled') return; stopVoice(); App.toast('La lecture à voix haute n’est pas disponible sur cet appareil.', 5000); };
      synth.speak(u);
    };
    synth.cancel(); next();
    setTimeout(() => { if (speaking === tok && !heard && !synth.speaking) { stopVoice(); App.toast('Aucune voix n’est installée sur cet appareil.', 5000); } }, 4000);
  }
  function stopVoice() {
    if (!speaking) return;
    speaking = null; synth.cancel(); $('#voice').setAttribute('aria-pressed', 'false');
    flow.querySelectorAll('.ph.on').forEach(e => e.classList.remove('on'));
  }

  function theme() { root.dataset.theme = S.rTheme; paginate(page / count); }
  function enter(doc) {
    open = true; root.hidden = false; document.body.classList.add('reading');
    root.dataset.theme = S.rTheme;
    if (doc) show(fromDoc(doc)); else shelf();
    root.focus();
  }
  function leave() {
    stopVoice(); open = false; root.hidden = true; document.body.classList.remove('reading'); $('#rset').hidden = true;
    App.audio.play('feed', { gain: .5 }); App.machine.measure(); App.ui.focusInk();
  }
  function key(e) {
    if (e.key !== 'Escape' && e.target.matches('input,select')) return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); if (!$('#rset').hidden) { $('#rset').hidden = true; $('#rtype').setAttribute('aria-expanded', 'false'); } else if (book) shelf(); else leave(); }
    if (!book) return;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !e.target.closest('button'))) { e.preventDefault(); turn(1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); turn(-1); }
  }

  function init(node) {
    root = node; flow = $('#flow');
    $('#leave').onclick = leave; $('#toShelf').onclick = shelf;
    $('#toc').onchange = e => { stopVoice(); chapter(+e.target.value); App.audio.play('page'); };
    $('#rprev').onclick = () => turn(-1); $('#rnext').onclick = () => turn(1);
    const v = $('#voice'); if (!synth) v.hidden = true; v.onclick = () => speaking ? stopVoice() : voice();
    $('#rtype').onclick = () => { const p = $('#rset'); p.hidden = !p.hidden; $('#rtype').setAttribute('aria-expanded', String(!p.hidden)); };
    $('#bookFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); };
    root.addEventListener('dragover', e => e.preventDefault());
    root.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files]); });
    let s = null; const box = $('#pageArea');
    box.addEventListener('pointerdown', e => { s = { x: e.clientX, y: e.clientY }; });
    box.addEventListener('pointercancel', () => { s = null; });
    box.addEventListener('pointerup', e => {
      if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; s = null;
      if (!$('#rset').hidden) { $('#rset').hidden = true; return; }
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return turn(dx < 0 ? 1 : -1);
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) return;
      const x = e.clientX / innerWidth;
      if (x < .3) turn(-1); else if (x > .6) turn(1); else { root.classList.toggle('bare'); }
    });
    let wheel = 0; box.addEventListener('wheel', e => { const n = Date.now(); if (n - wheel < 320 || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 8) return; wheel = n; turn((e.deltaY || e.deltaX) > 0 ? 1 : -1); }, { passive: true });
    new ResizeObserver(() => { if (open && book) paginate(page / count); }).observe($('#pageBox'));
    document.fonts.ready.then(() => { if (open && book) paginate(page / count); });
  }
  return { init, addFiles, enter, leave, key, theme, get open() { return open; }, get state() { return { ch, page, count, title: book && book.title }; } };
})();
