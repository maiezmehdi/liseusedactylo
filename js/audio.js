/* Sons de la machine : vrais enregistrements (js/samples.js et js/ambiances.js). */
window.App = window.App || {};
App.audio = (() => {
  let ctx, master, dry, wet, ambGain, buffers = null, color, ambience = null, ambKind = 'off';
  const opt = { on: true, volume: 0.7, profile: 'bureau', bell: true, ambience: 'off', ambVolume: 0.4 };

  /* Les quatre machines partent des mêmes enregistrements : vitesse, filtre et corps changent. */
  const PROFILES = {
    bureau:     { rate: 1,    gain: 1,   type: 'lowshelf', f: 220,  db: 3 },
    portative:  { rate: 1.16, gain: .95, type: 'highpass', f: 260,  db: 0 },
    electrique: { rate: 1.32, gain: .8,  type: 'peaking',  f: 1900, db: 6 },
    feutree:    { rate: .9,   gain: 1.1, type: 'lowpass',  f: 1700, db: 0 }
  };

  const rnd = (a, b) => a + Math.random() * (b - a);

  /* Décodage dès le chargement, pour que la toute première touche sonne déjà. */
  const lastPick = {};
  (function decode() {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC || !App.samples) return;
    const oc = new OC(1, 1, 44100); buffers = {};
    Object.entries(App.samples).forEach(([name, list]) => {
      buffers[name] = [];
      list.forEach(b64 => {
        const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
        oc.decodeAudioData(u.buffer, b => buffers[name].push(b), () => {});
      });
    });
    App.samples = null;
  })();
  function build() {
    buffers = buffers || {};
    color = ctx.createBiquadFilter(); color.connect(dry); tint();
  }
  function tint() {
    const p = PROFILES[opt.profile] || PROFILES.bureau;
    color.type = p.type; color.frequency.value = p.f; color.gain.value = p.db; color.Q.value = .7;
  }

  function room() {
    return (() => {
      const n = Math.floor(.5 * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0, lp = 0; i < n; i++) {
          lp += .3 * (Math.random() * 2 - 1 - lp);
          d[i] = lp * Math.exp(-i / (.09 * ctx.sampleRate));
        }
      }
      return b;
    })();
  }

  /* À appeler depuis un geste (touche, clic) : les navigateurs l'exigent. */
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      ctx = new AC({ latencyHint: 'interactive' });
      master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = .002; comp.release.value = .09;
      master.connect(comp); comp.connect(ctx.destination);
      dry = ctx.createGain(); dry.connect(master);
      const conv = ctx.createConvolver(); conv.buffer = room();
      wet = ctx.createGain(); wet.gain.value = .1;
      dry.connect(conv); conv.connect(wet); wet.connect(master);
      ambGain = ctx.createGain(); ambGain.connect(master);
      build(); apply();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function play(name, { gain = 1, pan = 0, delay = 0 } = {}) {
    if (!opt.on) return;
    unlock();
    if (!ctx) return;
    const set = buffers[name]; if (!set || !set.length) return;
    let i = Math.floor(Math.random() * set.length);
    if (i === lastPick[name] && set.length > 1) i = (i + 1) % set.length;       // jamais deux fois la même frappe
    lastPick[name] = i;
    const mech = !/bell|page|lamp/.test(name), p = PROFILES[opt.profile] || PROFILES.bureau, out = mech ? color : dry;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = set[i];
    s.playbackRate.value = (mech ? p.rate : 1) * (name === 'bell' ? 1 : rnd(.965, 1.035));
    g.gain.value = gain * (mech ? p.gain : 1) * rnd(.82, 1);
    s.connect(g);
    if (ctx.createStereoPanner) { const q = ctx.createStereoPanner(); q.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(q); q.connect(out); }
    else g.connect(out);
    s.start(ctx.currentTime + delay);
  }

  /* Ambiances : le fichier n'est chargé que si on en choisit une. */
  const ambBuf = {}; let ambFile;
  function loadAmb(kind) {
    ambFile ||= new Promise((res, rej) => {
      const t = document.createElement('script'); t.src = 'js/ambiances.js';
      t.onload = res; t.onerror = () => { ambFile = null; t.remove(); rej(Error('ambiances')); }; document.head.append(t);
    });
    return ambBuf[kind] ||= ambFile.then(() => new Promise((res, rej) => {
      const a = App.ambiances[kind], s = atob(a.data), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      ctx.decodeAudioData(u.buffer, buffer => res({ buffer, length: a.length }), rej);
    })).catch(e => { delete ambBuf[kind]; throw e; });
  }
  function setAmbience() {
    if (!ctx) return;
    const want = opt.on ? opt.ambience : 'off';
    ambGain.gain.setTargetAtTime(opt.ambVolume * 2.2, ctx.currentTime, .2);
    if (want === ambKind) return;
    if (ambience) {
      const old = ambience; ambience = null;
      old.g.gain.setTargetAtTime(0, ctx.currentTime, .3);
      old.s.forEach(s => s.stop(ctx.currentTime + 1.8));
    }
    ambKind = want;
    if (want === 'off') return;
    loadAmb(want).then(({ buffer, length }) => {
      if (ambKind !== want || ambience) return;
      const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, .6); g.connect(ambGain);
      /* Deux lectures décalées, à des vitesses un peu différentes, une par oreille : la boucle ne se devine plus. */
      const s = [[1, -.55, 0], [.93, .55, .47]].map(([rate, pan, at]) => {
        const s = ctx.createBufferSource(), v = ctx.createGain();
        s.buffer = buffer; s.loop = true; s.loopStart = .075; s.loopEnd = .075 + length; s.playbackRate.value = rate; v.gain.value = .8;
        s.connect(v);
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; v.connect(p); p.connect(g); } else v.connect(g);
        s.start(0, .075 + at * length); return s;
      });
      ambience = { s, g };
    }).catch(() => { if (ambKind === want) ambKind = 'off'; App.toast && App.toast('Cette ambiance n’a pas pu être chargée.'); });
  }
  function apply() {
    if (!ctx) return;
    if (color) tint();
    master.gain.setTargetAtTime(opt.on ? opt.volume * 1.25 : 0, ctx.currentTime, .02);
    setAmbience();
  }
  function set(o) { Object.assign(opt, o); apply(); }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });

  return { opt, set, play, unlock, get state() { return ctx ? ctx.state : 'none'; }, _debug: () => ({ ctx, master, buffers, loadAmb, ambGain }) };
})();
