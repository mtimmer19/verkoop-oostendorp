// Verkoop Oostendorp – losse webapp (Supabase)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => n ? '€ ' + Number(n).toLocaleString('nl-NL', { maximumFractionDigits: 0 }) : '';
const km = n => (n || n === 0) && n !== '' ? Number(n).toLocaleString('nl-NL') + ' km' : '';
const S = { cars: [], poets: [], deuk: [], restylers: [], toegang: [], sync: null, q: '', f: 'alle' };
const DOEL = ['Afleverklaar', 'Fotoklaar', 'Showroomklaar'];
const PRIO = [['hoog', 'Hoog', 'var(--danger)'], ['normaal', 'Normaal', 'var(--text)'], ['laag', 'Laag', 'var(--text-muted)']];
const PST = [['wacht', 'Wacht'], ['bij', 'Bij poetser'], ['klaar', 'Klaar']];
const DST = [['wegbrengen', 'Nog wegbrengen'], ['bij', 'Bij restyler'], ['klaar', 'Klaar / terug']];
let sb = null, me = '';

const toast = t => { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', 2800) };
const carById = id => S.cars.find(c => c.id === id);
const cName = c => [c.merk, c.model].filter(Boolean).join(' ') || 'Onbekende auto';
const cShort = c => [cName(c), c.kleur, c.kenteken || km(c.km)].filter(Boolean).join(' · ');
const jobCar = j => { const c = carById(j.car_id); return c ? [cName(c), c.kleur, c.kenteken ? '' : km(c.km)].filter(Boolean).join(' · ') : (j.car_label || 'Auto') };
// Kentekenplaatje, overgenomen van oostendorpommen.nl (svg.c-license-plate)
const plate = (k, cls = '') => k ? `<svg class="lp ${cls}" viewBox="0 0 128 25" role="img" aria-label="Kenteken ${esc(k.toUpperCase())}"><g fill="#f1bf02" stroke="#000"><rect width="128" height="25" stroke="none" rx="3"/><rect width="127" height="24" x=".5" y=".5" fill="none" rx="2.5"/></g><g fill="#1b5ca8" stroke="#000"><path stroke="none" d="M3 0h12v25H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3Z"/><path fill="none" d="M3 .5h11.5v24H3A2.5 2.5 0 0 1 .5 22V3A2.5 2.5 0 0 1 3 .5Z"/></g><path fill="#fff" d="M3.634 21.077h-.831v-5.29h.756l2.887 3.862h.023v-3.862h.834v5.29h-.759l-2.887-3.862h-.023Zm8.578 0h-3.4v-5.29h.831v4.535h2.57Z"/><path fill="#fc0" d="M9.91 5.257l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM7.905 4.731l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM5.92 5.257l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM4.437 6.719l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM3.873 8.725l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM4.395 10.751l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM5.857 12.234l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM7.905 12.84l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM9.91 12.318l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM11.393 10.793l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM11.957 8.746l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288ZM11.435 6.699l-.4-.3-.418.3.162-.474-.413-.306.5.008.163-.487.148.479h.514l-.41.288Z"/><text x="71.5" y="19" text-anchor="middle" font-size="20" font-weight="700" fill="#000"${k.length > 8 ? ' textLength="104" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(k.toUpperCase())}</text></svg>` : '';
const today = () => new Date().toISOString().slice(0, 10);
const dfmt = d => d ? new Date(d + 'T12:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) : '';
const openJobs = (arr, cid) => arr.filter(j => j.car_id === cid && j.status !== 'klaar');
const who = e => e ? 'door ' + esc(e.split('@')[0].split(/[._-]/)[0].replace(/^./, c => c.toUpperCase())) : '';
const nul = v => v === '' ? null : v;
// Accu (12V) opladen: standaard elke 28 dagen, per auto aan te passen
const ACCU = 28;
const dAdd = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10) };
const dDiff = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5);
function accu(c) {
  if (!c || c.online === false || c.verborgen) return null;
  const start = c.accu_geladen || String(c.toegevoegd || '').slice(0, 10) || today(), n = c.accu_dagen || ACCU, due = dAdd(start, n);
  return { start, n, due, left: dDiff(due, today()) };
}
const accuTxt = a => a.left < 0 ? `Accu laden! ${-a.left} dag${a.left < -1 ? 'en' : ''} te laat` : a.left === 0 ? 'Accu vandaag laden' : a.left === 1 ? 'Accu morgen laden' : `Accu over ${a.left} dagen`;
const accuKort = a => a.left === 0 ? 'Vandaag' : `${a.left} dag${Math.abs(a.left) === 1 ? '' : 'en'}`;
const accuCls = a => a.left <= 1 ? 'nu' : a.left <= 5 ? 'bijna' : '';
// Batterijniveau: loopt rustig leeg van 100% (net geladen) naar 20% bij 5 dagen, daarna verder; rood = klein restje
const accuLvl = a => a.left <= 1 ? 12 : Math.round(Math.min(100, Math.max(6, 20 + 80 * (a.left - 5) / Math.max(1, a.n - 5))));
const accuDue = () => S.cars.map(c => [c, accu(c)]).filter(([, a]) => a && a.left <= 1);

