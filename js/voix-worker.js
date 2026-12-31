/* Voix naturelle, dans un fil à part : télécharge le modèle Supertonic 3 une fois, le garde, puis transforme le texte en son. */
importScripts('ort/ort.wasm.min.js');
const CACHE = 'voix-1', HOSTS = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/'];
const A = '@3sln/donki-lle-voice-multi@0.1.1/c/', B = '@3sln/donki-lle-voice-multi-2@0.1.1/c/', C = '@3sln/donki-lle-voice-multi-3@0.1.1/c/';
const parts = (p, ...n) => n.map(i => `${p}00${i}.js`);
/* nom : [octets, empreinte SHA-256, morceaux]. Versions figées : un fichier modifié est refusé. */
const FILES = {
  'voice.bin': [517168, '67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8', parts(C, 3)],
  'unicode_indexer.bin': [262144, '8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30', parts(C, 2)],
  'duration_predictor.onnx': [3700147, 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db', parts(A, 0)],
  'runtime.wasm': [14848852, '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d', ['onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm']],
  'vocoder.onnx': [25991073, 'e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152', [...parts(B, 6, 7), ...parts(C, 0)]],
  'text_encoder.onnx': [36416150, 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff', parts(A, 1, 2, 3, 4)],
  'vector_estimator.onnx': [78400833, '20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd', [...parts(A, 5, 6, 7), ...parts(B, 0, 1, 2, 3, 4, 5)]]
};
const total = Object.values(FILES).reduce((a, f) => a + f[0], 0);
let done = 0, told = 0;
const progress = n => { done += n; const p = Math.min(1, done / total); if (p - told > .004 || p === 1) { told = p; postMessage({ progress: p }); } };

async function part(path) {
  const b64 = path.endsWith('.js'), k = b64 ? .75 : 1;
  for (let go = 0; ; go++) {
    let got = 0;
    try {
      const r = await fetch(HOSTS[go % HOSTS.length] + path); if (!r.ok) throw Error('HTTP ' + r.status);
      const rd = r.body.getReader(), bits = [];
      for (;;) { const { done: end, value } = await rd.read(); if (end) break; bits.push(value); got += value.length * k; progress(value.length * k); }
      const blob = new Blob(bits); if (!b64) return new Uint8Array(await blob.arrayBuffer());
      const t = await blob.text(), s = atob(t.slice(t.indexOf('"') + 1, t.lastIndexOf('"'))), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return u;
    } catch (e) { progress(-got); if (go >= 3) throw e; await new Promise(r => setTimeout(r, 700 * (go + 1))); }
  }
}
async function file(name) {
  const [size, sha, list] = FILES[name], key = '/voix/' + name, c = await caches.open(CACHE), hit = await c.match(key);
  if (hit) { const u = new Uint8Array(await hit.arrayBuffer()); if (u.length === size) { progress(size); return u; } }
  const out = new Uint8Array(size), at = done;
  const got = new Array(list.length); let next = 0;
  await Promise.all([0, 1, 2].map(async () => { while (next < list.length) { const i = next++; got[i] = await part(list[i]); } }));
  let o = 0; for (const u of got) { if (o + u.length > size) throw Error('taille'); out.set(u, o); o += u.length; }
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', out))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (h !== sha) throw Error('fichier abîmé : ' + name);
  done = at + size;
  await c.put(key, new Response(out)).catch(() => {});                       // sans place, la voix marche mais sera retéléchargée
  return out;
}

const S = {}; let styles, index, dims;
async function load() {
  const v = await file('voice.bin'), x = await file('unicode_indexer.bin');
  dims = [...new BigInt64Array(v.buffer, 0, 6)].map(Number); styles = new Float32Array(v.buffer, 48); index = new Int32Array(x.buffer);
  const e = ort.env.wasm; e.wasmBinary = (await file('runtime.wasm')).buffer;
  e.wasmPaths = { mjs: new URL('ort/ort-wasm-simd-threaded.mjs', location.href).href };
  e.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
  for (const n of ['duration_predictor', 'text_encoder', 'vocoder', 'vector_estimator'])
    S[n] = await ort.InferenceSession.create(await file(n + '.onnx'), { executionProviders: ['wasm'] });
  return e.numThreads;
}
const F = (d, s) => new ort.Tensor('float32', d, s);
async function say({ text, lang, voice, speed, steps }) {
  const ids = [];
  for (const c of `<${lang}>${text.normalize('NFKD')}</${lang}>`) { const i = index[c.charCodeAt(0)]; if (i >= 0) ids.push(BigInt(i)); }
  const n = ids.length, [N, a, b, , c, d] = dims, one = F(new Float32Array(n).fill(1), [1, 1, n]), ti = new ort.Tensor('int64', BigInt64Array.from(ids), [1, n]);
  const ttl = F(styles.slice(voice * a * b, (voice + 1) * a * b), [1, a, b]), off = N * a * b + voice * c * d, dp = F(styles.slice(off, off + c * d), [1, c, d]);
  const dur = (await S.duration_predictor.run({ text_ids: ti, style_dp: dp, text_mask: one })).duration.data[0] / speed;
  const emb = (await S.text_encoder.run({ text_ids: ti, style_ttl: ttl, text_mask: one })).text_emb;
  const L = Math.max(1, Math.ceil(dur * 44100 / 3072)), mask = F(new Float32Array(L).fill(1), [1, 1, L]);
  let z = new Float32Array(144 * L); for (let i = 0; i < z.length; i++) z[i] = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  for (let s = 0; s < steps; s++) z = (await S.vector_estimator.run({ noisy_latent: F(z, [1, 144, L]), text_emb: emb, style_ttl: ttl, text_mask: one, latent_mask: mask, total_step: F(Float32Array.of(steps), [1]), current_step: F(Float32Array.of(s), [1]) })).denoised_latent.data;
  const w = (await S.vocoder.run({ latent: F(z, [1, 144, L]) })).wav_tts.data; let i = 0, j = Math.min(w.length, Math.floor(dur * 44100));
  while (i < j && Math.abs(w[i]) < .008) i++; while (j > i && Math.abs(w[j - 1]) < .008) j--;                  // blancs du début et de la fin
  const pcm = w.slice(Math.max(0, i - 1300), Math.min(w.length, j + 2600));
  for (let k = 0; k < 400 && k < pcm.length; k++) { pcm[k] *= k / 400; pcm[pcm.length - 1 - k] *= k / 400; }
  return pcm;
}
onmessage = async ({ data: m }) => {
  try {
    if (m.load) return postMessage({ ready: true, threads: await load() });
    const t = performance.now(), pcm = await say(m); postMessage({ id: m.id, pcm, ms: performance.now() - t }, [pcm.buffer]);
  } catch (e) { postMessage({ id: m.id, error: String(e && e.message || e) }); }
};
