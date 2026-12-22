/* Prépare les PDF de la page « Annales des IPhO » : chaque énoncé et chaque corrigé est imprimé une fois, bloc par bloc,
   dans annales/<épreuve>-<année>.pdf ; annales.js assemble ensuite les blocs choisis en un seul document, dans le navigateur.
   Usage : node gen.js [test-2026 …]  (dépendances : playwright, mathjax@3, @fontsource/newsreader, @fontsource/ibm-plex-sans ; puis compress.py) */
const fs = require('fs'), path = require('path'), http = require('http');
const {chromium} = require('playwright');
const ROOT = path.resolve(__dirname, '../..'), NM = process.env.ANN_MODULES || path.join(__dirname, 'node_modules');
const D = JSON.parse(fs.readFileSync(ROOT + '/data/questions.json')), A = JSON.parse(fs.readFileSync(ROOT + '/data/annales.json')), M = {};
JSON.parse(fs.readFileSync(ROOT + '/data/methods.json')).forEach(m => M[m.id] = m.title);
const Q = {}, G = {}, BG = {}; D.groups.forEach(g => { G[g.id] = g; BG[g.id] = []; }); D.questions.forEach(q => { Q[q.id] = q; if (BG[q.group]) BG[q.group].push(q); });
const esc = s => String(s).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c]));
const fmt = v => { const a = Math.abs(v); if (a && (a >= 1e5 || a < 1e-3)){ const [m, e] = v.toExponential(2).split('e'); return `\\(${m.replace('.', '{,}')}\\times10^{${+e}}\\)`; } return String(+v.toPrecision(4)).replace('.', ','); };
const fig = f => `<figure><img src="/site/img/q/${encodeURIComponent(f.file)}">${f.caption ? `<figcaption>${f.caption}</figcaption>` : ''}</figure>`;
const plain = s => s.replace(/\\\(|\\\)/g, '').replace(/\\d?frac/g, '').replace(/\\[a-zA-Z]+/g, 'x').replace(/[{}\\]/g, '');
const num = s => esc(String(s || '').replace(/\.$/, ''));
function enonce(q){
  let h = `<div class="stmt">${q.statement}</div>` + (q.figures || []).map(fig).join('');
  if (q.type === 'qcm') h += `<div class="opts${q.options.every(o => plain(o.text).length < 44) ? ' two' : ''}">` + q.options.map(o => `<div><b>${o.key}.</b><span>${o.text}</span></div>`).join('') + '</div>';
  return h;
}
// « τ_e ≈ R*C » écrit sans LaTeX : vrais indices
const sub = s => s.split(/(\\\(.*?\\\))/).map((t, i) => i % 2 ? t : t.replace(/_\{?([\wα-ωΩΔ★⋆]+)\}?/g, '<sub>$1</sub>')).join('');
function rep(q){
  if (q.type === 'open') return q.expected || '';
  if (q.type === 'num') return q.answer.display ? sub(q.answer.display) : fmt(q.answer.value) + (q.answer.unit ? ' ' + sub(q.answer.unit) : '');
  return q.correct.map(k => `(${k})`).join(' et ');
}
function corrige(q){
  const [a, x, note] = A.bref[q.id], ms = (q.methods || []).map(m => M[m]).filter(Boolean).slice(0, 2);
  return (q.type === 'qcm' && !q.group ? '' : `<div class="rep">${rep(q)}</div>`)
    + `<div class="ast"><b>Astuce</b>${a}${ms.length ? `<span class="mt">Méthode${ms.length > 1 ? 's' : ''} : ${ms.map(esc).join(' ; ')}</span>` : ''}</div><div class="exp">${x}</div>${note ? `<div class="note">${note}</div>` : ''}`;
}
const CSS = fs.readFileSync(__dirname + '/bloc.css', 'utf8');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff'};
let HTML = '';
const srv = http.createServer((r, s) => { const u = decodeURIComponent(r.url.split('?')[0]);
  if (u === '/doc.html'){ s.setHeader('content-type', 'text/html; charset=utf-8'); return s.end(HTML); }
  const f = u.startsWith('/site/') ? ROOT + u.slice(5) : u.startsWith('/img/') ? ROOT + u : NM + u.slice(3); fs.readFile(f, (e, b) => { if (e){ s.statusCode = 404; return s.end(); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(b); }); });
// espaces insécables de la ponctuation française, hors formules et balises
const nb = h => h.split(/(\\\(.*?\\\)|\\\[.*?\\\]|<[^>]*>)/s).map((t, i) => i % 2 ? t : t.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')).join('')
  .replace(/(\(?)(\\\((?:(?!\\\)).)*\\\))([.,)…]+|\u00a0[;:!?])/gs, '<span class="nw">$1$2$3</span>');
const doc = blocks => `<!doctype html><meta charset="utf-8"><style>${CSS}</style><script>window.MathJax={tex:{inlineMath:[['\\\\(','\\\\)']],displayMath:[['\\\\[','\\\\]']]},chtml:{fontURL:'/nm/mathjax/es5/output/chtml/fonts/woff-v2'},options:{enableMenu:false},startup:{typeset:false}}</script><script src="/nm/mathjax/es5/tex-chtml.js"></script><body>${blocks.map(b => `<section class="${b.c}">${nb(b.h)}</section>`).join('')}`;
function pack(ep, y){
  const B = [], items = {}, put = (c, h) => B.push({c, h}) - 1, src = ep === 'int' ? 'IPhO internationale ' + y : 'IPhO ' + y;
  for (const it of A[ep][y]){
    if (it.p === 'qcm'){
      const q = Q[it.q], o = {hT: put('ey', `${src} · QCM ${it.n}`), e: [put('qcm', enonce(q))], kT: put('ey k', `${src} · QCM ${it.n} <span>réponse ${rep(q)}</span>`), c: [put('cor', corrige(q))]};
      if (it.nc){ o.hC = put('ey', `${src} · QCM ${it.nc}`); o.kC = put('ey k', `${src} · QCM ${it.nc} <span>réponse ${rep(q)}</span>`); }
      items[it.q] = o; continue;
    }
    const lab = l => `${src}${it.city ? ` (${it.city})` : ''} · ${esc(l)}${it.part ? ` (${esc(it.part)})` : ''}`, o = {hT: put('hd', `<p class="eyb">${lab(it.lab)}</p><h2>${esc(it.t)}</h2>`), kT: put('hd k', `<p class="eyb">${lab(it.lab)}</p><h2>${esc(it.t)}</h2>`), e: [], c: []};
    if (it.labC){ o.hC = put('hd', `<p class="eyb">${lab(it.labC)}</p><h2>${esc(it.t)}</h2>`); o.kC = put('hd k', `<p class="eyb">${lab(it.labC)}</p><h2>${esc(it.t)}</h2>`); }
    for (const gid of it.g){
      const g = G[gid];
      if (it.g.length > 1) o.e.push(put('sub', esc(g.title)));
      o.e.push(put('intro split', g.intro.replace(/, voir le chapitre « [^»]+ »/g, ''))); (g.figures || []).forEach(f => o.e.push(put(it.p === 'ouvert' ? 'fig doc' : 'fig', fig(f))));
      for (const q of BG[gid]){
        o.e.push(put('qu', `<div class="n">${num(q.num)}</div><div>${enonce(q)}</div>`));
        o.c.push(put('cor qu', `<div class="n">${num(q.num)}</div><div>${corrige(q)}</div>`));
      }
    }
    items[it.g[0]] = o;
  }
  return {B, items};
}
function commun(){
  const B = [], items = {}, put = (k, c, h) => { items[k] = B.push({c, h}) - 1; };
  put('hC', 'hf in', 'Annales des IPhO · test de présélection CPGE'); put('hT', 'hf in', 'Annales des IPhO · test de présélection terminale'); put('hI', 'hf in', 'Annales des IPhO · épreuve internationale'); put('h', 'hf in', 'Annales des IPhO');
  put('src', 'hf in', 'Énoncés : Sciences à l’École et comités des IPhO · physique-ipho.vercel.app');
  put('cor', 'big', 'Corrigés<small>L’essentiel de chaque réponse, avec l’astuce ou la méthode à retenir.</small>');
  for (let n = 1; n <= 60; n++) put('e' + n, 'hf in', `${n} exercice${n > 1 ? 's' : ''}`);
  for (let n = 1; n <= 200; n++) put('q' + n, 'hf in', `${n} QCM`);
  put('et', 'hf in', '&nbsp;et&nbsp;');
  for (let n = 1; n <= 250; n++) put('p' + n, 'hf in', String(n));
  return {B, items};
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const port = srv.address().port, only = process.argv.slice(2), man = fs.existsSync(ROOT + '/annales/blocs.json') && only.length ? JSON.parse(fs.readFileSync(ROOT + '/annales/blocs.json')) : {};
  fs.mkdirSync(ROOT + '/annales', {recursive: true});
  const br = await chromium.launch(), names = ['commun', ...Object.keys(A.test).map(y => 'test-' + y), ...Object.keys(A.int).map(y => 'int-' + y)].filter(n => !only.length || only.includes(n));
  for (const n of names){
    const P = n === 'commun' ? commun() : pack(...n.split('-')); HTML = doc(P.B);
    const pg = await br.newPage({viewport: {width: 643, height: 900}}); const bad = []; pg.on('requestfailed', r => bad.push(r.url())); pg.on('response', r => { if (r.status() >= 400) bad.push(r.url()); }); pg.on('pageerror', e => bad.push(String(e)));
    await pg.goto(`http://localhost:${port}/doc.html`); await pg.emulateMedia({media: 'print'});
    const map = await pg.evaluate(async () => {
      await MathJax.startup.promise; await MathJax.typesetPromise(); await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
      document.querySelectorAll('figure img').forEach(i => { const doc = !!i.closest('.doc'), haut = i.naturalHeight > 1.05 * i.naturalWidth, mm = Math.max(38, Math.min(doc ? 160 : 125, i.naturalWidth * (doc ? .16 : .125))), h = doc ? 205 : i.closest('.qcm,.qu') ? (haut ? 84 : 62) : haut ? 100 : 88; const w = Math.min(mm, h * i.naturalWidth / i.naturalHeight); i.style.width = w + 'mm'; });
      // une formule plus large que sa colonne est réduite juste ce qu’il faut
      document.querySelectorAll('mjx-container').forEach(c => { const s = c.closest('section').getBoundingClientRect(), l = c.closest('.exp,.ast,.rep,.stmt,p,td,section').getBoundingClientRect(), r = c.getBoundingClientRect(); if (r.right > s.right + 1) c.style.fontSize = Math.floor(97 * (s.right - Math.min(l.left + 8, r.left)) / r.width) + '%'; });
      // introductions : un bloc par paragraphe, pour pouvoir changer de page entre deux
      document.querySelectorAll('section').forEach((s, i) => s.dataset.i = i);
      document.querySelectorAll('section.split').forEach(s => { const k = [...s.childNodes].filter(x => x.nodeType === 1 || x.textContent.trim()); let last = s; k.forEach((x, j) => { if (!j) return; const t = document.createElement('section'); t.className = 'intro'; t.dataset.i = s.dataset.i; t.appendChild(x); last.after(t); last = t; }); });
      const m = {}; const S = [...document.querySelectorAll('section')]; S.forEach((s, p) => { const r = s.getBoundingClientRect(); (m[s.dataset.i] = m[s.dataset.i] || []).push([p, Math.ceil(r.height * 7.5) / 10, Math.ceil(r.width * 7.5) / 10, s.className === 'sub' ? 1 : 0]); });
      const over = []; document.querySelectorAll('mjx-container').forEach(c => { const s = c.closest('section').getBoundingClientRect(), r = c.getBoundingClientRect(); if (r.right > s.right + 1) over.push(Math.round(r.right - s.right) + ' ' + c.closest('section').textContent.slice(0, 60)); });
      return {m, n: S.length, over, err: [...document.querySelectorAll('[data-mml-node=merror]')].map(e => e.closest('section').textContent.slice(0, 80))};
    });
    const buf = await pg.pdf({preferCSSPageSize: true, printBackground: true}); fs.writeFileSync(`${ROOT}/annales/${n}.pdf`, buf); await pg.close();
    const f = k => map.m[k], tall = Object.values(map.m).flat().filter(b => b[1] > 706), out = {};
    for (const [k, v] of Object.entries(P.items)) out[k] = typeof v === 'number' ? f(v)[0] : Object.fromEntries(Object.entries(v).map(([a, b]) => [a, Array.isArray(b) ? b.flatMap(f).map(z => z[3] ? [z[0], z[1], 1] : z.slice(0, 2)) : f(b)[0].slice(0, 2)]));
    man[n] = out; console.log(n, map.n, 'blocs', Math.round(buf.length / 1024) + ' Ko', tall.length ? 'TROP HAUT ' + JSON.stringify(tall) : '', map.over.length ? 'DÉBORDE ' + map.over.join(' | ') : '', map.err.length ? 'ERREUR ' + map.err : '', bad.join(' '));
  }
  fs.writeFileSync(ROOT + '/annales/blocs.json', JSON.stringify(man)); await br.close(); srv.close();
})();
