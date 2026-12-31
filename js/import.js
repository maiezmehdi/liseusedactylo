/* Import de livres : EPUB, TXT, Markdown. Tout se passe sur l'appareil. */
window.App = window.App || {};
App.importer = (() => {
  const MAX = 30000;                                       // au-delà, un chapitre est coupé pour rester fluide
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const tags = (d, n) => [...d.getElementsByTagNameNS('*', n)];

  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), files = new Map();
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('Ce fichier EPUB est illisible.');
    let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n--;) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
      files.set(name, { m: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return {
      has: n => files.has(n),
      async text(n) {
        const f = files.get(n); if (!f) return null;
        const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = u.subarray(s, s + f.size);
        if (!f.m) return new TextDecoder().decode(raw);
        if (typeof DecompressionStream === 'undefined') throw Error('Ce navigateur est trop ancien pour ouvrir un EPUB. Mettez-le à jour, ou importez un fichier TXT.');
        return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
    };
  }
  const resolve = (base, href) => {
    const out = base.split('/').slice(0, -1);
    let h = href.split('#')[0]; try { h = decodeURIComponent(h); } catch (e) {}
    h.split('/').forEach(x => x === '..' ? out.pop() : x !== '.' && x && out.push(x));
    return out.join('/');
  };
  const BLOCK = /^(p|h[1-6]|li|blockquote|div|section|article|pre|dt|dd|td|figcaption|header|footer|aside|ul|ol|table|tr|body|tbody|main|dl)$/;
  function blocks(body) {
    const out = []; let buf = '';
    const flush = tag => { const t = buf.replace(/[ \t\r\f]+/g, ' ').replace(/ ?\n ?/g, '\n').trim(); buf = ''; if (t) out.push([tag, t]); };
    (function walk(n, tag) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) buf += c.data.replace(/\s+/g, ' ');
        else if (c.nodeType === 1) {
          const name = c.localName.toLowerCase();
          if (/^(script|style|head|svg|nav)$/.test(name)) continue;
          if (name === 'br') buf += '\n';
          else if (name === 'hr') { flush(tag); out.push(['p', '⁂']); }
          else if (BLOCK.test(name)) { flush(tag); const t = /^h[1-6]$/.test(name) ? 'h' : name === 'blockquote' ? 'q' : tag === 'q' ? 'q' : 'p'; walk(c, t); flush(t); }
          else walk(c, tag);
        }
      }
    })(body, 'p');
    flush('p');
    return out;
  }
  function split(chapters) {
    const out = [];
    for (const c of chapters) {
      let part = [], n = 0, k = 1;
      const push = () => { if (part.length) out.push({ title: k > 1 ? `${c.title} (${k})` : c.title, blocks: part }); part = []; n = 0; k++; };
      for (const b of c.blocks) { part.push(b); n += b[1].length; if (n > MAX) push(); }
      push();
    }
    return out;
  }

  async function epub(buf, name) {
    const z = await unzip(buf), cont = await z.text('META-INF/container.xml');
    if (!cont) throw Error('Ce fichier n’est pas un EPUB valide.');
    const opfPath = tags(xml(cont), 'rootfile')[0]?.getAttribute('full-path'), opfText = opfPath && await z.text(opfPath);
    if (!opfText) throw Error('Ce fichier n’est pas un EPUB valide.');
    const opf = xml(opfText), meta = n => tags(opf, n)[0]?.textContent.trim() || '';
    const items = new Map(tags(opf, 'item').map(i => [i.getAttribute('id'), i])), names = new Map();
    const nav = [...items.values()].find(i => /\bnav\b/.test(i.getAttribute('properties') || '')), ncx = [...items.values()].find(i => /ncx/.test(i.getAttribute('media-type') || ''));
    const add = (base, href, t) => { const k = resolve(base, href); t = (t || '').replace(/\s+/g, ' ').trim(); if (t && !names.has(k)) names.set(k, t); };
    try {
      if (nav) { const p = resolve(opfPath, nav.getAttribute('href')), d = new DOMParser().parseFromString(await z.text(p), 'text/html'); d.querySelectorAll('nav a[href]').forEach(a => add(p, a.getAttribute('href'), a.textContent)); }
      if (ncx && !names.size) { const p = resolve(opfPath, ncx.getAttribute('href')), d = xml(await z.text(p)); tags(d, 'navPoint').forEach(n => add(p, tags(n, 'content')[0].getAttribute('src'), tags(n, 'text')[0].textContent)); }
    } catch (e) {}
    const chapters = [];
    for (const r of tags(opf, 'itemref')) {
      const it = items.get(r.getAttribute('idref')); if (!it || it === nav) continue;
      const p = resolve(opfPath, it.getAttribute('href')), t = await z.text(p).catch(e => { if (/navigateur/.test(e.message)) throw e; return null; });
      if (!t) continue;
      const html = t.replace(/<(title|script|style|a|span|p|div)\b([^>]*)\/>/gi, '<$1$2></$1>');       // balises XHTML auto-fermées
      const b = blocks(new DOMParser().parseFromString(html, 'text/html').body);
      if (!b.length) continue;
      const title = names.get(p) || b.find(x => x[0] === 'h')?.[1].replace(/\n/g, ' ');
      if (!title && chapters.length && b.length) chapters[chapters.length - 1].blocks.push(...b);
      else chapters.push({ title: (title || 'Début').slice(0, 90), blocks: b });
    }
    if (!chapters.length) throw Error(z.has('META-INF/encryption.xml') ? 'Ce livre est protégé par un verrou numérique (DRM) : il ne peut pas être ouvert ici.' : 'Aucun texte trouvé dans ce livre.');
    return { title: meta('title') || name, author: meta('creator'), lang: meta('language') || 'fr', chapters: split(chapters) };
  }

  function text(s, name, md) {
    s = s.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    const lines = s.split('\n').filter(l => l.trim()), long = lines.filter(l => l.length > 85).length / (lines.length || 1);
    const avg = lines.reduce((a, l) => a + l.length, 0) / (lines.length || 1);
    const paras = long > .15 && !md ? s.split(/\n+/) : s.split(/\n\s*\n/);       // un paragraphe par ligne, ou séparés par un blanc
    const head = /^(chapitre|chapter|livre|book|partie|part|acte|prologue|épilogue|epilogue|préface)\b.{0,60}$|^[IVXLC]{1,7}\.?$/i;
    const chapters = [{ title: name, blocks: [] }];
    for (let p of paras) {
      p = p.replace(/^\n+|\s+$/g, ''); if (!p.trim()) continue;
      const h = md && p.match(/^#{1,6}\s+(.+)/);
      if (h || (head.test(p.trim()) && !p.trim().includes('\n'))) {
        const t = (h ? h[1] : p).trim(), l = chapters[chapters.length - 1];
        if (l.blocks.length) chapters.push({ title: t, blocks: [['h', t]] }); else { l.title = t; l.blocks.push(['h', t]); }
        const rest = h && p.slice(h[0].length).trim(); if (rest) chapters[chapters.length - 1].blocks.push(['p', rest.replace(/\s*\n\s*/g, ' ')]);
        continue;
      }
      if (md) p = p.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|\*|`)(\S(?:[^\n]*?\S)?)\1/g, '$2');
      p = avg < 48 ? p.trim() : p.trim().replace(/\s*\n\s*/g, ' ');               // lignes courtes : on garde les vers
      if (p) chapters[chapters.length - 1].blocks.push(['p', p]);
    }
    const c = split(chapters.filter(c => c.blocks.length));
    if (!c.length) throw Error('Ce fichier est vide.');
    return { title: name, author: '', lang: 'fr', chapters: c };
  }

  async function file(f) {
    const ext = (f.name.match(/\.(\w+)$/) || [])[1]?.toLowerCase(), name = f.name.replace(/\.\w+$/, '').replace(/_/g, ' ');
    if (!/^(epub|txt|md|markdown|text)$/.test(ext || '')) throw Error('Formats acceptés : EPUB, TXT et Markdown.');
    const buf = await f.arrayBuffer();
    let b;
    if (ext === 'epub') b = await epub(buf, name);
    else {
      let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { s = new TextDecoder('windows-1252').decode(buf); }
      b = text(s, name, /^m/.test(ext));
    }
    return Object.assign(b, { id: App.store.uid(), ts: Date.now() });
  }
  return { file };
})();
