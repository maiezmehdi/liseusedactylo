/* Sons de la machine : tout est synthétisé, aucun fichier audio à charger. */
window.App = window.App || {};
App.audio = (() => {
  let ctx, master, dry, wet, ambGain, buffers = null, bufProfile = '', ambience = null, ambKind = 'off';
  const opt = { on: true, volume: 0.7, profile: 'bureau', bell: true, ambience: 'off', ambVolume: 0.4 };

  /* Caractère de chaque machine. thunk : corps grave, ring : résonance du métal, click : attaque. */
  const PROFILES = {
    bureau:    { thunk: 118, body: .85, ring: .30, click: .80, decay: 1,   partials: [1730, 2610, 3890, 5230] },
    portative: { thunk: 185, body: .55, ring: .42, click: .95, decay: .75, partials: [2210, 3370, 4720, 6410] },
    electrique:{ thunk: 150, body: .70, ring: .12, click: 1,   decay: .5,  partials: [1240, 2900, 4100, 5600] },
    feutree:   { thunk: 96,  body: .70, ring: .05, click: .28, decay: .8,  partials: [900, 1500, 2200, 3000] }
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

  function strike(p) {
    return make(.3, (d, sr) => {
      const k = rnd(.94, 1.06), hit = rnd(.007, .012);
      noise(d, sr, 0, .22 * p.click, .002, 1500, 7000);                 // le doigt sur la touche
      noise(d, sr, hit, 1.5 * p.click, .0045, 1200, 9000);              // la barre à caractère frappe
      noise(d, sr, hit, 1.1 * p.body, .016, 140, 1500);                 // le papier contre le cylindre
      tone(d, sr, hit, p.thunk * k, .62 * p.body, .028 * p.decay, .9);
      p.partials.forEach((f, i) => tone(d, sr, hit, f * k * rnd(.99, 1.01), .11 * p.ring / (1 + i * .5), .034 * p.decay));
      noise(d, sr, hit + rnd(.045, .06), .2 * p.click, .004, 1800, 6000); // l'échappement du chariot
    });
  }
  function build() {
    const p = PROFILES[opt.profile] || PROFILES.bureau;
    bufProfile = opt.profile;
    const many = (n, f) => Array.from({ length: n }, f);
    buffers = {
      key: many(7, () => strike(p)),
      up: many(3, () => make(.06, (d, sr) => noise(d, sr, 0, .16 * p.click, .004, 1600, 5200))),
      space: many(3, () => make(.22, (d, sr) => {
        noise(d, sr, 0, .75 * p.body, .013, 90, 900);
        tone(d, sr, 0, p.thunk * .72, .5 * p.body, .035, .5);
        noise(d, sr, .042, .32 * p.click, .004, 1500, 5500);
      })),
      back: many(2, () => make(.2, (d, sr) => {
        noise(d, sr, 0, .5 * p.click, .004, 900, 4500);
        noise(d, sr, .03, .7 * p.body, .010, 200, 1800);
        tone(d, sr, .03, p.thunk * 1.3, .28 * p.body, .02);
      })),
      ret: many(2, () => make(.75, (d, sr) => {                           // retour du chariot
        const ticks = 17;
        for (let i = 0; i < ticks; i++) {
          const t = .02 + .36 * Math.pow(i / ticks, .8);
          noise(d, sr, t, .34 * (.5 + .5 * p.click), .0028, 1700, 6500);
        }
        for (let i = 0, lp = 0; i < .4 * sr; i++) {
          lp += .12 * (Math.random() * 2 - 1 - lp);
          d[i] += lp * .22 * Math.sin(Math.PI * i / (.4 * sr));
        }
        noise(d, sr, .4, 1.3, .012, 120, 2200);
        tone(d, sr, .4, p.thunk * .8, .6, .05, .4);
        p.partials.forEach(f => tone(d, sr, .4, f * .8, .05 * p.ring, .06));
      })),
      feed: many(2, () => make(.9, (d, sr) => {                           // on glisse une feuille
        for (let i = 0, lp = 0, hp = 0; i < .85 * sr; i++) {
          const t = i / sr;
          lp += .35 * (Math.random() * 2 - 1 - lp); hp += .06 * (lp - hp);
          d[i] += (lp - hp) * .26 * Math.sin(Math.PI * t / .85) * (.6 + .4 * Math.sin(t * 95));
        }
        for (let i = 0; i < 13; i++) noise(d, sr, .06 + i * .055, .26, .003, 1500, 5000);
        noise(d, sr, .8, .7, .01, 150, 2000);
      })),
      roll: many(3, () => make(.08, (d, sr) => { noise(d, sr, 0, .4, .004, 1300, 5200); tone(d, sr, 0, 240, .12, .012); })),
      bell: [make(2, (d, sr) => {
        [[2093, .34, .5], [2101, .2, .42], [4390, .16, .26], [5870, .1, .18], [8120, .05, .09], [1046, .05, .3]]
          .forEach(([f, g, t]) => tone(d, sr, 0, f, g, t));
        noise(d, sr, 0, .5, .002, 2500, 9000);
      })],
      page: many(4, () => make(.5, (d, sr) => {                           // on tourne une page
        const len = rnd(.32, .44), peak = rnd(.3, .5);
        for (let i = 0, lp = 0, hp = 0; i < len * sr; i++) {
          const x = i / (len * sr), env = x < peak ? x / peak : (1 - x) / (1 - peak);
          lp += (.18 + .5 * x) * (Math.random() * 2 - 1 - lp); hp += .1 * (lp - hp);
          d[i] += (lp - hp) * .42 * env * env * (.75 + .25 * Math.sin(i * .021));
        }
        noise(d, sr, len * .86, .3, .009, 300, 3000);
      })),
      lamp: [make(.12, (d, sr) => { noise(d, sr, 0, .6, .002, 1800, 8000); noise(d, sr, .035, .8, .005, 500, 3500); tone(d, sr, .035, 420, .2, .01); })]
    };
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
      wet = ctx.createGain(); wet.gain.value = .22;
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
    if (bufProfile !== opt.profile) build();
    const set = buffers[name], s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = set[Math.floor(Math.random() * set.length)];
    s.playbackRate.value = name === 'bell' ? 1 : rnd(.96, 1.04);
    g.gain.value = gain * rnd(.86, 1);
    s.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(dry); }
    else g.connect(dry);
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
    master.gain.setTargetAtTime(opt.on ? opt.volume * 1.25 : 0, ctx.currentTime, .02);
    setAmbience();
  }
  function set(o) { Object.assign(opt, o); apply(); }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });

  return { opt, set, play, unlock, get state() { return ctx ? ctx.state : 'none'; }, _debug: () => ({ ctx, buffers, AMB }) };
})();