/* ---------- data ---------- */
async function w(p, ok) {
  const { error } = await p;
  if (error) { console.error(error); toast('Opslaan lukte niet' + (error.code === '42501' ? ': geen toegang' : '')); return false }
  if (ok) toast(ok); return true;
}
const ins = (t, d) => sb.from(t).insert(d);
const upd = (t, id, d) => sb.from(t).update(d).eq('id', id);
const del = (t, id) => sb.from(t).delete().eq('id', id);

async function load(t) {
  if (t === 'meta') { const { data } = await sb.from('meta').select('*').eq('key', 'sync').maybeSingle(); S.sync = data; return }
  const { data, error } = await sb.from(t).select('*').limit(5000);
  if (!error) S[t] = data || [];
}
let rt = null, pend = new Set(), pt = null;
async function startData() {
  await Promise.all(['cars', 'poets', 'deuk', 'restylers', 'toegang', 'meta'].map(load));
  render();
  if (rt) sb.removeChannel(rt);
  rt = sb.channel('verkoop');
  ['cars', 'poets', 'deuk', 'restylers', 'toegang', 'meta'].forEach(t => rt.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => {
    pend.add(t); clearTimeout(pt); pt = setTimeout(async () => { const ts = [...pend]; pend.clear(); await Promise.all(ts.map(load)); render() }, 250);
  }));
  rt.subscribe();
}
// Na terugkomen in de app alles verversen (telefoon uit slaapstand)
document.addEventListener('visibilitychange', () => { if (!document.hidden && me) Promise.all(['cars', 'poets', 'deuk', 'restylers', 'meta'].map(load)).then(render) });

