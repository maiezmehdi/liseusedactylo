/* Voix de lecture : voix naturelle calculée sur l'appareil, et classement des voix du système. */
window.App = window.App || {};
App.voix = (() => {
  const NAMES = ['Élise', 'Jeanne', 'Louise', 'Manon', 'Agathe', 'Victor', 'Marcel', 'Hugo', 'Antoine', 'Gaspard'];   // 0 à 4 : femmes, 5 à 9 : hommes
  const LANGS = 'ar bg cs da de el en es et fi fr hi hr hu id it ja ko lt lv nl pl pt ro ru sk sl sv tr uk vi'.split(' ');
  const able = /^https?:$/.test(location.protocol) && window.top === window && !!window.Worker && !!window.WebAssembly && !!window.caches && !!(window.crypto && crypto.subtle);
  let ctx, worker, loading, live = false, onprogress, seq = 0, cost = 0, warned = false; const wait = new Map();

  const available = lang => able && LANGS.includes((lang || 'fr').slice(0, 2).toLowerCase());
  const saved = async () => { try { return able && (await (await caches.open('voix-1')).keys()).length >= 7; } catch (e) { return false; } };
  function unlock() {                                                       // à appeler pendant le toucher
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (navigator.audioSession) navigator.audioSession.type = 'playback';   // iPhone : on entend même en mode silencieux
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function fail(e) { live = false; loading = null; if (worker) worker.terminate(); worker = null; wait.forEach(w => w[1](e)); wait.clear(); }
  function load(cb) {
    if (cb) onprogress = cb;
    return loading ||= new Promise((ok, no) => {
      const die = e => { fail(e); no(e); };
      worker = new Worker('js/voix-worker.js');
      worker.onerror = e => die(Error(e.message || 'voix'));
      worker.onmessage = ({ data: m }) => {
        if (m.progress != null) return onprogress && onprogress(m.progress);
        if (m.ready) { live = true; api.threads = m.threads; return ok(); }
        const w = wait.get(m.id); if (!w) { if (m.error) die(Error(m.error)); return; }
        wait.delete(m.id); m.error ? w[1](Error(m.error)) : w[0](m);
      };
      worker.postMessage({ load: true });
    });
  }
  /* Plus de passes donne une voix plus fine. On part vite, puis on s'adapte à la puissance de l'appareil. */
  const steps = () => !cost ? 5 : cost * 9.5 < .6 ? 8 : cost * 6.5 < .95 ? 5 : 4;
  async function make(text, lang, voice, speed) {
    const n = steps(), id = ++seq;
    const m = await new Promise((ok, no) => { wait.set(id, [ok, no]); worker.postMessage({ id, text, lang, voice, speed, steps: n }); });
    const c = m.ms / 1000 / (m.pcm.length / 44100) / (n + 1.5); cost = cost ? cost * .6 + c * .4 : c;
    if (!warned && cost * 5.5 > 1.3) { warned = true; App.toast('Cet appareil calcule la voix lentement : il peut y avoir des pauses entre les phrases.', 6000); }
    const b = ctx.createBuffer(1, m.pcm.length, 44100); b.copyToChannel(m.pcm, 0); return b;
  }
  const tidy = t => t.replace(/[’‘ʼ]/g, "'").replace(/[«»“”„"*_#|~^<>[\]{}\\]/g, ' ').replace(/^\s*[—–-]+\s*/, '').replace(/\s[—–-]+\s/g, ', ').replace(/\s*\n\s*/g, ' ')
    .replace(/\bM\.\s/g, 'Monsieur ').replace(/\bMme\s/g, 'Madame ').replace(/\bMlle\s/g, 'Mademoiselle ').replace(/\s+([.,])/g, '$1').replace(/\s+/g, ' ').trim();
  /* Le modèle lit mal les grands nombres : en français, on les lui écrit en lettres. */
  const U = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' '), D = ',,vingt,trente,quarante,cinquante,soixante,soixante,quatre-vingt,quatre-vingt'.split(',');
  function words(n) {
    if (n < 20) return U[n];
    if (n < 100) { const d = Math.floor(n / 10), base = d === 7 || d === 9 ? d - 1 : d, r = n - base * 10; return D[d] + (r === 0 ? (d === 8 ? 's' : '') : (r === 1 || r === 11) && d < 8 ? ' et ' + U[r] : '-' + U[r]); }
    const big = (size, name, plural) => { const q = Math.floor(n / size), r = n % size, w = (q === 1 && size < 1e6 ? '' : words(q).replace(size < 1e6 ? /(cent|vingt)s$/ : /$^/, '$1') + ' '); return w + name + (plural && q > 1 && (size > 100 || !r) ? 's' : '') + (r ? ' ' + words(r) : ''); };
    return n < 1000 ? big(100, 'cent', true) : n < 1e6 ? big(1000, 'mille') : n < 1e9 ? big(1e6, 'million', true) : big(1e9, 'milliard', true);
  }
  const numbers = t => t.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/(\d)\s*%/g, '$1 pour cent').replace(/(\d)\s*€/g, '$1 euros').replace(/(\d)\s?h\s?(?=\d{2}\b)/g, '$1 heures ').replace(/(\d)\s?h\b/g, '$1 heures').replace(/\b1er\b/g, 'premier').replace(/\b1 heures/g, 'une heure')
    .replace(/(?<![\p{L}\d])\d{1,12}(,\d+)?(?![\p{L}\d])/gu, m => { const [a, b] = m.split(','); return words(+a) + (b ? ' virgule ' + (b[0] === '0' ? [...b].map(c => U[c]).join(' ') : words(+b)) : ''); });
  const speakable = t => /[\p{L}\p{N}]/u.test(t);

  /* items : [{ text, gap }]. Les phrases suivantes sont préparées pendant que l'on écoute. */
  function read(items, from, { lang, voice, rate, onstart, onbusy, onend, onerror }) {
    let stop = false, playing = from - 1, made = from, src = null, idle = true; const bufs = new Map(); lang = lang.slice(0, 2);
    const next = () => {
      if (stop) return; let i = playing + 1;
      if (i >= items.length) { stop = true; return onend(); }
      if (!bufs.has(i)) { idle = true; onbusy(true); return; }
      idle = false; playing = i; const b = bufs.get(i); bufs.delete(i); fill();
      if (!b) return next();
      onbusy(false); onstart(i);
      src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination);
      const gap = i > from ? (items[i - 1].gap || .12) / rate : 0; src.onended = next; src.start(ctx.currentTime + gap);
    };
    let busy = false;
    async function fill() {
      if (busy) return; busy = true;
      try {
        while (!stop && made < items.length && made <= playing + 4) {
          let t = tidy(items[made].text); if (lang === 'fr') t = numbers(t); if (speakable(t) && !/[.!?;:,…]$/.test(t)) t += '.';
          const b = speakable(t) ? await make(t, lang, voice, rate) : null; if (stop) return;
          bufs.set(made++, b); if (idle) next();
        }
      } catch (e) { if (!stop) { stop = true; if (src) src.onended = null; onerror(e); } }
      busy = false;
    }
    next(); fill();
    return () => { stop = true; if (src) { src.onended = null; try { src.stop(); } catch (e) {} } };
  }
  async function remove() { fail(Error('retirée')); await caches.delete('voix-1'); }

  /* ---------- voix du système ---------- */
  const synth = window.speechSynthesis;
  const NOVELTY = /\b(eddy|flo|grandma|grandpa|grand-mère|grand-père|reed|rocko|sandy|shelley|jacques|espeak|albert|bad news|bells|boing|bubbles|cellos|jester|organ|trinoids|whisper|zarvox)\b/i;
  function score(v) {
    const n = v.name + ' ' + v.voiceURI; let s = 0;
    if (/natural|neural|premium|siri/i.test(n)) s += 50; if (/enhanced|améliorée|improved/i.test(n)) s += 35; if (/google/i.test(n)) s += 25; if (/online/i.test(n)) s += 10;
    if (/compact/i.test(n)) s -= 5; if (NOVELTY.test(n)) s -= 60; if (/fr[-_]fr/i.test(v.lang)) s += 4; if (v.default) s += 1;
    return s;
  }
  const system = lang => !synth ? [] : synth.getVoices().filter(v => v.lang.slice(0, 2).toLowerCase() === (lang || 'fr').slice(0, 2).toLowerCase()).sort((a, b) => score(b) - score(a));
  const novelty = v => NOVELTY.test(v.name + ' ' + v.voiceURI);

  const api = { NAMES, words, available, saved, unlock, load, read, remove, system, novelty, threads: 0, get ready() { return live; } };
  return api;
})();
