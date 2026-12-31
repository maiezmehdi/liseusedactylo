/* Sauvegarde locale : feuilles et réglages dans localStorage, livres dans IndexedDB. */
window.App = window.App || {};
App.FORMATS = {
  a4:     { name: 'A4',     cols: 60, rows: 35, ratio: 1.414 },
  a5:     { name: 'A5',     cols: 42, rows: 25, ratio: 1.414 },
  lettre: { name: 'Lettre', cols: 62, rows: 33, ratio: 1.294 },
  carte:  { name: 'Carte',  cols: 38, rows: 10, ratio: .7 }
};
App.store = (() => {
  const K_DOCS = 'dactylo.docs', K_SET = 'dactylo.settings', K_POS = 'dactylo.positions';
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  const settings = Object.assign({
    layout: /^fr/i.test(navigator.language || 'fr') ? 'azerty' : 'qwerty',
    font: 'elite', zoom: 1, correction: 'efface', lamp: true, glow: 1, paper: 'ivoire', ink: 'n',
    keyboard: true, native: false, haptic: true, current: null, defFormat: 'a4', autoTurn: true,
    sound: true, volume: .7, profile: 'bureau', bell: true, ambience: 'off', ambVolume: .4,
    rSize: 20, rFont: 'literata', rTheme: 'papier', rLine: 1.6, rVoice: 1, rVoix: 'n:0', lastBook: null
  }, read(K_SET, {}));
  let docs = read(K_DOCS, null);
  const positions = read(K_POS, {});
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function newDoc(o = {}) {
    const d = Object.assign({ id: uid(), title: '', t: '', k: '', caret: 0, format: settings.defFormat, ts: Date.now(), created: Date.now() }, o);
    docs.unshift(d);
    return d;
  }
  if (!Array.isArray(docs)) {
    docs = [];
    const t = 'Cher journal,\n\nL’année touche à sa fin et je me surprends à savourer les petites choses un peu plus. Les matins lents, un bon livre, et les moments passés avec ceux que j’aime. En 2027, je veux ';
    newDoc({ t, k: 'n'.repeat(t.length), caret: t.length, format: 'a4' });
  }
  docs.forEach(d => { if (!d.k || d.k.length !== d.t.length) d.k = 'n'.repeat(d.t.length); });

  let timer = 0, warned = false;
  function saveNow() {
    clearTimeout(timer); timer = 0;
    if (!write(K_DOCS, docs) && !warned) { warned = true; App.toast && App.toast('Sauvegarde impossible sur cet appareil : pensez à exporter vos textes.', 6000); }
  }
  const save = () => { if (!timer) timer = setTimeout(saveNow, 350); };
  const saveSettings = () => write(K_SET, settings);
  const savePos = (id, p) => { positions[id] = p; write(K_POS, positions); };
  addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  /* Texte propre : sans les caractères raturés (encre en majuscule). */
  const clean = d => { let s = ''; for (let i = 0; i < d.t.length; i++) if (d.k[i] >= 'a' || d.t[i] === '\n') s += d.t[i]; return s; };
  const title = d => d.title || (clean(d).split('\n').find(l => l.trim()) || 'Feuille vierge').trim().replace(/[,;:]$/, '').slice(0, 48);

  /* Livres */
  const mem = new Map();
  let dbp;
  function db() {
    return dbp ||= new Promise(res => {
      try {
        const r = indexedDB.open('dactylo', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'id' });
        r.onsuccess = () => res(r.result);
        r.onerror = r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
  }
  const tx = async (mode, f) => {
    const d = await db(); if (!d) return null;
    return new Promise((res, rej) => {
      const t = d.transaction('books', mode), q = f(t.objectStore('books'));
      t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error);
    });
  };
  const books = {
    async all() { let v = null; try { v = await tx('readonly', s => s.getAll()); } catch (e) {} return [...(v || []), ...mem.values()].sort((a, b) => b.ts - a.ts); },
    async put(b) { try { if (await tx('readwrite', s => s.put(b)) !== null) return true; } catch (e) {} mem.set(b.id, b); return false; },
    async del(id) { mem.delete(id); try { await tx('readwrite', s => s.delete(id)); } catch (e) {} }
  };

  return {
    settings, saveSettings, positions, savePos, uid, newDoc, save, saveNow, clean, title, books,
    get docs() { return docs; },
    get: id => docs.find(d => d.id === id),
    remove(id) { docs = docs.filter(d => d.id !== id); saveNow(); },
    restore(d, i) { docs.splice(i, 0, d); saveNow(); }
  };
})();