/* ---------- views ---------- */
function vVoorraad() {
  const q = S.q.toLowerCase().replace(/[-‐–]/g, '').trim();
  let L = S.f === 'verborgen' ? S.cars.filter(c => c.verborgen) : S.f === 'accu' ? S.cars.filter(c => { const a = accu(c); return a && a.left <= 5 }) : S.cars.filter(c => !c.verborgen).filter(c => S.f === 'alle' ? c.online !== false : S.f === 'online' ? c.bron === 'advertentie' && c.online !== false : S.f === 'hand' ? c.bron !== 'advertentie' : c.online === false);
  if (q) L = L.filter(c => [c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ').toLowerCase().replace(/[-‐–]/g, '').includes(q));
  L.sort(S.f === 'accu' ? (a, b) => accu(a).left - accu(b).left : (a, b) => cName(a).localeCompare(cName(b)) || (a.km || 0) - (b.km || 0));
  const F = [['alle', 'In voorraad'], ['accu', 'Accu laden'], ['online', 'Online'], ['hand', 'Handmatig'], ['off', 'Offline / verkocht'], ['verborgen', 'Verwijderd']];
  const due = accuDue().length;
  return `<div class="bar"><h2>Voorraad</h2>
  <input type="search" id="q" placeholder="Zoek merk, model, kenteken, kleur…" value="${esc(S.q)}" aria-label="Zoeken">
  <button class="btn plus" data-a="newcar">Auto toevoegen</button>
  <details class="menu fl"><summary class="btn g dd${S.f !== 'alle' ? ' on' : ''}" title="Filter: ${esc((F.find(f => f[0] === S.f) || F[0])[1])}">Filter</summary><div class="mn">${F.map(([k, t]) => `<button data-f="${k}" aria-pressed="${S.f === k}">${t}</button>`).join('')}</div></details></div>
  ${due && S.f !== 'accu' ? `<button class="alert" data-f="accu"><span class="bat" aria-hidden="true"></span><span><strong>${due} auto${due > 1 ? '’s moeten' : ' moet'} aan de acculader</strong><span class="js">Tik om ze te bekijken</span></span></button>` : ''}
  ${S.f === 'accu' ? '<p class="note" style="margin:-10px 0 20px">Auto’s waarvan de accu nu of binnen 5 dagen geladen moet worden. Na het laden: tik op het accu-label en kies “Net opgeladen”.</p>' : ''}
  ${L.length ? `<div class="grid">${L.map(cCard).join('')}</div>` : `<div class="empty">${S.f === 'accu' ? 'Alle accu’s zijn op tijd geladen. 👍' : S.cars.length ? 'Geen auto’s gevonden met dit filter.' : 'Nog geen auto’s. De auto’s van oostendorpommen.nl worden automatisch ingeladen; je kunt ook zelf een auto toevoegen.'}</div>`}
  <p class="note">${S.cars.filter(c => c.online !== false && !c.verborgen).length} auto’s in voorraad · ${S.cars.filter(c => c.bron !== 'advertentie').length} handmatig toegevoegd</p>`;
}
function cCard(c) {
  const p = openJobs(S.poets, c.id), d = openJobs(S.deuk, c.id), a = accu(c);
  const foto = /^https:\/\//.test(c.foto || '') ? `<div class="pic"><img src="${esc(c.foto)}" alt="" loading="lazy">${c.verkocht ? '<span class="lbl">Verkocht</span>' : c.exclusive ? '<span class="lbl ex">Exclusive</span>' : c.online === false ? '<span class="lbl">Offline</span>' : ''}</div>` : '';
  return `<article class="car${c.online === false ? ' off' : ''}">${foto}<div class="cb">
  <div class="row top1"><h3>${esc(cName(c))}</h3><span class="price">${esc(eur(c.prijs))}</span></div>
  ${c.uitvoering ? `<div class="uitv">${esc(c.uitvoering)}</div>` : ''}
  <div class="meta">${[c.jaar, km(c.km), c.brandstof, c.transmissie, c.vermogen, c.kleur].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
  <div class="row">${c.bron !== 'advertentie' ? '<span class="tag">Handmatig</span>' : ''}${c.online === false && !foto ? `<span class="tag k">${c.verkocht ? 'Verkocht' : 'Offline'}</span>` : ''}
  ${p.length ? `<span class="tag r">Poetser: ${esc(PST.find(s => s[0] === p[0].status)?.[1] || '')}</span>` : ''}${d.length ? '<span class="tag r">Restyler</span>' : ''}</div>
  ${c.notitie ? `<div class="note">${esc(c.notitie)}</div>` : ''}</div>
  <div class="acts">${plate(c.kenteken, 'big')}${a ? `<button class="accu ${accuCls(a) || 'ok'}" data-a="accu" data-id="${esc(c.id)}" title="${esc(accuTxt(a))} · laatst geladen ${esc(dfmt(a.start))} · elke ${a.n} dagen" aria-label="${esc(accuTxt(a))}"><span class="bat" style="--lvl:${accuLvl(a)}" aria-hidden="true"></span>${a.left <= 5 ? esc(accuKort(a)) : ''}</button>` : ''}<div class="knop"><button class="btn s g" data-a="poets" data-id="${esc(c.id)}">Poetser</button><button class="btn s g" data-a="deuk" data-id="${esc(c.id)}">Restyler</button><details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn"><button data-a="editcar" data-id="${esc(c.id)}">Bewerken</button>${a ? `<button data-a="accunu" data-id="${esc(c.id)}">Accu net opgeladen</button><button data-a="accu" data-id="${esc(c.id)}">Accu-interval aanpassen</button>` : ''}${/^https:\/\//.test(c.url || '') ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">Bekijk op website</a>` : ''}${c.verborgen ? `<button data-a="unhidecar" data-id="${esc(c.id)}">Terugzetten in voorraad</button>` : `<button class="rm" data-a="hidecar" data-id="${esc(c.id)}">Verwijderen</button>`}</div></details></div></div></article>`;
}
function vPoets() {
  const open = S.poets.filter(j => j.status !== 'klaar'), done = S.poets.filter(j => j.status === 'klaar');
  const sortJ = a => a.sort((x, y) => (x.datum || '9').localeCompare(y.datum || '9'));
  return `<div class="bar"><h2>Naar de poetser</h2><button class="btn" data-a="poets">Auto naar poetser</button></div>
  ${open.length ? PRIO.map(([k, t, col]) => { const L = sortJ(open.filter(j => (j.prio || 'normaal') === k)); return L.length ? `<div class="grp"><span class="dot" style="background:${col}"></span><h3>Prioriteit ${t}</h3><span class="note">${L.length}</span></div><div class="list">${L.map(pJob).join('')}</div>` : '' }).join('') : '<div class="empty">Geen auto’s die naar de poetser moeten.</div>'}
  ${done.length ? `<details><summary>Klaar (${done.length})</summary><div class="list">${done.map(pJob).join('')}</div><p><button class="btn s g" data-a="clean" data-c="poets">Afgevinkte opruimen</button></p></details>` : ''}`;
}
const jMenu = (t, id) => `<details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn"><button data-a="edit${t}" data-id="${esc(id)}">Bewerken</button><button class="rm" data-a="delitem" data-t="${t}" data-id="${esc(id)}">Verwijderen</button></div></details>`;
const jPic = j => { const c = carById(j.car_id), f = c && /^https:\/\//.test(c.foto || '') ? c.foto : ''; return `<div class="jp${f ? '' : ' leeg'}">${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : '<span aria-hidden="true">Geen foto</span>'}${j.status === 'klaar' ? '<span class="vk" aria-hidden="true">✓</span>' : ''}</div>` };
const jHead = j => `<div class="jt"><span>${esc(jobCar(j))}</span>${plate(carById(j.car_id)?.kenteken, 'sm')}</div>`;
function pJob(j) {
  const late = j.datum && j.status !== 'klaar' && j.datum < today();
  const col = (PRIO.find(p => p[0] === (j.prio || 'normaal')) || PRIO[1])[2];
  const meta = [j.datum ? `<span class="${late ? 'late' : ''}">Klaar vóór ${esc(dfmt(j.datum))}</span>` : '', j.door ? `<span>${who(j.door)}</span>` : ''].filter(Boolean).join('');
  return `<div class="job${j.status === 'klaar' ? ' done' : ''}" style="--bl:${col}">
  ${jPic(j)}
  <div class="jb">${jHead(j)}<div><span class="tag">${esc(j.doel || 'Poetsen')}</span></div>
  ${j.tekst ? `<p class="jtx">${esc(j.tekst)}</p>` : ''}${meta ? `<div class="jm">${meta}</div>` : ''}</div>
  <div class="jr"><div class="seg">${PST.map(([k, t]) => `<button data-a="st" data-c="poets" data-s="${k}" data-id="${esc(j.id)}" aria-pressed="${j.status === k}">${t}</button>`).join('')}</div>${jMenu('poets', j.id)}</div></div>`;
}
function vDeuk() {
  const open = S.deuk.filter(j => j.status !== 'klaar'), done = S.deuk.filter(j => j.status === 'klaar');
  const groups = [['Nog wegbrengen', open.filter(j => j.status === 'wegbrengen')]];
  S.restylers.forEach(r => groups.push([r.naam + (r.plaats ? ' — ' + r.plaats : ''), open.filter(j => j.status === 'bij' && j.rest_id === r.id)]));
  groups.push(['Bij restyler (onbekend)', open.filter(j => j.status === 'bij' && !S.restylers.some(r => r.id === j.rest_id))]);
  return `<div class="bar"><h2>Restyler</h2><button class="btn" data-a="deuk">Auto naar restyler</button></div>
  <div class="cols"><section>
  ${open.length ? groups.filter(g => g[1].length).map(([t, L]) => `<div class="grp"><h3>${esc(t)}</h3><span class="note">${L.length}</span></div><div class="list">${L.map(dJob).join('')}</div>`).join('') : '<div class="empty">Geen auto’s voor de restyler.</div>'}
  ${done.length ? `<details><summary>Klaar / terug (${done.length})</summary><div class="list">${done.map(dJob).join('')}</div><p><button class="btn s g" data-a="clean" data-c="deuk">Afgevinkte opruimen</button></p></details>` : ''}
  </section><aside><div class="grp"><h3>Restylers</h3></div><div class="list">
  ${S.restylers.map(r => { const n = open.filter(j => j.rest_id === r.id && j.status === 'bij').length; return `<div class="rs"><div class="row"><strong>${esc(r.naam)}</strong>${n ? `<span class="tag r">${n} auto${n > 1 ? '’s' : ''}</span>` : ''}</div>
  ${r.wat ? `<span class="js">${esc(r.wat)}</span>` : ''}${r.plaats ? `<span class="js">${esc(r.plaats)}</span>` : ''}${r.tel ? `<span class="js">Tel. <a href="tel:${esc(r.tel.replace(/[^\d+]/g, ''))}">${esc(r.tel)}</a></span>` : ''}${r.notitie ? `<span class="note">${esc(r.notitie)}</span>` : ''}
  <div><details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn"><button data-a="editrest" data-id="${esc(r.id)}">Bewerken</button><button class="rm" data-a="delitem" data-t="restylers" data-id="${esc(r.id)}">Verwijderen</button></div></details></div></div>` }).join('') || '<div class="empty">Nog geen restylers.</div>'}
  <button class="btn g" data-a="newrest">Restyler toevoegen</button></div></aside></div>`;
}
function dJob(j) {
  const r = S.restylers.find(x => x.id === j.rest_id);
  const meta = [r ? `<span><strong>${esc(r.naam)}</strong></span>` : '', j.datum ? `<span>Terug verwacht ${esc(dfmt(j.datum))}</span>` : '', j.door ? `<span>${who(j.door)}</span>` : ''].filter(Boolean).join('');
  return `<div class="job${j.status === 'klaar' ? ' done' : ''}" style="--bl:${j.status === 'wegbrengen' ? 'var(--warning)' : 'var(--primary)'}">
  ${jPic(j)}
  <div class="jb">${jHead(j)}${j.schade ? `<p class="jtx">${esc(j.schade)}</p>` : ''}${meta ? `<div class="jm">${meta}</div>` : ''}</div>
  <div class="jr"><div class="seg">${DST.map(([k, t]) => `<button data-a="st" data-c="deuk" data-s="${k}" data-id="${esc(j.id)}" aria-pressed="${j.status === k}">${t}</button>`).join('')}</div>${jMenu('deuk', j.id)}</div></div>`;
}

function render() {
  if (!me) return;
  const view = ['voorraad', 'poetser', 'uitdeuk'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'voorraad';
  document.querySelectorAll('#tabs a').forEach(a => a.toggleAttribute('aria-current', a.dataset.v === view));
  const np = S.poets.filter(j => j.status !== 'klaar').length, nd = S.deuk.filter(j => j.status !== 'klaar').length;
  $('#n1').textContent = S.cars.filter(c => c.online !== false && !c.verborgen).length; $('#n2').textContent = np; $('#n3').textContent = nd;
  $('#n2').hidden = !np; $('#n3').hidden = !nd;
  const focus = document.activeElement?.id === 'q', pos = focus ? $('#q').selectionStart : 0;
  $('#main').innerHTML = view === 'poetser' ? vPoets() : view === 'uitdeuk' ? vDeuk() : vVoorraad();
  if (focus) { const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos) }
  const s = S.sync; $('#sync').textContent = s && s.at ? 'Website ververst ' + new Date(s.at).toLocaleString('nl-NL', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'Nog niet gesynct';
}

/* ---------- formulieren ---------- */
const dlg = $('#dlg'), frm = $('#frm'); let cur = null;
function modal(html, save, delFn, saveTxt = 'Opslaan') {
  frm.innerHTML = html + `<div class="ft">${delFn ? '<button type="button" class="btn del bin" id="fdel">Verwijderen</button>' : ''}<button type="button" class="btn g x" id="fcan">Annuleren</button>${save ? `<button class="btn">${saveTxt}</button>` : ''}</div>`;
  cur = { save }; $('#fcan').onclick = () => dlg.close();
  if (delFn) $('#fdel').onclick = () => { const b = $('#fdel'); if (b.dataset.sure) { dlg.close(); delFn() } else { b.dataset.sure = 1; b.textContent = 'Zeker weten?' } };
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}
frm.addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(frm)); dlg.close(); cur?.save?.(d) });
const fv = (n, v) => { const el = frm.elements[n]; if (el && v != null) el.value = v };
// Zoekbare autokeuze (poetser / restyler): typen om te zoeken, pijltje voor de hele lijst
const norm = v => String(v ?? '').toLowerCase().replace(/[-‐–\s]/g, '');
const pickerHtml = () => `<div class="w cp"><div class="lab">Auto</div>
  <div class="cpbox"><input type="search" class="cpq" placeholder="Zoek merk, model, kenteken, kleur…" autocomplete="off" aria-label="Auto zoeken"><button type="button" class="cpdd" aria-label="Toon alle auto’s"></button></div>
  <input type="hidden" name="car_id"><div class="cpl" role="listbox" hidden></div></div>`;
function initPicker(sel) {
  const box = frm.querySelector('.cp'), q = box.querySelector('.cpq'), hid = box.querySelector('[name=car_id]'), list = box.querySelector('.cpl');
  const all = S.cars.filter(c => (c.online !== false && !c.verborgen) || c.id === sel).sort((a, b) => cName(a).localeCompare(cName(b)));
  let hits = [];
  const pick = c => { hid.value = c ? c.id : ''; q.value = c ? cShort(c) : ''; box.classList.toggle('gekozen', !!c); list.hidden = true };
  const show = term => {
    const t = norm(term);
    hits = t ? all.filter(c => norm([c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ')).includes(t)) : all;
    list.innerHTML = hits.length ? hits.map(c => { const f = /^https:\/\//.test(c.foto || '') ? c.foto : ''; return `<button type="button" role="option" data-car="${esc(c.id)}" aria-selected="${c.id === hid.value}">${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : '<span class="ph"></span>'}<span class="nm"><strong>${esc(cName(c))}</strong><span class="js">${esc([c.kleur, c.jaar, km(c.km)].filter(Boolean).join(' · '))}</span></span>${plate(c.kenteken, 'sm')}</button>` }).join('') : '<p class="note" style="padding:10px 12px;margin:0">Geen auto gevonden. Typ hieronder een omschrijving.</p>';
    list.hidden = false;
  };
  q.addEventListener('input', () => { hid.value = ''; box.classList.remove('gekozen'); show(q.value) });
  q.addEventListener('focus', () => { if (!hid.value) show(q.value) });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (hits.length && !list.hidden) pick(hits[0]) } else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); list.hidden = true } });
  box.querySelector('.cpdd').addEventListener('click', () => { if (list.hidden) { show(hid.value ? '' : q.value); q.focus() } else list.hidden = true });
  list.addEventListener('click', e => { const b = e.target.closest('[data-car]'); if (b) pick(carById(b.dataset.car)) });
  frm.addEventListener('click', e => { if (!box.contains(e.target)) list.hidden = true });
  pick(sel ? carById(sel) : null);
}
const num = v => { const d = String(v ?? '').replace(/\D/g, ''); return d ? Number(d) : null };

function carForm(c) {
  const ad = c && c.bron === 'advertentie', dis = ad ? ' disabled' : '';
  modal(`<h2>${c ? 'Auto bewerken' : 'Auto toevoegen'}</h2>${ad ? '<p class="note w">Komt van oostendorpommen.nl: prijs en gegevens worden automatisch bijgewerkt. Kenteken en notitie kun je zelf invullen.</p>' : ''}
  <label>Merk<input name="merk" required${dis}></label><label>Model<input name="model"${dis}></label>
  <label class="w">Uitvoering<input name="uitvoering"${dis}></label>
  <label>Kenteken<input name="kenteken" placeholder="AB-123-C" autocapitalize="characters"></label><label>Bouwjaar<input name="jaar" inputmode="numeric"${dis}></label>
  <label>Kilometerstand<input name="km" inputmode="numeric"${dis}></label><label>Prijs (€)<input name="prijs" inputmode="numeric"${dis}></label>
  <label>Kleur<input name="kleur"${dis}></label><label>Brandstof<select name="brandstof"${dis}>${['', 'Benzine', 'Diesel', 'Hybride', 'Elektrisch', 'LPG'].map(x => `<option>${x}</option>`).join('')}</select></label>
  <label class="w">Notitie<textarea name="notitie" rows="2" placeholder="Bijv. staat bij hal 2, sleutel in kluis"></textarea></label>`, async d => {
    const data = ad ? { kenteken: nul(d.kenteken.trim()), notitie: nul(d.notitie.trim()) } : { merk: d.merk.trim(), model: nul(d.model.trim()), uitvoering: nul(d.uitvoering.trim()), kenteken: nul(d.kenteken.trim()), jaar: nul(d.jaar.trim()), km: num(d.km), prijs: num(d.prijs), kleur: nul(d.kleur.trim()), brandstof: nul(d.brandstof), notitie: nul(d.notitie.trim()) };
    if (c) await w(upd('cars', c.id, data), 'Opgeslagen');
    else await w(ins('cars', { ...data, id: 'h-' + crypto.randomUUID(), bron: 'handmatig', online: true, door: me }), 'Auto toegevoegd');
  }, c && (c.bron !== 'advertentie' || c.online === false) ? () => w(del('cars', c.id), 'Auto verwijderd') : null);
  if (c) ['merk', 'model', 'uitvoering', 'kenteken', 'jaar', 'km', 'prijs', 'kleur', 'brandstof', 'notitie'].forEach(k => fv(k, c[k]));
}
function accuForm(c) {
  const a = accu(c); if (!a) return;
  modal(`<h2>Accu · ${esc(cName(c))}</h2>
  <p class="w" style="margin:0">${plate(c.kenteken, 'big')}</p>
  <p class="w accuinfo ${accuCls(a)}"><strong>${esc(accuTxt(a))}</strong><br><span class="js">Laatst geladen ${esc(dfmt(a.start))} · volgende keer ${esc(dfmt(a.due))}</span></p>
  <button type="button" class="btn w" data-a="accunu" data-id="${esc(c.id)}">Net opgeladen (vandaag)</button>
  <label>Laatst opgeladen<input type="date" name="geladen" max="${today()}" required></label>
  <label>Opladen elke … dagen<input type="number" name="dagen" min="1" max="365" inputmode="numeric" required></label>
  <p class="note w">Standaard is elke ${ACCU} dagen. Pas het aantal dagen aan voor een auto met een zwakke of juist sterke accu.</p>`, async d => {
    const n = Math.min(365, Math.max(1, parseInt(d.dagen, 10) || ACCU));
    if (await w(upd('cars', c.id, { accu_geladen: d.geladen || today(), accu_dagen: n }), 'Accu bijgewerkt')) { await load('cars'); render() }
  });
  fv('geladen', a.start); fv('dagen', a.n);
}
function poetsForm(j, carId) {
  modal(`<h2>${j ? 'Poetsklus bewerken' : 'Auto naar de poetser'}</h2>
  ${pickerHtml()}
  ${carId ? '' : `<label class="w">Of omschrijf (auto staat nog niet in voorraad)<input name="car_label" placeholder="Bijv. inruil Golf 7 grijs, 12-ABC-3"></label>`}
  <label>Doel<select name="doel">${DOEL.map(x => `<option>${x}</option>`).join('')}</select></label>
  <label>Klaar vóór<input type="date" name="datum"></label>
  <label class="w">Toelichting<input name="tekst" placeholder="Bijv. buitenkant compleet, binnenkant nalopen"></label>
  <div class="w"><div class="lab">Prioriteit</div><div class="radio">${PRIO.map(([k, t]) => `<label><input type="radio" name="prio" value="${k}"${(j?.prio || 'normaal') === k ? ' checked' : ''}> ${t}</label>`).join('')}</div></div>
  <label class="w">Status<select name="status">${PST.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>`, async d => {
    d.car_label = d.car_label || '';
    if (!d.car_id && !d.car_label.trim()) return toast('Kies een auto of typ een omschrijving');
    const c = carById(d.car_id), data = { car_id: nul(d.car_id), car_label: c ? cShort(c) : d.car_label.trim(), doel: d.doel, datum: nul(d.datum), tekst: nul(d.tekst.trim()), prio: d.prio || 'normaal', status: d.status };
    if (j) await w(upd('poets', j.id, data), 'Opgeslagen'); else await w(ins('poets', { ...data, door: me }), 'Op de poetslijst gezet');
  }, j ? () => w(del('poets', j.id), 'Verwijderd') : null);
  initPicker(j?.car_id || carId || ''); if (j) { fv('car_label', j.car_id ? '' : j.car_label); fv('doel', j.doel); fv('datum', j.datum); fv('tekst', j.tekst); fv('status', j.status) }
}
function deukForm(j, carId) {
  modal(`<h2>${j ? 'Restylerklus bewerken' : 'Auto naar restyler'}</h2>
  ${pickerHtml()}
  ${carId ? '' : `<label class="w">Of omschrijf (auto staat nog niet in voorraad)<input name="car_label" placeholder="Bijv. inruil Polo wit"></label>`}
  <label class="w">Wat moet er gebeuren?<input name="schade" placeholder="Bijv. deukje linker achterportier, kras bumper" required></label>
  <label class="w">Restyler<select name="rest_id"><option value="">— nog niet bekend —</option>${S.restylers.map(r => `<option value="${esc(r.id)}">${esc(r.naam + (r.plaats ? ' — ' + r.plaats : ''))}</option>`).join('')}</select></label>
  <label>Status<select name="status">${DST.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
  <label>Terug verwacht<input type="date" name="datum"></label>`, async d => {
    d.car_label = d.car_label || '';
    if (!d.car_id && !d.car_label.trim()) return toast('Kies een auto of typ een omschrijving');
    const c = carById(d.car_id), data = { car_id: nul(d.car_id), car_label: c ? cShort(c) : d.car_label.trim(), schade: d.schade.trim(), rest_id: nul(d.rest_id), status: d.status, datum: nul(d.datum) };
    if (j) await w(upd('deuk', j.id, data), 'Opgeslagen'); else await w(ins('deuk', { ...data, door: me }), 'Op de restylerlijst gezet');
  }, j ? () => w(del('deuk', j.id), 'Verwijderd') : null);
  initPicker(j?.car_id || carId || ''); if (j) { fv('car_label', j.car_id ? '' : j.car_label); fv('schade', j.schade); fv('rest_id', j.rest_id); fv('status', j.status); fv('datum', j.datum) }
}
function restForm(r) {
  modal(`<h2>${r ? 'Restyler bewerken' : 'Restyler toevoegen'}</h2>
  <label class="w">Naam bedrijf<input name="naam" required></label>
  <label>Plaats / adres<input name="plaats"></label><label>Telefoon<input name="tel" inputmode="tel"></label>
  <label class="w">Wat doen ze?<input name="wat" placeholder="Bijv. uitdeuken zonder spuiten, spot repair, velgen"></label>
  <label class="w">Notitie<textarea name="notitie" rows="2" placeholder="Bijv. contactpersoon, haalt zelf op op dinsdag"></textarea></label>`, async d => {
    const data = { naam: d.naam.trim(), plaats: nul(d.plaats.trim()), tel: nul(d.tel.trim()), wat: nul(d.wat.trim()), notitie: nul(d.notitie.trim()) };
    if (r) await w(upd('restylers', r.id, data), 'Opgeslagen'); else await w(ins('restylers', data), 'Toegevoegd');
  }, r ? () => w(del('restylers', r.id), 'Verwijderd') : null);
  if (r) ['naam', 'plaats', 'tel', 'wat', 'notitie'].forEach(k => fv(k, r[k]));
}
function teamForm() {
  const L = [...S.toegang].sort((a, b) => a.email.localeCompare(b.email));
  modal(`<h2>Team</h2><p class="note w">Alleen deze e-mailadressen kunnen inloggen. Een collega toevoegen? Zet zijn e-mailadres erbij en laat hem op dit adres kiezen voor “Account aanmaken”: ${esc(location.origin + location.pathname)}</p>
  <div class="w list">${L.map(t => `<div class="rs row"><span style="flex:1">${esc(t.email)}${t.email.toLowerCase() === me.toLowerCase() ? ' <span class="tag">Jij</span>' : ''}</span>${t.email.toLowerCase() !== me.toLowerCase() ? `<button type="button" class="btn s g" data-a="rmlid" data-id="${esc(t.email)}">Verwijderen</button>` : ''}</div>`).join('')}</div>
  <label class="w">Collega toevoegen<input name="email" type="email" placeholder="naam@oostendorpommen.nl" required></label>`, async d => {
    await w(sb.from('toegang').insert({ email: d.email.trim().toLowerCase() }), 'Collega toegevoegd'); await load('toegang');
  }, null, 'Toevoegen');
}

/* ---------- events ---------- */
document.addEventListener('click', e => { document.querySelectorAll('details.menu[open]').forEach(d => { if (!d.contains(e.target) || (e.target.closest('.mn') && !(e.target.closest('.rm') && !e.target.closest('.rm').dataset.sure))) d.open = false }) });
// Filtermenu: openklappen naar de kant waar ruimte is (op smalle schermen)
document.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('details.fl') || !d.open) return; const m = d.querySelector('.mn'); m.style.left = m.style.right = ''; if (m.getBoundingClientRect().left < 8) { m.style.left = '0'; m.style.right = 'auto' } }, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a],[data-f]'); if (!b) return;
  if (b.dataset.f) { S.f = b.dataset.f; return render() }
  const a = b.dataset.a, id = b.dataset.id, col = b.dataset.c, coll = col === 'poets' ? S.poets : S.deuk;
  if (a === 'newcar') carForm();
  else if (a === 'editcar') carForm(carById(id));
  else if (a === 'poets') poetsForm(null, id);
  else if (a === 'deuk') deukForm(null, id);
  else if (a === 'editpoets') poetsForm(S.poets.find(j => j.id === id));
  else if (a === 'editdeuk') deukForm(S.deuk.find(j => j.id === id));
  else if (a === 'accu') accuForm(carById(id));
  else if (a === 'accunu') { dlg.open && dlg.close(); const c = carById(id); if (c) { c.accu_geladen = today(); render(); if (await w(upd('cars', id, { accu_geladen: today() }), 'Accu geladen ✓ volgende keer ' + dfmt(dAdd(today(), c.accu_dagen || ACCU)))) { await load('cars'); render() } } }
  else if (a === 'newrest') restForm();
  else if (a === 'editrest') restForm(S.restylers.find(r => r.id === id));
  else if (a === 'team') teamForm();
  else if (a === 'rmlid') { if (b.dataset.sure) { dlg.close(); await w(sb.from('toegang').delete().eq('email', id), 'Verwijderd'); await load('toegang') } else { b.dataset.sure = 1; b.textContent = 'Zeker?' } }
  else if (a === 'logout') { await sb.auth.signOut(); location.reload() }
  else if (a === 'install') install();
  else if (a === 'tick') { const j = coll.find(x => x.id === id); if (j) { j.status = j.status === 'klaar' ? (col === 'poets' ? 'wacht' : 'wegbrengen') : 'klaar'; render(); w(upd(col, id, { status: j.status })) } }
  else if (a === 'st') { const j = coll.find(x => x.id === id); if (j && j.status !== b.dataset.s) { j.status = b.dataset.s; render(); w(upd(col, id, { status: j.status })) } }
  else if (a === 'hidecar') { if (b.dataset.sure) { const c = carById(id); const ok = c && c.bron !== 'advertentie' ? await w(del('cars', id), 'Auto verwijderd') : await w(upd('cars', id, { verborgen: true }), 'Auto verwijderd; komt niet terug bij de sync'); if (ok) { await load('cars'); render() } } else { b.dataset.sure = 1; b.textContent = 'Zeker weten? Klik nogmaals' } }
  else if (a === 'unhidecar') { if (await w(upd('cars', id, { verborgen: false }), 'Terug in de voorraad')) { await load('cars'); render() } }
  else if (a === 'delitem') { if (b.dataset.sure) { const t = b.dataset.t; if (await w(del(t, id), 'Verwijderd')) { await load(t); render() } } else { b.dataset.sure = 1; b.textContent = 'Zeker weten? Klik nogmaals' } }
  else if (a === 'clean') { if (b.dataset.sure) { const ok = await w(sb.from(col).delete().eq('status', 'klaar'), 'Opgeruimd'); if (ok) { await load(col); render() } } else { b.dataset.sure = 1; b.textContent = 'Klik nogmaals om te verwijderen' } }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; render() } });
addEventListener('hashchange', render);

/* ---------- installeren als app ---------- */
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#inst').hidden = false });
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone && /iphone|ipad/i.test(navigator.userAgent)) $('#inst').hidden = false;
async function install() {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; $('#inst').hidden = true; return }
  modal(`<h2>Op je beginscherm zetten</h2><p class="w">Tik in Safari onderaan op de deelknop (vierkantje met pijl omhoog) en kies <strong>Zet op beginscherm</strong>. Daarna open je Verkoop Oostendorp als een gewone app.</p>`, null, null);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- inloggen ---------- */
function loginView(stap = 'in', email = '') {
  document.body.classList.add('uit');
  const nieuw = stap === 'nieuw';
  $('#main').innerHTML = `<section class="login"><h2>${nieuw ? 'Account aanmaken' : 'Inloggen'}</h2>
  <p>${nieuw ? 'Maak eenmalig je account aan met je werkmail en een eigen wachtwoord. Je e-mailadres moet eerst door een collega in het team zijn gezet.' : 'Log in met je werkmail en wachtwoord. Je blijft daarna ingelogd op dit apparaat.'}</p>
  <form id="lf" class="f1">
    <label>E-mailadres<input name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>
    <label>Wachtwoord<input name="pw" type="password" autocomplete="${nieuw ? 'new-password' : 'current-password'}" minlength="8" required></label>
    ${nieuw ? '<label>Herhaal wachtwoord<input name="pw2" type="password" autocomplete="new-password" minlength="8" required></label>' : ''}
    <button class="btn">${nieuw ? 'Account aanmaken' : 'Inloggen'}</button>
  </form>
  <p class="note" id="lmsg"></p>
  <p class="note">${nieuw ? 'Heb je al een account? <a href="#" id="wissel">Inloggen</a>' : 'Eerste keer? <a href="#" id="wissel">Account aanmaken</a> · Wachtwoord vergeten? Vraag de beheerder je account te resetten.'}</p></section>`;
  $('#wissel').addEventListener('click', e => { e.preventDefault(); loginView(nieuw ? 'in' : 'nieuw', $('#lf').email.value) });
  $('#lf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, em = f.email.value.trim().toLowerCase(), msg = $('#lmsg');
    if (nieuw && f.pw.value !== f.pw2.value) { msg.textContent = 'De wachtwoorden zijn niet hetzelfde.'; return }
    msg.textContent = nieuw ? 'Account aanmaken…' : 'Inloggen…';
    if (nieuw) {
      const { data, error } = await sb.auth.signUp({ email: em, password: f.pw.value });
      if (error) { msg.textContent = /registered|exists/i.test(error.message) ? 'Dit e-mailadres heeft al een account. Kies Inloggen.' : /password/i.test(error.message) ? 'Kies een langer of sterker wachtwoord (minstens 8 tekens).' : 'Aanmaken lukte niet: ' + error.message; return }
      if (!data.session) msg.textContent = 'Account aangemaakt, maar Supabase wil nog een bevestigingsmail sturen. Zet "Confirm email" uit in Supabase (zie handleiding, stap 3).';
    } else {
      const { error } = await sb.auth.signInWithPassword({ email: em, password: f.pw.value });
      if (error) msg.textContent = /confirm/i.test(error.message) ? 'Dit account is nog niet bevestigd. Zet "Confirm email" uit in Supabase (zie handleiding, stap 3).' : 'E-mailadres of wachtwoord klopt niet.';
    }
  });
}
async function onSession(session) {
  if (!session) { me = ''; return loginView('in') }
  if (me === session.user.email) return;
  me = session.user.email;
  const { data: lid } = await sb.rpc('is_lid');
  if (!lid) {
    document.body.classList.add('uit');
    $('#main').innerHTML = `<section class="login"><h2>Nog geen toegang</h2><p>Je bent ingelogd als <strong>${esc(me)}</strong>, maar dit adres staat nog niet in het team. Vraag een collega om je toe te voegen via <strong>Team</strong> in de app.</p><button class="btn g" data-a="logout">Uitloggen</button></section>`;
    return;
  }
  document.body.classList.remove('uit');
  $('#who').textContent = 'Ingelogd als ' + me;
  startData();
}

if (!SUPABASE_URL || SUPABASE_URL.includes('JOUW')) {
  $('#main').innerHTML = '<section class="login"><h2>Nog niet ingesteld</h2><p>Vul in <code>config.js</code> het adres en de publieke sleutel van je Supabase-project in. Zie de handleiding.</p></section>';
} else {
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  sb.auth.onAuthStateChange((_ev, session) => setTimeout(() => onSession(session), 0));
  sb.auth.getSession().then(({ data }) => onSession(data.session));
}
