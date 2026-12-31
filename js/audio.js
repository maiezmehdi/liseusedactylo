/* Sons de la machine : vrais enregistrements (js/samples.js), ambiances synthétisées. */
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

  function make(seconds, fill) {
    const n = Math.floor(seconds * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate);
    fill(b.getChannelData(0), ctx.sampleRate);
    return b;
  }
  /* Ajoute un bruit filtré (passe-bande grossier) qui décroît, à partir de l'instant t0. */
  function noise(d, sr, t0, gain, tau, low, high) {
    let lp = 0, hp = 0;
    const a = 1 - Math.exp(-2 * Math.PI * high / sr), b = 1 - Math.exp(-2 * Math.PI * low / sr);
    const end = Math.min(d.length, Math.floor((t0 + tau * 7) * sr));
    for (let i = Math.floor(t0 * sr); i < end; i++) {
      const t = i / sr - t0;
      lp += a * (Math.random() * 2 - 1 - lp);
      hp += b * (lp - hp);
      d[i] += (lp - hp) * gain * Math.exp(-t / tau);
    }
  }
  function tone(d, sr, t0, f, gain, tau, bend = 0) {
    const end = Math.min(d.length, Math.floor((t0 + tau * 8) * sr));
    let ph = 0;
    for (let i = Math.floor(t0 * sr); i < end; i++) {
      const t = i / sr - t0;
      ph += 2 * Math.PI * f * (1 + bend * Math.exp(-t / .008)) / sr;
      d[i] += Math.sin(ph) * gain * Math.exp(-t / tau) * Math.min(1, t * 4000);
    }
  }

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
    buffers.lamp = [make(.12, (d, sr) => { noise(d, sr, 0, .6, .002, 1800, 8000); noise(d, sr, .035, .8, .005, 500, 3500); tone(d, sr, .035, 420, .2, .01); })];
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

  /* Ambiances : boucles de quelques secondes, raccordées en fondu pour ne pas s'entendre. */
  function loop(seconds, fill) {
    const sr = ctx.sampleRate, n = seconds * sr, f = Math.floor(sr * .5), raw = new Float32Array(n + f);
    fill(raw, sr);
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = i < f ? raw[i] * (i / f) + raw[n + i] * (1 - i / f) : raw[i];
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (!(peak <= .6)) for (let i = 0; i < n; i++) d[i] = isFinite(peak) ? d[i] * .6 / peak : 0;   // plafond de sécurité
    return b;
  }
  const AMB = {
    pluie: () => loop(9, (d, sr) => {
      let a = 0, b = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        a += .22 * (w - a); b += .02 * (a - b);
        d[i] = (a - b) * .3 * (.88 + .12 * Math.sin(2 * Math.PI * i / sr / 4.5));
      }
      for (let k = 0; k < 230; k++) { const t = Math.random() * 9.3; tone(d, sr, t, rnd(900, 3200), rnd(.01, .055), rnd(.003, .009), .6); }
    }),
    feu: () => loop(11, (d, sr) => {
      let a = 0, b = 0;
      for (let i = 0; i < d.length; i++) {
        a += .012 * (Math.random() * 2 - 1 - a); b += .0006 * (a - b);
        d[i] = (a - b) * 1.7 * (.8 + .2 * Math.sin(i / sr * 5.1) * Math.sin(i / sr * 1.7));
      }
      for (let k = 0; k < 95; k++) {
        const t = Math.random() * 11.2, burst = Math.random() < .25 ? 5 : 1;
        for (let j = 0; j < burst; j++) noise(d, sr, t + j * rnd(.01, .05), rnd(.1, .75), rnd(.0012, .005), 700, rnd(2500, 8000));
      }
    }),
    vent: () => loop(12, (d, sr) => {
      let a = 0, b = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, k = .032 + .016 * Math.sin(2 * Math.PI * t / 6) + .008 * Math.sin(2 * Math.PI * t / 4);
        a += k * (Math.random() * 2 - 1 - a); b += k * .4 * (a - b);
        d[i] = (a - b) * .9;
      }
    })
  };
  function setAmbience() {
    if (!ctx) return;
    const want = opt.on ? opt.ambience : 'off';
    ambGain.gain.setTargetAtTime(opt.ambVolume, ctx.currentTime, .2);
    if (want === ambKind) return;
    if (ambience) {
      const old = ambience;
      old.g.gain.setTargetAtTime(0, ctx.currentTime, .25);
      old.s.stop(ctx.currentTime + 1.5);
      ambience = null;
    }
    ambKind = want;
    if (AMB[want]) {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = AMB[want](); s.loop = true;
      g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, .5);
      s.connect(g); g.connect(ambGain); s.start();
      ambience = { s, g };
    }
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

  return { opt, set, play, unlock, get state() { return ctx ? ctx.state : 'none'; }, _debug: () => ({ ctx, master, buffers, AMB }) };
})();
