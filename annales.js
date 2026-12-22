/* Page « Annales des IPhO » (#annales) : une année, un ou plusieurs exercices, un clic.
   - données : data/annales.json (années, exercices, corrigés concis « bref » : [astuce, texte]) ;
   - PDF : annales/<épreuve>-<année>.pdf contient chaque énoncé et chaque corrigé, bloc par bloc, positions dans annales/blocs.json
     (préparés par outils/annales) ; le document demandé est assemblé ici, dans le navigateur, avec vendor/pdf-lib.min.js ;
   - en ligne : #annales/en-ligne, avec les mêmes questions interactives que le reste du site. */
(() => {
const HOOKS = window.HOOKS = window.HOOKS || {};
const KEY = 'olymp-annales', ONLINE = 'en-ligne';
let AN = null, S = null, msg = '';
const load = async () => AN || (AN = await getJSON('data/annales.json', {test: {}, int: {}, bref: {}}));
const state = () => S || (S = Object.assign({ep: 'test', y: 0, cor: false, sel: []}, store(KEY) || {}));
const save = () => store(KEY, S);
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const pl = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const idOf = e => e.p === 'qcm' ? e.q : e.g[0];
const numOf = e => LEVEL === 'C' && e.nc ? e.nc : e.n;
const labOf = e => (LEVEL === 'C' && e.labC ? e.labC : e.lab) + (e.part ? ' · ' + e.part : '');
const list = (ep, y) => ((AN[ep] || {})[y] || []).filter(e => e.lv.includes(LEVEL)).sort((a, b) => a.p === 'qcm' && b.p === 'qcm' ? numOf(a) - numOf(b) : 0);
const years = ep => Object.keys(AN[ep] || {}).map(Number).filter(y => list(ep, y).length).sort((a, b) => b - a);
const keyOf = (ep, y, e) => ep + '|' + y + '|' + idOf(e);
/* sélection rangée : année la plus récente d’abord, puis l’ordre du sujet */
function picked(keys = S.sel){
  const out = [], set = new Set(keys);
  ['test', 'int'].forEach(ep => Object.keys(AN[ep]).sort((a, b) => b - a).forEach(y => {
    const L = AN[ep][y].map((e, i) => ({ep, y: +y, e, i, key: keyOf(ep, y, e)})).filter(x => set.has(x.key));
    L.sort((a, b) => (a.e.p === 'qcm') - (b.e.p === 'qcm') || (a.e.p === 'qcm' ? numOf(a.e) - numOf(b.e) : a.i - b.i)); out.push(...L); }));
  return out;
}
const qidsOf = (P, data) => P.flatMap(x => x.e.p === 'qcm' ? [x.e.q] : x.e.g.flatMap(g => (data.byGroup[g] || []).map(q => q.id)));
function countTxt(P){ const q = P.filter(x => x.e.p === 'qcm').length, n = P.length - q; return [n ? pl(n, 'exercice') : '', q ? q + ' QCM' : ''].filter(Boolean).join(' et ') || 'Rien de coché'; }

/* ---------- page de choix ---------- */
async function showAnnales(anchor){
  view.className = 'page an'; view.dataset.page = '';
  if (!AN || !DATA) view.innerHTML = '<p class="loading">Chargement…</p>';
  await load(); const data = await loadData(); if (!location.hash.startsWith('#annales')) return;
  const st = state(); msg = ''; st.sel = st.sel.filter(k => picked([k]).length);
  if (anchor === ONLINE) return showOnline(data);
  const m = /^(int-)?(\d{4})$/.exec(anchor || ''); if (m){ st.ep = m[1] ? 'int' : 'test'; st.y = +m[2]; }
  view.innerHTML = `<p class="eyebrow">S’entraîner</p><h1>Annales des IPhO</h1><p class="subtitle">Choisissez une année, cochez un ou plusieurs exercices, récupérez-les en PDF ou faites-les en ligne.</p><div class="an-body"></div>`;
  draw(data); window.scrollTo(0, 0);
  const me = HOOKS.me ? await HOOKS.me() : null; if (me && me.role === 'admin'){ st.prof = true; draw(data); } else st.prof = false;
}
function draw(data){
  const box = view.querySelector('.an-body'); if (!box) return;
  const st = S, ys = years(st.ep); if (!ys.includes(st.y)) st.y = ys[0]; save();
  const foc = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.f : null, yx = box.querySelector('.an-years') ? box.querySelector('.an-years').scrollLeft : null;
  const L = list(st.ep, st.y), ex = L.filter(e => e.p !== 'qcm'), qc = L.filter(e => e.p === 'qcm'), sel = new Set(st.sel), on = e => sel.has(keyOf(st.ep, st.y, e)), all = A => A.length > 0 && A.every(on);
  const nby = y => st.sel.filter(k => k.startsWith(st.ep + '|' + y + '|')).length, P = picked(), cnt = countTxt(P);
  const sub = st.ep === 'int' ? `${ex[0].city} · épreuve théorique` : `${st.y < 2015 ? 'Sujet commun terminale et CPGE' : 'Sujet ' + (LEVEL === 'C' ? 'CPGE' : 'terminale')} · ${ex.length} exercices et problèmes, ${qc.length} QCM`;
  const groups = {}; P.forEach(x => { const g = groups[x.ep + x.y] = groups[x.ep + x.y] || {y: x.y, int: x.ep === 'int', ex: [], q: []}; x.e.p === 'qcm' ? g.q.push(numOf(x.e)) : g.ex.push(x.e.t); });
  const pill = (f, lab, A) => `<button type="button" class="an-pill" data-f="${f}" aria-pressed="${all(A)}">${lab}</button>`;
  const cor = n => `<label><input type="radio" name="an-cor${n}" data-f="cor0" ${st.cor ? '' : 'checked'}>Énoncés seuls</label><label><input type="radio" name="an-cor${n}" data-f="cor1" ${st.cor ? 'checked' : ''}>Énoncés, puis corrigés à la fin</label>`;
  const dis = P.length ? '' : 'disabled';
  box.innerHTML = `
  <div class="an-tabs" role="group" aria-label="Épreuve"><button type="button" data-f="ep-test" aria-pressed="${st.ep === 'test'}">Test de présélection</button><button type="button" data-f="ep-int" aria-pressed="${st.ep === 'int'}">Épreuve internationale</button></div>
  <div class="an-years" role="group" aria-label="Année">${ys.map(y => `<button type="button" class="yr" data-f="y-${y}" aria-pressed="${y === st.y}" aria-label="${y}${nby(y) ? ', ' + nby(y) + ' dans la sélection' : ''}">${y}${nby(y) ? `<b>${nby(y)}</b>` : ''}</button>`).join('')}</div>
  <div class="an-cols"><section>
    <div class="an-year"><h2>${st.y}</h2><p>${esc(sub)}</p></div>
    ${st.ep === 'int' ? '<p class="an-note">Seules les parties transcrites sur le site sont proposées, pas les sujets complets.</p>' : ''}
    <div class="an-pills" role="group" aria-label="Sélection rapide">${pill('all', 'Toute l’année', L)}${qc.length ? pill('ex', 'Exercices et problèmes', ex) + pill('qcm', 'QCM', qc) : ''}</div>
    <h3>Exercices et problèmes</h3>
    <div class="an-ex">${ex.map(e => `<div class="row${on(e) ? ' sel' : ''}"><label><input type="checkbox" data-f="t-${esc(idOf(e))}" ${on(e) ? 'checked' : ''}><span class="b"><span class="l">${esc(labOf(e))}</span><span class="t">${esc(e.t)}</span><span class="m">${esc(e.c.map(c => CHAPTERS[c] ? CHAPTERS[c].title : c).join(', '))} · ${pl(e.nq, 'question')}</span></span></label><button type="button" class="ic" data-f="one-${esc(idOf(e))}" aria-label="Récupérer « ${esc(e.t)} » en PDF" title="Récupérer en PDF"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v9.5M6 9l4 4 4-4M4 16.5h12"/></svg></button></div>`).join('')}</div>
    ${qc.length ? `<h3>QCM</h3><div class="an-qc">${qc.map(e => `<div class="qr${on(e) ? ' sel' : ''}"><label><input type="checkbox" data-f="t-${esc(e.q)}" ${on(e) ? 'checked' : ''}><span class="n">${numOf(e)}</span><span class="t">${esc(cap((data.qById[e.q] || {}).sub || 'Question ' + numOf(e)))}</span><span class="c">${esc(CHAPTERS[e.c[0]] ? CHAPTERS[e.c[0]].title : '')}</span></label></div>`).join('')}</div>` : ''}
  </section>
  <aside class="an-panel" aria-label="Votre sélection">
    <div class="h"><h2>Votre sélection</h2>${P.length ? '<button type="button" class="lk" data-f="clear">Tout retirer</button>' : ''}</div>
    ${P.length ? `<p class="s">${cnt}</p>` : '<p class="s">Rien de coché pour l’instant. La sélection reste en place quand vous changez d’année.</p>'}
    ${Object.values(groups).map(g => `<div class="g"><span>${g.y}${g.int ? '<small>int.</small>' : ''}</span><div>${g.ex.map(t => `<span>${esc(t)}</span>`).join('')}${g.q.length ? `<span>QCM ${g.q.join(', ')}</span>` : ''}</div></div>`).join('')}
    <fieldset><legend>Contenu du PDF</legend>${cor(1)}</fieldset>
    <div class="a"><button type="button" class="go" data-f="pdf" ${dis}>Récupérer en PDF</button><button type="button" class="go sec" data-f="online" ${dis}>Faire en ligne</button></div>
    ${st.prof ? `<div class="p"><h4>Professeur</h4><button type="button" class="go sec" data-f="serie" ${dis}>Créer une série</button></div>` : ''}
    <p class="msg" aria-live="polite">${esc(msg)}</p>
  </aside></div>
  <div class="an-bar"><div class="c"><strong>${cnt}</strong>${P.length ? '<button type="button" class="lk" data-f="clear">Tout retirer</button>' : ''}<label><input type="checkbox" data-f="flip" ${st.cor ? 'checked' : ''}>Avec corrigés</label></div><div class="a"><button type="button" class="go" data-f="pdf" ${dis}>Récupérer en PDF</button><button type="button" class="go sec" data-f="online" ${dis}>Faire en ligne</button></div><p class="msg" aria-live="polite">${esc(msg)}</p></div>`;
  const yb = box.querySelector('.an-years'), cur = yb.querySelector('[aria-pressed=true]'); if (yx !== null) yb.scrollLeft = yx; else if (cur) yb.scrollLeft = cur.offsetLeft - yb.clientWidth / 2;
  if (foc){ const f = box.querySelector(`[data-f="${CSS.escape(foc)}"]`); if (f) f.focus({preventScroll: true}); }
  box.onclick = ev => { const b = ev.target.closest('[data-f]'); if (b) act(b.dataset.f, data, {L, ex, qc}); };
}
const say = (t, data) => { msg = t; if (data) draw(data); else view.querySelectorAll('.msg').forEach(m => m.textContent = t); };
function flip(A){ const K = A.map(e => keyOf(S.ep, S.y, e)), all = K.every(k => S.sel.includes(k)); S.sel = S.sel.filter(k => !K.includes(k)); if (!all) S.sel.push(...K); }
function act(f, data, {L, ex, qc}){
  msg = '';
  if (f === 'ep-test' || f === 'ep-int') S.ep = f.slice(3);
  else if (f.startsWith('y-')) S.y = +f.slice(2);
  else if (f === 'all') flip(L); else if (f === 'ex') flip(ex); else if (f === 'qcm') flip(qc);
  else if (f.startsWith('t-')) flip(L.filter(e => idOf(e) === f.slice(2)));
  else if (f === 'clear') S.sel = [];
  else if (f === 'cor0' || f === 'cor1') S.cor = f === 'cor1'; else if (f === 'flip') S.cor = !S.cor;
  else if (f.startsWith('one-')) return download(picked(L.filter(e => idOf(e) === f.slice(4)).map(e => keyOf(S.ep, S.y, e))));
  else if (f === 'pdf') return download(picked());
  else if (f === 'online'){ location.hash = '#annales/' + ONLINE; return; }
  else if (f === 'serie'){ const q = qidsOf(picked(), data); if (q.length > 200) return say(`Une série contient 200 questions au plus ; cette sélection en compte ${q.length}.`, data);
    try { sessionStorage.setItem('olymp-serie-pre', JSON.stringify(q)); } catch(e){} location.hash = '#admin/serie-new'; return; }
  if (f.startsWith('y-') || f.startsWith('ep-')) history.replaceState(null, '', '#annales/' + (S.ep === 'int' ? 'int-' : '') + (years(S.ep).includes(S.y) ? S.y : years(S.ep)[0]));
  draw(data);
}

/* ---------- PDF ---------- */
let LIB = null, MAN = null; const PACKS = {};
const lib = () => LIB || (LIB = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'vendor/pdf-lib.min.js'; s.onload = () => ok(window.PDFLib); s.onerror = () => { LIB = null; ko(new Error('pdf-lib')); }; document.head.appendChild(s); }));
const pack = n => PACKS[n] || (PACKS[n] = fetch('annales/' + n + '.pdf').then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).catch(e => { delete PACKS[n]; throw e; }));
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/^(.{20,55})-.*$/, '$1');
/* Mise en page : colonne de 170 mm sur A4 ; un titre n’est jamais séparé du premier bloc qui le suit ;
   un exercice commence sur une nouvelle page s’il reste moins du tiers de la page. */
async function build(P, cor){
  const [{PDFDocument}, man] = await Promise.all([lib(), MAN || fetch('annales/blocs.json').then(r => { if (!r.ok) throw new Error('blocs'); return r.json(); })]); MAN = man;
  const A4 = [595.28, 841.89], X = 56.7, TOP = 66, BOT = 60, H = A4[1] - TOP - BOT, C = man.commun, name = x => x.ep + '-' + x.y;
  const pages = [[]]; let y = 0;
  const brk = () => { if (y > 0){ pages.push([]); y = 0; } }, put = (n, b) => { pages[pages.length - 1].push({n, p: b[0], h: b[1], y}); y += b[1]; };
  const flow = (n, head, B, room) => { B = B.length ? B : [[0, 0]]; const first = head[1] + B[0][1] + (B[0][1] < 60 && B[1] ? Math.min(B[1][1], 150) : 0); if (y > 0 && (H - y < first || H - y < room)) brk(); put(n, head); B.forEach((b, i) => { if (!b[1]) return; if (y + b[1] + (b[2] && B[i + 1] ? Math.min(B[i + 1][1], 150) : 0) > H) brk(); put(n, b); }); /* b[2] : intertitre, à garder avec la suite */ };
  const L = LEVEL === 'C' ? 'C' : 'T', pick = (o, k) => (L === 'C' && o[k + 'C']) || o[k + 'T'];
  P.forEach(x => { const o = man[name(x)][idOf(x.e)]; flow(name(x), pick(o, 'h'), o.e, x.e.p === 'qcm' ? 0 : H / 3); });
  if (cor){ brk(); put('commun', C.cor); P.forEach(x => { const o = man[name(x)][idOf(x.e)]; flow(name(x), pick(o, 'k'), o.c, 0); }); }
  const eps = new Set(P.map(x => x.ep)), nq = P.filter(x => x.e.p === 'qcm').length, ne = P.length - nq;
  const left = eps.size > 1 ? C.h : eps.has('int') ? C.hI : L === 'C' ? C.hC : C.hT, right = [ne && C['e' + ne], ne && nq && C['e' + ne] && C['q' + nq] && C.et, nq && C['q' + nq]].filter(Boolean);
  pages.forEach((pg, i) => { const w = A4[0] - X, at = (b, x, yy) => pg.push({n: 'commun', p: b[0], h: b[1], x, y: yy}); at(left, X, 34 - TOP);
    let rx = w - right.reduce((s, b) => s + b[2], 0); right.forEach(b => { at(b, rx, 34 - TOP); rx += b[2]; });
    at(C.src, X, H + 24); const pn = C['p' + (i + 1)]; if (pn) at(pn, w - pn[2], H + 24); });
  const need = {}; pages.flat().forEach(b => (need[b.n] = need[b.n] || new Map()).set(b.p, b.h));
  const out = await PDFDocument.create(), E = {};
  await Promise.all(Object.keys(need).map(pack));
  for (const n of Object.keys(need)){
    const src = await PDFDocument.load(await pack(n)), K = [...need[n].keys()], pp = K.map(k => src.getPage(k));
    const em = await out.embedPages(pp, pp.map((p, i) => { const s = p.getSize(); return {left: 0, right: s.width, top: s.height, bottom: Math.max(0, s.height - need[n].get(K[i]))}; }));
    E[n] = new Map(K.map((k, i) => [k, em[i]]));
  }
  pages.forEach(pg => { const p = out.addPage(A4); pg.forEach(b => p.drawPage(E[b.n].get(b.p), {x: b.x || X, y: A4[1] - TOP - b.y - b.h})); });
  const ys = [...new Set(P.map(x => x.y))], one = P.length === 1 ? P[0] : null;
  const file = 'ipho-' + (one ? one.y + '-' + (one.e.p === 'qcm' ? 'qcm-' + numOf(one.e) : slug(one.e.t)) : ys.length < 4 ? ys.join('-') : 'annales') + (one ? '' : '-selection') + (cor ? '-corrige' : '') + '.pdf';
  out.setTitle('Annales des IPhO · ' + (one && one.e.t ? one.e.t : ys.join(', '))); out.setLanguage('fr-FR'); out.setCreator('physique-ipho.vercel.app');
  return {bytes: await out.save(), file, n: pages.length};
}
let busy = false;
async function download(P){
  if (busy || !P.length) return; busy = true; const B = view.querySelectorAll('[data-f=pdf],.ic'); B.forEach(b => b.disabled = true); say('Préparation du PDF…');
  let t;
  try {
    const r = await build(P, S.cor), url = URL.createObjectURL(new Blob([r.bytes], {type: 'application/pdf'})), a = document.createElement('a');
    a.href = url; a.download = r.file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    t = `PDF téléchargé : ${r.file} (${pl(r.n, 'page')}).`;
  } catch(e){ console.error(e); t = 'Le PDF n’a pas pu être préparé : vérifiez la connexion, puis réessayez.'; }
  busy = false; B.forEach(b => b.disabled = false); msg = t; say(t);
}
HOOKS.annalesPDF = build;

/* ---------- en ligne ---------- */
const brefHTML = q => { const [a, x, n] = AN.bref[q.id] || ['', '']; return `<div class="astuce"><b>Astuce</b>${a}</div><div class="bref">${x}</div>${n ? `<p class="lvlnote">${n}</p>` : ''}${q.steps || q.explanation && q.explanation !== x ? `<details class="long"><summary>Explication détaillée</summary>${q.steps ? stepsHTML(q) : q.explanation}${q.remark ? `<p class="review">${q.remark}</p>` : ''}</details>` : ''}`; };
function showOnline(data){
  const P = picked();
  view.innerHTML = `<p class="eyebrow">Annales des IPhO</p><h1>${P.length ? countTxt(P) : 'Aucun exercice choisi'}</h1><p class="lede"><a href="#annales">Modifier la sélection</a></p><div class="an-on"></div>`;
  const box = view.querySelector('.an-on'); if (!P.length){ window.scrollTo(0, 0); return; }
  const qs = qidsOf(P, data), onDone = scoreBar(box, qs.length), add = (id, o) => { const q = data.qById[id]; if (q) o.appendChild(renderQuestion({...q, explanation: brefHTML(q), steps: undefined, remark: '', src: 'bref'}, {onDone, showSub: false})); };
  P.forEach(x => {
    const s = document.createElement('section'), ep = x.ep === 'int' ? `IPhO internationale ${x.y} (${x.e.city})` : `IPhO ${x.y}`;
    if (x.e.p === 'qcm'){ s.innerHTML = `<p class="eyebrow">${ep} · QCM ${numOf(x.e)}</p>`; box.appendChild(s); add(x.e.q, s); return; }
    s.innerHTML = `<p class="eyebrow">${esc(ep + ' · ' + labOf(x.e))}</p><h2>${esc(x.e.t)}</h2>`; box.appendChild(s);
    x.e.g.forEach(gid => { const g = data.gById[gid], d = document.createElement('div'); d.className = 'intro'; d.innerHTML = (x.e.g.length > 1 ? `<h3>${esc(g.title)}</h3>` : '') + g.intro + (g.figures || []).map(figHTML).join(''); s.appendChild(d); (data.byGroup[gid] || []).forEach(q => add(q.id, s)); });
  });
  typeset(box); window.scrollTo(0, 0);
}
HOOKS.routes = Object.assign(HOOKS.routes || {}, {annales: showAnnales});
})();
