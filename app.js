// Verkoop Oostendorp – losse webapp (Supabase)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => n ? '€ ' + Number(n).toLocaleString('nl-NL', { maximumFractionDigits: 0 }) : '';
const km = n => (n || n === 0) && n !== '' ? Number(n).toLocaleString('nl-NL') + ' km' : '';
const S = { cars: [], poets: [], deuk: [], restylers: [], toegang: [], bestanden: [], up: {}, sync: null, q: '', qa: '', f: 'alle', s: (() => { try { return localStorage.getItem('sorteer') || 'naam' } catch { return 'naam' } })() };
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
// Een accu is na 4 uur aan de lader vol
const LAADTIJD = 4 * 3600e3;
const hm = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} uur` : `${m} min` };
const klok = t => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const dAdd = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10) };
const dDiff = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5);
function accu(c) {
  // Te koop of verkocht maar nog niet weg (verkocht staat nog op de site, of zelf toegevoegd en als verkocht gemarkeerd)
  if (!c || !inVoorraad(c) || (c.verhuur && !c.verkocht)) return null;
  const start = c.accu_geladen || String(c.toegevoegd || '').slice(0, 10) || today(), n = c.accu_dagen || ACCU, due = dAdd(start, n);
  // Druppellader: accu blijft vol, telt niet af tot hij er weer af gaat
  if (c.accu_druppel) return { start, n, due: dAdd(today(), n), left: n, laadt: null, rest: 0, vol: false, druppel: c.accu_druppel };
  const laadt = c.accu_laden_sinds || null, rest = laadt ? new Date(laadt).getTime() + LAADTIJD - Date.now() : 0;
  return { start, n, due, left: dDiff(due, today()), laadt, rest, vol: !!laadt && rest <= 0 };
}
const accuTxt = a => a.druppel ? `💧 Aan de druppellader sinds ${dfmt(String(a.druppel).slice(0, 10))}` : a.vol ? 'Accu is vol! Haal hem van de lader' : a.laadt ? `Aan het laden · nog ${hm(a.rest)} (vol om ${klok(new Date(a.laadt).getTime() + LAADTIJD)})` : a.left < 0 ? `Accu laden! ${-a.left} dag${a.left < -1 ? 'en' : ''} te laat` : a.left === 0 ? 'Accu vandaag laden' : a.left === 1 ? 'Accu morgen laden' : `Accu over ${a.left} dagen`;
const accuKort = a => a.druppel ? 'Druppel' : a.vol ? 'Vol!' : a.laadt ? hm(a.rest) : a.left === 0 ? 'Vandaag' : `${a.left} dag${Math.abs(a.left) === 1 ? '' : 'en'}`;
const accuCls = a => a.druppel ? 'druppel' : a.vol ? 'vol' : a.laadt ? 'laadt' : a.left <= 1 ? 'nu' : a.left <= 5 ? 'bijna' : '';
// Batterijniveau: helemaal vol tot de 5-dagengrens, daarna geel en loopt verder leeg, rood = klein restje
const accuLvl = a => a.laadt ? Math.round(Math.min(100, Math.max(8, 100 * (1 - a.rest / LAADTIJD)))) : a.left <= 1 ? 12 : a.left <= 5 ? Math.round(Math.max(6, 20 + 80 * (a.left - 5) / Math.max(1, a.n - 5))) : 100;
// Verkocht maar nog op de website (staat dus nog op het terrein): telt mee in de voorraad en is te kiezen voor poetser/restyler.
// Verdwijnt hij van de site, dan krijgt hij bij de sync geen nieuwe last_seen meer en gaat hij naar "Offline / verkocht".
const opSite = c => { const at = S.sync?.at, ls = c.last_seen; return !at || !ls || new Date(ls) >= new Date(at) - 6e5 };
// Zelf toegevoegde auto: verkocht zodra hij als verkocht is gemarkeerd (blijft staan tot je hem verwijdert)
const isVerkocht = c => !!c && !c.verborgen && !!c.verkocht && (c.bron !== 'advertentie' || (c.online === false && opSite(c)));
const teKoop = c => !!c && !c.verborgen && c.online !== false && !c.verkocht;
const inVoorraad = c => teKoop(c) || isVerkocht(c);
const accuDue = () => S.cars.map(c => [c, accu(c)]).filter(([, a]) => a && !a.laadt && !a.druppel && a.left <= 1);
// Volle accu: welke auto kan er daarna aan de lader (alles wat nu of binnen 5 dagen moet)?
const accuVol = () => S.cars.map(c => [c, accu(c)]).filter(([, a]) => a && a.vol);
const accuVolgende = () => S.cars.map(c => [c, accu(c)]).filter(([, a]) => a && !a.laadt && !a.druppel && a.left <= 5).sort(([x, a], [y, b]) => a.left - b.left || cName(x).localeCompare(cName(y)))[0]?.[0] || null;
const volgTxt = () => { const v = accuVolgende(); return v ? `Volgende aan de lader: ${cShort(v)}` : 'Alle accu’s zijn bij 👍' };
function volBanner() {
  const V = accuVol(); if (!V.length) return '';
  return `<a class="alert vol" href="#accu" style="text-decoration:none"><span class="bat" style="--lvl:100" aria-hidden="true"></span><span><strong>${V.length > 1 ? `${V.length} accu’s zijn vol` : `Accu van ${esc(cShort(V[0][0]))} is vol`}: haal ${V.length > 1 ? 'ze' : 'hem'} van de lader</strong><span class="js">${esc(volgTxt())}</span></span></a>`;
}
// Melding als een accu vol is (toast + systeemmelding als dat mag), één keer per laadbeurt
const gemeld = new Set((() => { try { return JSON.parse(localStorage.getItem('accuGemeld') || '[]') } catch { return [] } })());
function checkVol() {
  let nieuw = false;
  for (const [c, a] of accuVol()) {
    const k = c.id + '|' + a.laadt; if (gemeld.has(k)) continue;
    gemeld.add(k); nieuw = true;
    const titel = `Accu vol: ${cShort(c)}`, tekst = `Haal hem van de lader. ${volgTxt()}`;
    toast(`🔋 ${titel}. ${volgTxt()}`);
    if ('Notification' in window && Notification.permission === 'granted') {
      const o = { body: tekst, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'accu-' + c.id, data: { url: location.pathname + '#accu' } };
      navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification(titel, o) : new Notification(titel, o)).catch(() => { try { new Notification(titel, o) } catch {} });
    }
  }
  if (nieuw) { try { localStorage.setItem('accuGemeld', JSON.stringify([...gemeld].slice(-200))) } catch { } render() }
}
// Elke 30 seconden: timers bijwerken en kijken of er een accu vol is
setInterval(() => { if (!me) return; checkVol(); if (location.hash === '#accu' && !document.querySelector('details.menu[open]') && !dlg.open) render() }, 30e3);
const vraagMelding = () => { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}) };
// Iconen: simpele volle groene batterij en bliksem (aan het laden)
const icoVol = '<svg class="ico" viewBox="0 0 26 14" aria-hidden="true"><rect x="1" y="1" width="20" height="12" rx="2.5" fill="none" stroke="var(--success)" stroke-width="1.8"/><rect x="3.6" y="3.6" width="14.8" height="6.8" rx="1" fill="var(--success)"/><rect x="22.2" y="4.5" width="2.6" height="5" rx="1" fill="var(--success)"/></svg>';
const icoLaad = '<svg class="ico" viewBox="0 0 14 20" aria-hidden="true"><path d="M8.5 1 1.5 11.5h5L5.5 19l7-10.5h-5z" fill="currentColor"/></svg>';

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
const TABELLEN = ['cars', 'poets', 'deuk', 'restylers', 'toegang', 'bestanden', 'meta'];
let rt = null, rtT = null, rtWeg = false, pend = new Set(), pt = null, bezig = false;
async function startData() {
  await Promise.all(TABELLEN.map(load));
  render();
  koppelLive();
}
// Alles opnieuw ophalen en tekenen (niet terwijl iemand een menu of venster open heeft)
async function ververs(force) {
  if (!me || bezig) return;
  if (!force && (document.querySelector('details.menu[open]') || dlg.open)) return;
  bezig = true; try { await Promise.all(TABELLEN.map(load)); render(); checkVol() } finally { bezig = false }
}
// Live-verbinding: wijzigingen van collega's (of je telefoon) komen direct binnen.
// Valt de verbinding weg (laptop in slaap, wifi weg, tabblad op de achtergrond), dan opnieuw verbinden en bijwerken.
function koppelLive() {
  clearTimeout(rtT);
  const oud = rt; rt = null; if (oud) sb.removeChannel(oud);
  const ch = rt = sb.channel('verkoop-' + Date.now());
  TABELLEN.forEach(t => ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => {
    pend.add(t); clearTimeout(pt); pt = setTimeout(async () => { const ts = [...pend]; pend.clear(); await Promise.all(ts.map(load)); render(); checkVol() }, 250);
  }));
  ch.subscribe(st => {
    if (ch !== rt) return; // oude verbinding die we zelf hebben gesloten
    if (st === 'SUBSCRIBED') { if (rtWeg) { rtWeg = false; ververs(true) } }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { rtWeg = true; clearTimeout(rtT); rtT = setTimeout(() => me && koppelLive(), 5000) }
  });
}
const liveOk = () => rt && rt.state === 'joined';
// Terugkomen in de app (telefoon uit slaapstand, ander venster weer actief, internet terug): verversen en zo nodig opnieuw verbinden
const terug = () => { if (!me || document.hidden) return; if (!liveOk()) koppelLive(); ververs(true) };
document.addEventListener('visibilitychange', terug);
window.addEventListener('focus', terug);
window.addEventListener('online', terug);
// Vangnet: elke minuut stil bijwerken zolang de app in beeld is
setInterval(() => { if (me && !document.hidden) { if (!liveOk()) koppelLive(); ververs() } }, 60e3);

/* ---------- views ---------- */
function vVoorraad() {
  const q = S.q.toLowerCase().replace(/[-‐–]/g, '').trim();
  let L = S.f === 'verborgen' ? S.cars.filter(c => c.verborgen) : S.f === 'accu' ? S.cars.filter(c => { const a = accu(c); return a && !a.druppel && a.left <= 5 }) : S.f === 'alle' ? S.cars.filter(inVoorraad) : S.f === 'verkocht' ? S.cars.filter(isVerkocht) : S.f === 'service' ? S.cars.filter(c => c.service_datum && !c.verborgen) : S.cars.filter(c => !c.verborgen).filter(c => S.f === 'online' ? teKoop(c) : S.f === 'hand' ? c.bron !== 'advertentie' : c.online === false && !isVerkocht(c));
  if (q) L = L.filter(c => [c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ').toLowerCase().replace(/[-‐–]/g, '').includes(q));
  const nm = (a, b) => cName(a).localeCompare(cName(b)) || (a.km || 0) - (b.km || 0);
  const num = (f, r) => (a, b) => { const x = f(a), y = f(b); return x == null && y == null ? nm(a, b) : x == null ? 1 : y == null ? -1 : (r ? y - x : x - y) || nm(a, b) };
  const accuLeft = c => { const a = accu(c); return a ? (a.druppel ? 1e6 : a.left) : null };
  const SRT = { naam: nm, nieuw: (a, b) => String(b.toegevoegd || '').localeCompare(String(a.toegevoegd || '')) || nm(a, b), 'accu-laag': num(accuLeft), 'accu-hoog': num(accuLeft, 1), 'prijs-op': num(c => c.prijs), 'prijs-af': num(c => c.prijs, 1), 'km-op': num(c => c.km), 'km-af': num(c => c.km, 1) };
  L.sort(S.f === 'service' && S.s === 'naam' ? (a, b) => a.service_datum.localeCompare(b.service_datum) || nm(a, b) : S.f === 'accu' && S.s === 'naam' ? num(accuLeft) : SRT[S.s] || nm);
  const SO = [['naam', 'Merk A–Z'], ['nieuw', 'Nieuwst binnen'], ['accu-laag', 'Accu: eerst laden'], ['accu-hoog', 'Accu: langst vol'], ['prijs-op', 'Prijs: laag → hoog'], ['prijs-af', 'Prijs: hoog → laag'], ['km-op', 'Km-stand: laag → hoog'], ['km-af', 'Km-stand: hoog → laag']];
  const F = [['alle', 'Alle auto’s'], ['online', 'Voorraad'], ['hand', 'Handmatig'], ['verkocht', 'Verkocht'], ['service', 'Service gepland'], ['off', 'Offline / van de site'], ['verborgen', 'Verwijderd']];
  const due = accuDue().length;
  return `<div class="bar"><h2>Voorraad</h2>
  <div class="zk"><input type="search" id="q" placeholder="Zoek merk, model, kenteken, kleur…" value="${esc(S.q)}" aria-label="Zoeken"><button type="button" class="wis" data-a="wisq" aria-label="Zoekveld leegmaken" title="Leegmaken"${S.q ? '' : ' hidden'}></button></div>
  <button class="btn plus ic" data-a="newcar" aria-label="Zelf auto toevoegen"><span class="lt">Zelf auto toevoegen</span></button>
  <details class="menu fl"><summary class="btn g dd${S.s !== 'naam' ? ' on' : ''}" title="Sorteer: ${esc((SO.find(o => o[0] === S.s) || SO[0])[1])}">Sorteer</summary><div class="mn">${SO.map(([k, t]) => `<button data-sort="${k}" aria-pressed="${S.s === k}">${t}</button>`).join('')}</div></details>
  <details class="menu fl"><summary class="btn g dd${S.f !== 'alle' ? ' on' : ''}" title="Filter: ${esc((F.find(f => f[0] === S.f) || F[0])[1])}">Filter</summary><div class="mn">${F.map(([k, t]) => `<button data-f="${k}" aria-pressed="${S.f === k}">${t}</button>`).join('')}</div></details></div>
  ${volBanner()}${due ? `<a class="alert" href="#accu" style="text-decoration:none"><span class="bat" aria-hidden="true"></span><span><strong>${due} auto${due > 1 ? '’s moeten' : ' moet'} aan de acculader</strong><span class="js">Bekijk in 12V</span></span></a>` : ''}
  ${S.f === 'accu' ? '<p class="note" style="margin:-10px 0 20px">Auto’s waarvan de accu nu of binnen 5 dagen geladen moet worden. Na het laden: tik op het accu-label en kies “Net opgeladen”.</p>' : ''}
  ${L.length ? `<div class="grid">${L.map(cCard).join('')}</div>` : `<div class="empty">${S.f === 'accu' ? 'Alle accu’s zijn op tijd geladen. 👍' : S.f === 'service' ? 'Geen auto’s met een geplande service. Open een auto en vul bij Aankomende service een datum in.' : S.cars.length ? 'Geen auto’s gevonden met dit filter.' : 'Nog geen auto’s. De auto’s van oostendorpommen.nl worden automatisch ingeladen; je kunt ook zelf een auto toevoegen.'}</div>`}
  <p class="note">${S.cars.filter(teKoop).length} auto’s te koop · ${S.cars.filter(isVerkocht).length} verkocht · ${S.cars.filter(c => c.bron !== 'advertentie').length} handmatig toegevoegd</p>`;
}
function cCard(c) {
  const p = openJobs(S.poets, c.id), d = openJobs(S.deuk, c.id), a = accu(c), h = hv(c), href = autoUrl(c);
  const foto = klein(c) ? `<a class="pic" href="${href}" tabindex="-1" aria-hidden="true"><img src="${esc(klein(c))}" data-alt="${esc(c.foto || '')}" onerror="fotoAlt(this)" alt="" loading="lazy">${c.verkocht ? '<span class="lbl">Verkocht</span>' : c.online === false ? '<span class="lbl">Offline</span>' : c.verhuur ? '<span class="lbl">Verhuur</span>' : ''}</a>` : '';
  const nb = S.bestanden.filter(b => b.car_id === c.id).length;
  return `<article class="car${c.online === false || c.verkocht ? ' off' : ''}">${foto}<a class="cb" href="${href}" aria-label="Open ${esc(cName(c))}">
  <div class="row top1"><h3>${esc(cName(c))}</h3><span class="price">${esc(eur(c.prijs))}</span></div>
  ${c.uitvoering ? `<div class="uitv">${esc(c.uitvoering)}</div>` : ''}
  <div class="meta">${[c.jaar, km(c.km), c.brandstof, c.transmissie, c.vermogen, c.kleur].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
  <div class="row">${c.verhuur && !c.verkocht && !foto ? '<span class="tag k">Verhuur</span>' : ''}${c.bron !== 'advertentie' ? '<span class="tag">Handmatig</span>' : ''}${(c.online === false || c.verkocht) && !foto ? `<span class="tag k">${c.verkocht ? 'Verkocht' : 'Offline'}</span>` : ''}
  ${p.length ? `<span class="tag r">Poetser: ${esc(PST.find(s => s[0] === p[0].status)?.[1] || '')}</span>` : ''}${S.deuk.some(j => j.car_id === c.id) ? '<span class="tag r">Restyler</span>' : ''}${servTag(c)}${nb ? `<span class="tag clip" title="${nb} bestand${nb > 1 ? 'en' : ''}">${nb}</span>` : ''}</div>
  ${c.notitie ? `<div class="note">${esc(c.notitie)}</div>` : ''}</a>
  <div class="acts">${plate(c.kenteken, 'big')}${h ? `<button class="accu hvb ${hvCls(h)}" data-a="gohv" title="${esc(hvTxt(h))}" aria-label="${esc(hvTxt(h))}"><span class="bat hv" style="--lvl:${hvLvl(h)}" aria-hidden="true"></span></button>` : ''}${a ? `<button class="accu ${accuCls(a) || 'ok'}" data-a="accu" data-id="${esc(c.id)}" title="${a.druppel ? 'Druppellader' : `${esc(accuTxt(a))} · laatst geladen ${esc(dfmt(a.start))} · elke ${a.n} dagen`}" aria-label="${a.druppel ? 'Druppellader' : esc(accuTxt(a))}"><span class="bat" style="--lvl:${accuLvl(a)}" aria-hidden="true"></span>${!a.druppel && (a.laadt || a.left <= 5) ? esc(accuKort(a)) : ''}</button>` : ''}<div class="knop"><button class="btn s g" data-a="poets" data-id="${esc(c.id)}">Poetser</button><button class="btn s g" data-a="deuk" data-id="${esc(c.id)}">Restyler</button>${carMenu(c, a)}</div></div></article>`;
}
const carMenu = (c, a, open = true) => `<details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn">${open ? `<a href="${autoUrl(c)}">Openen</a>` : ''}<button data-a="editcar" data-id="${esc(c.id)}">Bewerken</button>${c.verkocht ? '' : `<button data-a="verhuur" data-id="${esc(c.id)}">${c.verhuur ? 'Niet meer in de verhuur' : 'Markeer als verhuur'}</button>`}${c.bron !== 'advertentie' ? `<button data-a="verkochtcar" data-id="${esc(c.id)}">${c.verkocht ? 'Toch niet verkocht' : 'Markeer als verkocht'}</button>` : ''}${a ? `<button data-a="accunu" data-id="${esc(c.id)}">Accu net opgeladen</button>${a.druppel ? '' : `<button data-a="acculaden" data-id="${esc(c.id)}">${a.laadt ? 'Toch niet aan het laden' : 'Accu aan het laden'}</button>`}<button data-a="druppel" data-id="${esc(c.id)}">${a.druppel ? 'Van de druppellader gehaald' : 'Aan de druppellader'}</button><button data-a="accu" data-id="${esc(c.id)}">Accu-interval aanpassen</button>` : ''}${/^https:\/\//.test(c.url || '') ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">Bekijk op website</a>` : ''}${c.verborgen ? `<button data-a="unhidecar" data-id="${esc(c.id)}">Terugzetten in voorraad</button>` : `<button class="rm" data-a="hidecar" data-id="${esc(c.id)}">Verwijderen</button>`}</div></details>`;
function vPoets() {
  const open = S.poets.filter(j => j.status !== 'klaar'), done = S.poets.filter(j => j.status === 'klaar');
  const sortJ = a => a.sort((x, y) => (x.datum || '9').localeCompare(y.datum || '9'));
  const bij = sortJ(open.filter(j => j.status === 'bij')), rest = open.filter(j => j.status !== 'bij');
  const bijGrp = bij.length ? `<div class="grp"><span class="lamp" aria-hidden="true"></span><h3>Nu bij de poetser</h3><span class="note">${bij.length}</span></div><div class="list">${bij.map(j => pJob(j, 'var(--bij)')).join('')}</div>` : '';
  return `<div class="bar"><h2>Naar de poetser</h2><button class="btn" data-a="poets">Auto naar poetser</button></div>
  ${bijGrp}${bij.length && rest.length ? '<hr class="scheid">' : ''}${rest.length ? PRIO.map(([k, t, col]) => { const L = sortJ(rest.filter(j => (j.prio || 'normaal') === k)); return L.length ? `<div class="grp"><span class="dot" style="background:${col}"></span><h3>Prioriteit ${t}</h3><span class="note">${L.length}</span></div><div class="list">${L.map(j => pJob(j)).join('')}</div>` : '' }).join('') : bij.length ? '' : '<div class="empty">Geen auto’s die naar de poetser moeten.</div>'}
  ${done.length ? `<details><summary>Klaar (${done.length})</summary><div class="list">${done.map(j => pJob(j)).join('')}</div><p><button class="btn s g" data-a="clean" data-c="poets">Afgevinkte opruimen</button></p></details>` : ''}`;
}
const jMenu = (t, id) => `<details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn"><button data-a="edit${t}" data-id="${esc(id)}">Bewerken</button><button class="rm" data-a="delitem" data-t="${t}" data-id="${esc(id)}">Verwijderen</button></div></details>`;
const jPic = j => { const c = carById(j.car_id), f = c && klein(c); return `<div class="jp${f ? '' : ' leeg'}">${f ? `<img src="${esc(f)}" data-alt="${esc(c.foto || '')}" onerror="fotoAlt(this)" alt="" loading="lazy">` : '<span aria-hidden="true">Geen foto</span>'}${j.status === 'klaar' ? '<span class="vk" aria-hidden="true">✓</span>' : ''}</div>` };
const jHead = j => `<div class="jt">${carById(j.car_id) ? `<a class="nl" href="${autoUrl(carById(j.car_id))}">${esc(jobCar(j))}</a>` : `<span>${esc(jobCar(j))}</span>`}${plate(carById(j.car_id)?.kenteken, 'sm')}</div>`;
function pJob(j, kleur) {
  const late = j.datum && j.status !== 'klaar' && j.datum < today();
  const col = kleur || (PRIO.find(p => p[0] === (j.prio || 'normaal')) || PRIO[1])[2];
  const meta = [j.datum ? `<span class="${late ? 'late' : ''}">Klaar vóór ${esc(dfmt(j.datum))}</span>` : '', j.door ? `<span>${who(j.door)}</span>` : ''].filter(Boolean).join('');
  return `<div class="job${j.status === 'klaar' ? ' done' : ''}" style="--bl:${col}">
  ${jPic(j)}
  <div class="jb">${jHead(j)}<div><span class="tag">${esc(j.doel || 'Poetsen')}</span></div>
  ${j.tekst ? `<p class="jtx">${esc(j.tekst)}</p>` : ''}${meta ? `<div class="jm">${meta}</div>` : ''}</div>
  <div class="jr"><div class="seg">${PST.map(([k, t]) => `<button data-a="st" data-c="poets" data-s="${k}" data-id="${esc(j.id)}" aria-pressed="${j.status === k}">${t}</button>`).join('')}</div>${jMenu('poets', j.id)}</div></div>`;
}
function vDeuk() {
  const open = [...S.deuk].sort((a, b) => (a.datum || '9').localeCompare(b.datum || '9') || String(a.gemaakt).localeCompare(String(b.gemaakt)));
  return `<div class="bar"><h2>Restyler</h2><button class="btn" data-a="deuk">Auto naar restyler</button>${open.length ? `<button class="btn g print" data-a="deukprint">Printen / PDF</button><button class="btn g bin" data-a="deukalles">Verwijder lijst</button>` : ''}</div>
  <p class="note" style="margin:-10px 0 20px">Auto’s waar de uitdeuker naar moet kijken. Eén auto weghalen? Tik op <strong>⋯</strong> en kies <strong>Verwijderen</strong>.</p>
  ${open.length ? `<div class="list">${open.map(dJob).join('')}</div>` : '<div class="empty">Geen auto’s voor de uitdeuker.</div>'}`;
}
function dJob(j) {
  const meta = [j.datum ? `<span>Gepland ${esc(dfmt(j.datum))}</span>` : '', j.door ? `<span>${who(j.door)}</span>` : ''].filter(Boolean).join('');
  return `<div class="job" style="--bl:var(--primary)">
  ${jPic(j)}
  <div class="jb">${jHead(j)}${(j.delen || []).length ? `<div class="jsch">${carSvg(j.delen, false)}<ul class="dlist">${j.delen.map(id => `<li><strong>${esc(deelNaam(id))}</strong>${j.toel?.[id] ? `<span>${esc(j.toel[id])}</span>` : ''}</li>`).join('')}</ul></div>` : ''}${j.schade ? `<p class="jtx">${esc(j.schade)}</p>` : ''}${meta ? `<div class="jm">${meta}</div>` : ''}</div>
  <div class="jr">${jMenu('deuk', j.id)}</div></div>`;
}

function vAccu() {
  // Aan de lader bovenaan (eerst vol eerst), daarna van minst vol naar volst
  const vol = a => a.left / Math.max(1, a.n);
  const qa = norm(S.qa);
  const L = S.cars.map(c => [c, accu(c)]).filter(([c, a]) => a && (!qa || norm([c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ')).includes(qa))).sort(([x, a], [y, b]) => (!!b.laadt - !!a.laadt) || (a.laadt ? a.rest - b.rest : vol(a) - vol(b) || a.left - b.left) || cName(x).localeCompare(cName(y)));
  const LL = L.filter(([, a]) => a.laadt), LR = L.filter(([, a]) => !a.laadt && !a.druppel), LD = L.filter(([, a]) => a.druppel);
  const LV = S.cars.filter(c => c.verhuur && !c.verkocht && !c.verborgen && c.online !== false && (!qa || norm([c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ')).includes(qa))).sort((x, y) => cName(x).localeCompare(cName(y))).map(c => [c, null]);
  const nu = L.filter(([, a]) => !a.laadt && !a.druppel && a.left <= 1).length, laadt = L.filter(([, a]) => a.laadt).length;
  return `<div class="bar"><h2>12V</h2><div class="zk zka"><input type="search" id="qa" placeholder="Zoek merk, model, kenteken…" value="${esc(S.qa)}" aria-label="Zoeken"><button type="button" class="wis" data-a="wisqa" aria-label="Zoekveld leegmaken" title="Leegmaken"${S.qa ? '' : ' hidden'}></button></div></div>${volBanner()}
  <p class="note" style="margin:-10px 0 20px">Alle auto’s in voorraad, de accu die als eerste aan de lader moet staat bovenaan. ${nu ? `<strong class="late">${nu} auto${nu > 1 ? '’s moeten' : ' moet'} vandaag, morgen of al eerder aan de lader.</strong>` : 'Geen accu’s die vandaag of morgen geladen moeten worden.'}${laadt ? ` ${laadt} auto${laadt > 1 ? '’s staan' : ' staat'} aan de lader.` : ''} Zet je een auto aan de lader: tik op <strong>Aan het laden</strong>. Na 4 uur krijg je een melding dat hij vol is; haal hem dan van de lader en tik op het <strong>groene vinkje</strong>.</p>
  ${L.length || LV.length ? `<div class="list">${[LL, LR, LD, LV].filter(g => g.length).map(g => g.map(([c, a]) => a ? aRow(c, a) : vhRow(c)).join('')).join('<hr class="sep" aria-hidden="true">')}</div>` : `<div class="empty">${S.qa ? 'Geen auto gevonden.' : 'Geen auto’s in voorraad.'}</div>`}`;
}
function vhRow(c) {
  const f = klein(c);
  return `<div class="ac verhuur">
  <div class="jp${f ? '' : ' leeg'}">${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : '<span aria-hidden="true">Geen foto</span>'}<span class="lbl">Verhuur</span></div>
  <div class="jb"><div class="jt"><a class="nl" href="${autoUrl(c)}">${esc(cName(c))}</a>${c.verkocht ? '<span class="tag k vk">Verkocht</span>' : ''}${plate(c.kenteken, 'sm')}</div>
  <div class="ast">In de verhuur · hoeft niet geladen te worden</div></div>
  <div class="jr"><details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn"><button data-a="verhuur" data-id="${esc(c.id)}">Niet meer in de verhuur</button></div></details></div></div>`;
}
function aRow(c, a) {
  const f = klein(c), cls = accuCls(a);
  return `<div class="ac ${cls || 'ok'}">
  <div class="jp${f ? '' : ' leeg'}">${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : '<span aria-hidden="true">Geen foto</span>'}</div>
  <div class="jb"><div class="jt"><a class="nl" href="${autoUrl(c)}">${esc(cName(c))}</a>${c.verkocht ? '<span class="tag k vk">Verkocht</span>' : ''}${plate(c.kenteken, 'sm')}</div>
  <div class="ast"><span class="bat" style="--lvl:${accuLvl(a)}" aria-hidden="true"></span>${esc(accuTxt(a))}</div>
  <div class="jm">${a.druppel ? '<span>Telt pas weer af als hij van de druppellader af is</span>' : `<span>Laatst geladen <strong>${esc(dfmt(a.start))}</strong></span><span>Volgende keer <strong>${esc(dfmt(a.due))}</strong></span>`}${a.druppel ? '' : `<span>Elke ${a.n} dagen</span>`}</div></div>
  <div class="jr">${a.druppel ? '' : `<button class="btn s laad" data-a="acculaden" data-id="${esc(c.id)}" aria-pressed="${!!a.laadt}">${icoLaad}Aan het laden</button><button class="btn s vink" data-a="accunu" data-id="${esc(c.id)}" aria-label="Net opgeladen" title="Net opgeladen"></button>`}<details class="menu"><summary class="btn s g more" aria-label="Meer opties" title="Meer opties">⋯</summary><div class="mn"><button data-a="druppel" data-id="${esc(c.id)}">${a.druppel ? 'Van de druppellader gehaald' : 'Aan de druppellader'}</button>${a.druppel ? '' : `<button data-a="laadeerder" data-id="${esc(c.id)}">${a.laadt ? 'Starttijd laden aanpassen' : 'Al eerder aan de lader gezet'}</button>`}<button data-a="accu" data-id="${esc(c.id)}">Datum / interval aanpassen</button>${/^https:\/\//.test(c.url || '') ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">Bekijk op website</a>` : ''}</div></details></div></div>`;
}

/* ---------- Hoogvolt-accu (plug-in hybrides en elektrisch): alleen leeg / aan het laden / vol, geen interval ---------- */
// Alleen auto's met een stekker. De website noemt elke hybride 'Hybride', ook mild hybrides (bv. 35TFSI) die je niet kunt laden.
// Daarom een plug-in herkennen aan model/uitvoering: eHybrid, TFSIe, PHEV, GTE, P400e, 330e, 300 de, Recharge, 4xe, iV, Volvo T6/T8…
const PLUGIN = /plug-?\s?in|phev|e-?hybrid(?!e)|tfsi\s?e\b|\bgte\b|e-?tron|\d{2,3}\s?d?e\b|recharge|twin engine|\b4xe\b|\biv\b/i;
const metStekker = c => {
  const b = c?.brandstof || '', t = `${c?.model || ''} ${c?.uitvoering || ''}`;
  if (/plug-?\s?in/i.test(b)) return true;
  if (/hybride/i.test(b)) return PLUGIN.test(t) || (/volvo/i.test(c.merk || '') && /\bT[68]\b/.test(t));
  return /elektrisch/i.test(b);
};
function hv(c) {
  if (!c || !metStekker(c) || !inVoorraad(c) || (c.verhuur && !c.verkocht)) return null;
  const st = c.hv || 'leeg';
  return { st, sinds: c.hv_sinds || null };
}
const HVS = [['leeg', 'Leeg'], ['laadt', 'Aan het laden'], ['vol', 'Vol']];
const hvCls = h => h.st === 'vol' ? 'vol' : h.st === 'laadt' ? 'laadt' : 'nu';
const hvLvl = h => h.st === 'vol' ? 100 : h.st === 'laadt' ? 60 : 12;
const sindsTxt = d => { if (!d) return ''; const t = new Date(d), vandaag = t.toDateString() === new Date().toDateString(); return ' sinds ' + (vandaag ? klok(t.getTime()) : dfmt(d.slice(0, 10))) };
const hvTxt = h => h.st === 'vol' ? 'Hoogvolt vol' + sindsTxt(h.sinds) : h.st === 'laadt' ? 'Aan het laden' + sindsTxt(h.sinds) : 'Leeg · moet aan de lader';
const hvLeeg = () => S.cars.filter(c => hv(c)?.st === 'leeg');
function vHV() {
  const qh = norm(S.qh || '');
  const orde = { laadt: 0, leeg: 1, vol: 2 };
  const L = S.cars.map(c => [c, hv(c)]).filter(([c, h]) => h && (!qh || norm([c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ')).includes(qh))).sort(([x, a], [y, b]) => orde[a.st] - orde[b.st] || cName(x).localeCompare(cName(y)));
  const groepen = ['laadt', 'leeg', 'vol'].map(k => L.filter(([, h]) => h.st === k)).filter(g => g.length);
  const nl = L.filter(([, h]) => h.st === 'leeg').length, nlaadt = L.filter(([, h]) => h.st === 'laadt').length;
  return `<div class="bar"><h2>Hoogvolt-accu</h2><div class="zk zka"><input type="search" id="qh" placeholder="Zoek merk, model, kenteken…" value="${esc(S.qh || '')}" aria-label="Zoeken"><button type="button" class="wis" data-a="wisqh" aria-label="Zoekveld leegmaken" title="Leegmaken"${S.qh ? '' : ' hidden'}></button></div></div>
  <p class="note" style="margin:-10px 0 20px">De plug-in hybrides en elektrische auto’s in voorraad (geen gewone hybrides en geen verhuurauto’s). ${nl ? `<strong class="late">${nl} auto${nl > 1 ? '’s' : ''} met een lege accu.</strong>` : 'Alle hoogvolt-accu’s zijn geladen of aan het laden.'}${nlaadt ? ` ${nlaadt} aan de lader.` : ''} Zet de status per auto op <strong>Leeg</strong>, <strong>Aan het laden</strong> of <strong>Vol</strong>.</p>
  ${groepen.length ? `<div class="list">${groepen.map(g => g.map(([c, h]) => hvRow(c, h)).join('')).join('<hr class="sep" aria-hidden="true">')}</div>` : `<div class="empty">${S.qh ? 'Geen auto gevonden.' : 'Geen plug-in hybrides of elektrische auto’s in voorraad.'}</div>`}`;
}
function hvRow(c, h) {
  const f = klein(c);
  return `<div class="ac ${hvCls(h)}">
  <div class="jp${f ? '' : ' leeg'}">${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : '<span aria-hidden="true">Geen foto</span>'}</div>
  <div class="jb"><div class="jt"><a class="nl" href="${autoUrl(c)}">${esc(cName(c))}</a>${c.verkocht ? '<span class="tag k vk">Verkocht</span>' : ''}${plate(c.kenteken, 'sm')}</div>
  <div class="ast"><span class="bat hv" style="--lvl:${hvLvl(h)}" aria-hidden="true"></span>${esc(hvTxt(h))}</div></div>
  <div class="jr"><div class="seg">${HVS.map(([k, t]) => `<button data-a="hv" data-s="${k}" data-id="${esc(c.id)}" aria-pressed="${h.st === k}">${t}</button>`).join('')}</div></div></div>`;
}

/* ---------- auto openen: uitgebreide pagina met service, notitie en bestanden ---------- */
// Lijstfoto: scherpe 800 px-thumbnail uit de sync, anders het kleine voorbeeld van de website
const klein = c => c && /^https:\/\//.test(c.thumb || '') ? c.thumb : c && /^https:\/\//.test(c.foto || '') ? c.foto : '';
window.fotoAlt = img => { const a = img.dataset.alt; if (a && img.getAttribute('src') !== a) img.src = a };
// Laatste prijswijziging (bijgehouden door de database sinds 17 dec 2026)
const dLang = d => new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
function prijsWijz(c) {
  if (c.prijs == null) return '';
  if (c.prijs_gewijzigd && c.vorige_prijs != null) {
    const n = Math.round((Date.now() - new Date(c.prijs_gewijzigd)) / 864e5), om = c.prijs < c.vorige_prijs ? 'verlaagd' : 'verhoogd';
    return `<span class="pw ${om === 'verlaagd' ? 'neer' : 'op'}">Prijs ${om} op ${esc(dLang(c.prijs_gewijzigd))}${n > 0 ? ` <span class="pwd">(${n === 1 ? 'gisteren' : n + ' dagen geleden'})</span>` : ' <span class="pwd">(vandaag)</span>'}<br>was <s>${esc(eur(c.vorige_prijs))}</s> · ${c.prijs < c.vorige_prijs ? '−' : '+'}${esc(eur(Math.abs(c.prijs - c.vorige_prijs)))}</span>`;
  }
  const sinds = c.toegevoegd && new Date(c.toegevoegd) > new Date('2026-12-17') ? c.toegevoegd : '2026-12-17';
  return `<span class="pw" title="Prijswijzigingen worden bijgehouden sinds 17 december 2026">Prijs niet gewijzigd sinds ${esc(dLang(sinds))}</span>`;
}
const autoUrl = c => '#auto/' + encodeURIComponent(c.id);
// Website-foto in volle grootte: de sync bewaart het kleine voorbeeld (…/_380x240_crop…/foto.jpg); het origineel staat een map hoger
const groot = u => String(u || '').replace(/\/_\d+x\d+[^/]*\/(?=[^/]+$)/, '/');
// Laadt de grote foto niet, dan de kleine; lukt dat ook niet, dan 'Geen foto'
window.fotoFout = img => { const k = img.dataset.klein; if (k && img.getAttribute('src') !== k) { img.src = k; img.closest('a')?.setAttribute('href', k) } else { img.closest('.kopfoto')?.classList.add('leeg'); img.closest('a')?.remove() } };
const BUCKET = 'auto-bestanden';
// soort: [sleutel, naam, kop op de pagina]
const SOORT = { foto: ['foto', 'Foto’s'], historie: ['historie', 'Historie'], prijsopgave: ['prijsopgave', 'Prijsopgave'], verkoop: ['verkoop', 'Verkoopdocumenten'], overig: ['overig', 'Overig'] };
const isBeeld = b => /^image\//.test(b.mime || '') || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(b.naam);
const mb = n => !n ? '' : n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' kB' : (n / 1e6).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' MB';
const servDagen = c => c.service_datum ? dDiff(c.service_datum, today()) : null;
const servWanneer = n => n < 0 ? `${-n} dag${n < -1 ? 'en' : ''} geleden` : n === 0 ? 'vandaag' : n === 1 ? 'morgen' : `over ${n} dagen`;
const servTag = c => { const n = servDagen(c); return n != null && n <= 30 ? `<span class="tag serv${n < 0 ? ' laat' : ''}">Service ${esc(dfmt(c.service_datum))}</span>` : '' };

// Tijdelijke, beveiligde links naar de bestanden (alleen voor ingelogde teamleden), 1 uur geldig
const URLS = new Map();
const urlVan = pad => { const x = URLS.get(pad); return x && x.t > Date.now() ? x.u : '' };
async function vulUrls() {
  const els = [...document.querySelectorAll('#main [data-pad]')], nodig = [...new Set(els.map(e => e.dataset.pad).filter(p => !urlVan(p)))];
  if (nodig.length) {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(nodig, 3600);
    if (error) return console.warn(error);
    (data || []).forEach(d => d.signedUrl && URLS.set(d.path, { u: d.signedUrl, t: Date.now() + 3300e3 }));
  }
  document.querySelectorAll('#main [data-pad]').forEach(e => { const u = urlVan(e.dataset.pad); if (!u) return; if (e.tagName === 'IMG') { if (e.getAttribute('src') !== u) e.src = u } else e.href = u });
}

function vAuto(id) {
  const c = carById(id);
  if (!c) return `<button class="terug" data-a="terug">Terug</button><div class="empty">${S.cars.length ? 'Deze auto staat niet (meer) in de app.' : 'Laden…'}</div>`;
  const a = accu(c), h = hv(c), p = openJobs(S.poets, c.id), dk = S.deuk.filter(j => j.car_id === c.id);
  const B = S.bestanden.filter(b => b.car_id === c.id).sort((x, y) => String(y.gemaakt).localeCompare(String(x.gemaakt)));
  const per = k => B.filter(b => (SOORT[b.soort] ? b.soort : 'overig') === k);
  const f = /^https:\/\//.test(c.foto || '') ? c.foto : '', ftop = per('foto')[0];
  const n = servDagen(c);
  const up = k => S.up[c.id + '|' + k] ? `<p class="note upl"><span class="spin" aria-hidden="true"></span>Bezig met uploaden (${S.up[c.id + '|' + k]})…</p>` : '';
  const upBtn = (k, t) => `<button class="btn s g plus" data-a="upload" data-soort="${k}" data-id="${esc(c.id)}">${t}</button>`;
  const status = [
    a ? `<li><span class="bat" style="--lvl:${accuLvl(a)}" aria-hidden="true"></span><span><strong>12V</strong> ${esc(accuTxt(a))}${a.druppel ? '' : ` · laatst geladen ${esc(dfmt(a.start))}`}</span><a href="#accu">Naar 12V</a></li>` : c.verhuur ? '<li><span><strong>Verhuur</strong> hoeft niet geladen te worden</span></li>' : '',
    h ? `<li><span class="bat hv" style="--lvl:${hvLvl(h)}" aria-hidden="true"></span><span><strong>Hoogvolt</strong> ${esc(hvTxt(h))}</span><a href="#hv">Naar Hoogvolt</a></li>` : '',
    p.length ? `<li><span class="dot" style="background:var(--bij)"></span><span><strong>Poetser</strong> ${esc(PST.find(s => s[0] === p[0].status)?.[1] || '')} · ${esc(p[0].doel || 'Poetsen')}${p[0].datum ? ` · klaar vóór ${esc(dfmt(p[0].datum))}` : ''}</span><a href="#poetser">Naar Poetser</a></li>` : '',
    dk.length ? `<li><span class="dot" style="background:#f07a1a"></span><span><strong>Restyler</strong> ${esc((dk[0].delen || []).map(deelNaam).join(', ') || dk[0].schade || 'op de lijst')}</span><a href="#uitdeuk">Naar Restyler</a></li>` : ''
  ].filter(Boolean).join('');
  const rij = b => `<div class="bst"><span class="bi${b.mime === 'application/pdf' || /\.pdf$/i.test(b.naam) ? ' pdf' : ''}" aria-hidden="true">${/\.pdf$/i.test(b.naam) || b.mime === 'application/pdf' ? 'PDF' : isBeeld(b) ? 'FOTO' : 'BEST'}</span>
    <div class="bn"><a data-pad="${esc(b.pad)}" href="${esc(urlVan(b.pad) || '#auto-bestand')}" target="_blank" rel="noopener">${esc(b.naam)}</a><span class="js">${[dfmt(String(b.gemaakt).slice(0, 10)), who(b.door), mb(b.grootte)].filter(Boolean).join(' · ')}</span></div>${bMenu(b)}</div>`;
  const lijst = (k, leeg) => { const L = per(k); return L.length ? `<div class="bl">${L.map(rij).join('')}</div>` : `<p class="note">${leeg}</p>` };
  const fotos = per('foto');
  return `<button class="terug" data-a="terug">${S.terug && S.terug.h !== '#voorraad' ? 'Terug' : 'Terug naar voorraad'}</button>
  <section class="autokop${c.online === false || c.verkocht ? ' off' : ''}">
    <div class="kopfoto${f || ftop ? '' : ' leeg'}">${f ? `<a href="${esc(groot(f))}" target="_blank" rel="noopener" title="Foto groot bekijken"><img src="${esc(groot(f))}" data-klein="${esc(f)}" alt="" referrerpolicy="no-referrer" decoding="async" onerror="fotoFout(this)"></a>` : ftop ? `<img data-pad="${esc(ftop.pad)}" src="${esc(urlVan(ftop.pad))}" alt="">` : '<span>Geen foto</span>'}${c.verkocht ? '<span class="lbl">Verkocht</span>' : c.online === false ? '<span class="lbl">Offline</span>' : c.verhuur ? '<span class="lbl">Verhuur</span>' : ''}</div>
    <div class="kopinfo">
      <div class="row top1"><h2>${esc(cName(c))}</h2><div class="prijsb"><span class="price">${esc(eur(c.prijs))}</span>${prijsWijz(c)}</div></div>
      ${c.uitvoering ? `<div class="uitv">${esc(c.uitvoering)}</div>` : ''}
      <div class="meta">${[c.jaar, km(c.km), c.brandstof, c.transmissie, c.vermogen, c.kleur].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
      <div class="row">${plate(c.kenteken, 'big')}${c.bron !== 'advertentie' ? '<span class="tag">Handmatig</span>' : ''}${servTag(c)}</div>
      <div class="kopknop"><button class="btn s" data-a="editcar" data-id="${esc(c.id)}">Bewerken</button><button class="btn s g" data-a="poets" data-id="${esc(c.id)}">Poetser</button><button class="btn s g" data-a="deuk" data-id="${esc(c.id)}">Restyler</button>${/^https:\/\//.test(c.url || '') ? `<a class="btn s g web" href="${esc(c.url)}" target="_blank" rel="noopener" title="Bekijk advertentie op de website" aria-label="Bekijk advertentie op de website"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg></a>` : ''}${carMenu(c, a, false)}</div>
    </div>
  </section>
  <div class="autokolom">
    <section class="pnl" data-drop="prijsopgave" data-id="${esc(c.id)}"><div class="pk"><h3>Aankomende service</h3><button class="btn s g" data-a="servform" data-id="${esc(c.id)}">${c.service_datum || c.service_notitie ? 'Aanpassen' : 'Plannen'}</button></div>
      ${c.service_datum ? `<div class="sv${n < 0 ? ' laat' : n <= 7 ? ' bijna' : ''}"><strong>${esc(new Date(c.service_datum + 'T12:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</strong><span>${servWanneer(n)}</span></div>` : '<p class="note">Nog geen datum gepland.</p>'}
      ${c.service_notitie ? `<p class="jtx">${esc(c.service_notitie)}</p>` : ''}
      <div class="sub"><div class="lab">Prijsopgave</div>${upBtn('prijsopgave', 'Prijsopgave toevoegen')}</div>
      ${lijst('prijsopgave', 'Nog geen prijsopgave toegevoegd.')}${up('prijsopgave')}</section>
    <section class="pnl"><div class="pk"><h3>Notitie</h3><button class="btn s g" data-a="editcar" data-id="${esc(c.id)}">Aanpassen</button></div>
      ${c.notitie ? `<p class="jtx">${esc(c.notitie)}</p>` : '<p class="note">Geen notitie. Bijv. waar de auto staat of waar de sleutel ligt.</p>'}
      ${status ? `<div class="sub"><div class="lab">Status</div></div><ul class="stl">${status}</ul>` : ''}</section>
  </div>
  <section class="pnl" data-drop="verkoop" data-id="${esc(c.id)}"><div class="pk"><h3>Verkoop</h3><button class="btn s g" data-a="offerte" data-id="${esc(c.id)}">Offerte</button><button class="btn s" data-a="koopovk" data-id="${esc(c.id)}">Koopovereenkomst</button></div>
    ${lijst('verkoop', 'Maak hier een offerte of koopovereenkomst. De gegevens van de auto komen van de site, een inruilauto zoek je op kenteken op.')}${up('verkoop')}</section>
  <section class="pnl" data-drop="foto" data-id="${esc(c.id)}"><div class="pk"><h3>Foto’s${fotos.length ? ` <span class="note">${fotos.length}</span>` : ''}</h3>${upBtn('foto', 'Foto toevoegen')}</div>
    ${fotos.length ? `<div class="fg">${fotos.map(b => `<div class="ftl"><a data-pad="${esc(b.pad)}" href="${esc(urlVan(b.pad) || '#auto-bestand')}" target="_blank" rel="noopener" title="${esc(b.naam)}"><img data-pad="${esc(b.pad)}" src="${esc(urlVan(b.pad))}" alt="${esc(b.naam)}" loading="lazy" onerror="this.parentNode.classList.add('stuk')"></a>${bMenu(b)}</div>`).join('')}</div>` : '<p class="note">Nog geen eigen foto’s. Op je telefoon kun je direct een foto maken.</p>'}${up('foto')}</section>
  <section class="pnl" data-drop="historie" data-id="${esc(c.id)}"><div class="pk"><h3>Historie</h3>${upBtn('historie', 'Historie toevoegen')}</div>
    ${lijst('historie', 'Nog geen onderhoudshistorie. Voeg bijvoorbeeld de PDF uit het dealersysteem toe.')}${up('historie')}</section>
  ${per('overig').length || S.up[c.id + '|overig'] ? `<section class="pnl" data-drop="overig" data-id="${esc(c.id)}"><div class="pk"><h3>Overige bestanden</h3>${upBtn('overig', 'Bestand toevoegen')}</div>${lijst('overig', '')}${up('overig')}</section>` : `<p class="note">Ander bestand, zoals een keuringsrapport? <button class="lnk" data-a="upload" data-soort="overig" data-id="${esc(c.id)}">Voeg het toe</button>. Je kunt bestanden ook op een vak slepen.</p>`}`;
}
const bMenu = b => `<details class="menu"><summary class="btn s g more" aria-label="Opties voor ${esc(b.naam)}" title="Meer opties">⋯</summary><div class="mn"><a data-pad="${esc(b.pad)}" href="${esc(urlVan(b.pad) || '#auto-bestand')}" target="_blank" rel="noopener">Openen</a>${Object.values(SOORT).filter(([k]) => k !== b.soort && (k !== 'foto' || isBeeld(b))).map(([k, t]) => `<button data-a="soortbestand" data-s="${k}" data-id="${esc(b.id)}">Verplaats naar ${t}</button>`).join('')}<button class="rm" data-a="delbestand" data-id="${esc(b.id)}">Verwijderen</button></div></details>`;

// Link nog niet klaar (net geladen)? Eerst een beveiligde link ophalen, dan openen
document.addEventListener('click', async e => {
  const l = e.target.closest?.('a[data-pad]'); if (!l || urlVan(l.dataset.pad)) return;
  e.preventDefault(); const win = window.open('', '_blank');
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(l.dataset.pad, 3600);
  if (data?.signedUrl) { URLS.set(l.dataset.pad, { u: data.signedUrl, t: Date.now() + 3300e3 }); if (win) win.location = data.signedUrl; else location.href = data.signedUrl } else { win?.close(); toast('Bestand openen lukte niet') }
}, true);
// Bestanden kiezen of slepen en uploaden
const fileIn = Object.assign(document.createElement('input'), { type: 'file', multiple: true, hidden: true });
document.body.append(fileIn);
function kiesBestand(carId, soort) {
  fileIn.accept = soort === 'foto' ? 'image/*' : 'application/pdf,image/*';
  fileIn.onchange = () => { const L = [...fileIn.files]; fileIn.value = ''; if (L.length) upload(carId, soort, L) };
  fileIn.click();
}
// Foto's verkleinen (max 2560 px, JPEG) zodat ze snel laden en weinig ruimte innemen
async function maakKlein(f) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) || f.size < 600e3) return f;
  try {
    const bm = await createImageBitmap(f), m = 2560, sc = Math.min(1, m / Math.max(bm.width, bm.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc);
    cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height); bm.close?.();
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .85));
    return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  } catch { return f }
}
const MIME_OK = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf)$/;
async function upload(carId, soort, files) {
  const k = carId + '|' + soort, ok = [];
  for (const [i, f0] of files.entries()) {
    S.up[k] = files.length > 1 ? `${i + 1} van ${files.length}` : f0.name; render();
    const f = await maakKlein(f0), type = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.hei[cf]$/i.test(f.name) ? 'image/heic' : '');
    if (!MIME_OK.test(type)) { toast(`${f0.name}: alleen foto’s en PDF’s`); continue }
    if (f.size > 25e6) { toast(`${f0.name} is te groot (max. 25 MB)`); continue }
    const ext = (f.name.match(/\.([a-z0-9]{1,5})$/i)?.[1] || (type === 'application/pdf' ? 'pdf' : 'jpg')).toLowerCase();
    const pad = `${carId.replace(/[^\w-]/g, '_')}/${crypto.randomUUID()}.${ext}`;
    const { error } = await sb.storage.from(BUCKET).upload(pad, f, { contentType: type, cacheControl: '3600' });
    if (error) { console.error(error); toast('Uploaden lukte niet: ' + f0.name); continue }
    const s = isBeeld({ mime: type, naam: f.name }) || soort !== 'foto' ? soort : 'overig';
    if (await w(ins('bestanden', { car_id: carId, pad, naam: f0.name, soort: s, mime: type, grootte: f.size, door: me }))) ok.push(f0.name);
    else await sb.storage.from(BUCKET).remove([pad]);
  }
  delete S.up[k];
  await load('bestanden'); render();
  if (ok.length) toast(ok.length > 1 ? `${ok.length} bestanden toegevoegd` : `${ok[0]} toegevoegd`);
}
async function wisBestanden(carId) {
  const L = S.bestanden.filter(b => b.car_id === carId).map(b => b.pad);
  if (L.length) { const { error } = await sb.storage.from(BUCKET).remove(L); if (error) console.warn(error) }
}
// Slepen naar een vak (computer)
document.addEventListener('dragover', e => { const z = e.target.closest?.('[data-drop]'); if (z && e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); document.querySelectorAll('.pnl.drag').forEach(x => x !== z && x.classList.remove('drag')); z.classList.add('drag') } });
document.addEventListener('dragleave', e => { const z = e.target.closest?.('[data-drop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('drag') });
document.addEventListener('drop', e => { const z = e.target.closest?.('[data-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('drag'); const L = [...(e.dataTransfer?.files || [])]; if (L.length) upload(z.dataset.id, z.dataset.drop, L) });

function servForm(c) {
  if (!c) return;
  modal(`<h2>Aankomende service · ${esc(cName(c))}</h2>
  <label class="w">Datum<input type="date" name="datum"></label>
  <label class="w">Wat moet er gebeuren<textarea name="notitie" rows="3" placeholder="Bijv. grote beurt, distributieriem, APK, remmen voor"></textarea></label>
  <p class="note w">De prijsopgave voeg je toe op de pagina van de auto. Is de service gedaan? Kies <strong>Verwijderen</strong>: datum en omschrijving worden dan gewist, de bestanden blijven staan.</p>`, async d => {
    const data = { service_datum: nul(d.datum), service_notitie: nul(d.notitie.trim()) };
    Object.assign(c, data); render();
    if (await w(upd('cars', c.id, data), data.service_datum ? 'Service gepland op ' + dfmt(data.service_datum) : 'Opgeslagen')) { await load('cars'); render() }
  }, c.service_datum || c.service_notitie ? async () => { Object.assign(c, { service_datum: null, service_notitie: null }); render(); if (await w(upd('cars', c.id, { service_datum: null, service_notitie: null }), 'Service gewist')) { await load('cars'); render() } } : null);
  fv('datum', c.service_datum); fv('notitie', c.service_notitie);
}

/* ---------- koopovereenkomst en offerte (PDF in de browser, gegevens van de site + RDW) ---------- */
const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
const RDW = 'https://opendata.rdw.nl/resource/';
const kKaal = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function kStreep(raw) {
  const k = kKaal(raw), vorm = [...k].map(c => /[A-Z]/.test(c) ? 'L' : 'D').join('');
  const P = { LLDDDD: [2, 4], DDDDLL: [2, 4], DDLLDD: [2, 4], LLDDLL: [2, 4], LLLLDD: [2, 4], DDLLLL: [2, 4], DDLLLD: [2, 5], DLLLDD: [1, 4], LLDDDL: [2, 5], LDDDLL: [1, 4], LLLDDL: [3, 5], LDDLLL: [1, 3], DLLDDD: [1, 3], DDDLLD: [3, 5] }[vorm];
  return P ? `${k.slice(0, P[0])}-${k.slice(P[0], P[1])}-${k.slice(P[1])}` : k;
}
const ymd = s => s && /^\d{8}$/.test(s) ? `${s.slice(6, 8)}-${s.slice(4, 6)}-${s.slice(0, 4)}` : '';
const vandaagNL = () => new Date().toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Amsterdam' }).replace(/\//g, '-');
const bedrag = v => { const s = String(v ?? '').replace(/[€\s]/g, '').replace(/,-$/, ''); if (!s) return null; const n = Number(/,/.test(s) ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); return isNaN(n) ? null : n };
const euro2 = n => n == null ? '' : n.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ACR = new Set(['TSI', 'TFSI', 'TDI', 'GTI', 'GTD', 'GTE', 'GTX', 'RS', 'AMG', 'CDI', 'HDI', 'TDCI', 'DSG', 'SUV', 'GT', 'TCE', 'DCI', 'BLUEHDI', 'PHEV', 'HEV', 'EV', 'XC', 'SQ', 'RSQ', 'CLA', 'GLA', 'GLC', 'GLE', 'BMW', 'MINI', 'VW', 'ID', 'CUPRA', 'SEAT']);
const netjes = t => String(t || '').split(/\s+/).filter(Boolean).map(w => ACR.has(w) || /\d/.test(w) || w.length < 2 ? w : w[0] + w.slice(1).toLowerCase()).join(' ').replace(/\bMini\b/, 'MINI').replace(/\bCupra\b/, 'CUPRA').replace(/\bSeat\b/, 'SEAT').replace(/\bBmw\b/, 'BMW');
// Model van een eigen auto: model + motor tot en met de pk's, bv. "A6 Avant 55TFSIe/367pk"
function modelPk(c) {
  const m = String(c.model || '').trim(), u = String(c.uitvoering || '').trim(), t = u.match(/^(.*?\d+\s*pk)\b/i)?.[1];
  if (t) { const ws = m.split(' '), uw = t.split(' '); while (uw.length > 1 && ws.length && ws[ws.length - 1].toLowerCase() === uw[0].toLowerCase()) uw.shift(); return `${m} ${uw.join(' ')}`.trim() }
  const pk = String(c.vermogen || '').match(/\d+/)?.[0];
  return pk ? `${m}${u ? ' ' + u.split(' ')[0] : ''}/${pk}pk`.trim() : [m, u].filter(Boolean).join(' ');
}
async function rdw(kenteken) {
  const k = kKaal(kenteken); if (k.length < 4) throw new Error('Vul een kenteken in');
  const [v, b] = await Promise.all([fetch(`${RDW}m9d7-ebf2.json?kenteken=${k}`).then(r => r.json()), fetch(`${RDW}8ys7-d773.json?kenteken=${k}`).then(r => r.json()).catch(() => [])]);
  if (!v?.length) throw new Error(`Kenteken ${kStreep(k)} niet gevonden bij de RDW`);
  const x = v[0], kw = Math.max(0, ...b.map(f => Number(f.nettomaximumvermogen) || 0)), kwE = Math.max(0, ...b.map(f => Number(f.netto_max_vermogen_elektrisch) || 0));
  const pk = Math.round((kw || kwE) * 1.36), cc = Number(x.cilinderinhoud) || 0;
  const merk = netjes(x.merk), hb = netjes(String(x.handelsbenaming || '').replace(new RegExp('^' + (x.merk || '').replace(/[^\w]/g, '.') + '\\s+', 'i'), ''));
  const motor = cc ? (cc / 1000).toFixed(1) : '';
  return {
    kenteken: kStreep(k), merk, model: pk ? `${hb} ${motor}/${pk}pk`.replace(/\s+\//, '/').trim() : hb,
    kleur: x.eerste_kleur ? netjes(x.eerste_kleur) : '', datum1: ymd(x.datum_eerste_toelating), jaar: (x.datum_eerste_toelating || '').slice(0, 4),
    brandstof: [...new Set(b.map(f => f.brandstof_omschrijving).filter(Boolean))].join(' / '), apk: ymd(x.vervaldatum_apk),
    hybrideLet: b.length > 1
  };
}
const verkoperNaam = () => { try { const n = localStorage.getItem('verkoper'); if (n) return n } catch { } return /^m\.timmer@/i.test(me) ? 'Maarten Timmer' : me.split('@')[0].split(/[._-]/).filter(Boolean).map(s => s[0].toUpperCase() + s.slice(1)).join(' ') };
const conceptKey = id => 'doc-' + id;
const leesConcept = id => { try { return JSON.parse(localStorage.getItem(conceptKey(id)) || '{}') } catch { return {} } };

function docForm(c, soort) {
  if (!c) return;
  const off = soort === 'offerte', d0 = leesConcept(c.id);
  const veld = (n, l, extra = '') => `<label>${l}<input name="${n}"${extra}></label>`;
  modal(`<h2>${off ? 'Offerte' : 'Koopovereenkomst'} · ${esc(cName(c))}</h2>
  <fieldset class="w fs"><legend>Klant <span class="note">(mag leeg blijven)</span></legend>
    ${veld('k_naam', 'Naam', ' autocomplete="off"')}${veld('k_tel', 'Telefoonnummer', ' inputmode="tel"')}
    <label class="w">Adres<input name="k_adres"></label>${veld('k_pc', 'Postcode + woonplaats')}${veld('k_mail', 'E-mailadres', ' type="email"')}</fieldset>
  <fieldset class="w fs"><legend>Aan u verkocht</legend>
    ${veld('merk', 'Merk')}${veld('kenteken', 'Kenteken', ' autocapitalize="characters"')}<label class="w">Model<input name="model"></label>
    ${veld('kleur', 'Kleur')}${veld('km', 'Kilometerstand')}<label>Datum deel 1<input name="datum1" placeholder="dd-mm-jjjj"></label>
    <label>${off ? 'Verkoopprijs' : 'Uw prijs'} (€)<input name="prijs" inputmode="decimal" placeholder="${c.prijs ? esc(euro2(c.prijs)) + ' op de site' : ''}"></label>
    <p class="note w" id="d1hint">Datum deel 1 is de datum eerste toelating volgens de RDW. Wijkt de bouwdatum af, pas hem dan aan.</p>
    <div class="w lab">Bijleveringen</div>
    ${[1, 2, 3].map(i => `<label class="bijo">Omschrijving<input name="b${i}" placeholder="${i === 1 ? 'Bijv. afleverpakket' : ''}"></label><label class="bijb">Bedrag (€)<input name="b${i}p" inputmode="decimal"></label>`).join('')}</fieldset>
  <fieldset class="w fs"><legend>Inruilauto</legend>
    <div class="w ink"><label>Kenteken<input name="i_kenteken" placeholder="AB-123-C" autocapitalize="characters" autocomplete="off"></label><button type="button" class="btn s" id="rdwzoek">Opzoeken</button></div>
    <p class="note w" id="rdwmsg">Vul het kenteken in en kies Opzoeken: merk, model, kleur en datum deel 1 komen van de RDW.</p>
    ${veld('i_merk', 'Merk')}${veld('i_kleur', 'Kleur')}<label class="w">Model<input name="i_model"></label>
    <label>Datum deel 1<input name="i_datum1" placeholder="dd-mm-jjjj"></label>${veld('i_km', 'Kilometerstand', ' inputmode="numeric"')}
    <label>Inruilprijs (€)<input name="i_prijs" inputmode="decimal"></label>
    <label class="w chk"><input type="checkbox" name="i_voorraad"> Inruilauto ook in de voorraad zetten</label></fieldset>
  ${off ? `<fieldset class="w fs"><legend>Offerte</legend><label>Geldig (dagen)<input name="geldig" inputmode="numeric" value="14"></label><label class="w">Opmerking<textarea name="opm" rows="2" placeholder="Bijv. inclusief APK en grote beurt"></textarea></label></fieldset>` : ''}
  <label>Datum<input name="datum" placeholder="dd-mm-jjjj"></label><label>Naam verkoper<input name="verkoper"></label>
  <p class="note w">${off ? 'De offerte' : 'De koopovereenkomst'} wordt als PDF gedownload en bewaard bij deze auto onder Verkoopdocumenten.${off ? '' : ' Prijsvelden die je leeg laat, blijven leeg op het formulier.'}</p>`,
  async d => { await maakDoc(c, soort, d) }, null, off ? 'Maak offerte' : 'Maak koopovereenkomst');
  frm.classList.add('breed');
  const vul = (n, v) => { const el = frm.elements[n]; if (el && v != null && v !== '') el.value = v };
  vul('merk', c.merk); vul('model', modelPk(c)); vul('kenteken', c.kenteken ? kStreep(c.kenteken) : ''); vul('kleur', c.kleur); vul('km', c.km ? Number(c.km).toLocaleString('nl-NL') + ' km' : '');
  if (off && c.prijs) vul('prijs', euro2(c.prijs));
  vul('datum', vandaagNL()); vul('verkoper', verkoperNaam());
  Object.entries(d0).forEach(([k, v]) => { if (/^(k_|i_)/.test(k) && k !== 'i_voorraad') vul(k, v) });
  // Datum deel 1 van de eigen auto via de RDW
  if (c.kenteken) rdw(c.kenteken).then(r => { if (!frm.elements.datum1?.value) vul('datum1', r.datum1); if (!frm.elements.kleur?.value) vul('kleur', r.kleur) }).catch(() => { const h = $('#d1hint'); if (h) h.textContent = 'Datum deel 1 kon niet bij de RDW worden opgehaald: vul hem zelf in.' });
  else { const h = $('#d1hint'); if (h) h.textContent = 'Geen kenteken bekend: vul kenteken en datum deel 1 zelf in.' }
  const zoek = async () => {
    const msg = $('#rdwmsg'), b = $('#rdwzoek'); b.disabled = true; msg.textContent = 'Opzoeken bij de RDW…';
    try {
      const r = await rdw(frm.elements.i_kenteken.value);
      frm.elements.i_kenteken.value = r.kenteken; ['merk', 'model', 'kleur', 'datum1'].forEach(k => frm.elements['i_' + k].value = r[k] || '');
      msg.innerHTML = `Gevonden: <strong>${esc(r.merk)} ${esc(r.model)}</strong>${r.brandstof ? ' · ' + esc(r.brandstof) : ''}${r.apk ? ' · APK tot ' + esc(r.apk) : ''}. ${r.hybrideLet ? 'Let op: bij een hybride geeft de RDW alleen het vermogen van de motor, controleer de pk’s. ' : ''}Kilometerstand en inruilprijs vul je zelf in.`;
      frm.elements.i_km.focus();
    } catch (e) { msg.textContent = e.message || 'Opzoeken lukte niet' }
    b.disabled = false;
  };
  $('#rdwzoek').onclick = zoek;
  frm.elements.i_kenteken.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); zoek() } });
  dlg.addEventListener('close', () => frm.classList.remove('breed'), { once: true });
}

const WIN = 'Â€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const pdfTxt = t => String(t ?? '').replace(/[−‐‑]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '').trim();

async function maakDoc(c, soort, d) {
  const off = soort === 'offerte';
  try { localStorage.setItem(conceptKey(c.id), JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => /^(k_|i_)/.test(k))))); localStorage.setItem('verkoper', d.verkoper || '') } catch { }
  toast(off ? 'Offerte maken…' : 'Koopovereenkomst maken…');
  try {
    const L = await import(PDFLIB);
    const bij = [1, 2, 3].map(i => ({ o: d['b' + i]?.trim(), p: bedrag(d['b' + i + 'p']) })).filter(b => b.o || b.p != null);
    const prijs = bedrag(d.prijs), inruil = bedrag(d.i_prijs);
    const sub = prijs != null ? prijs + bij.reduce((s, b) => s + (b.p || 0), 0) : null;
    const tot = sub != null ? sub - (inruil || 0) : null;
    const inrNaam = [d.i_merk, d.i_model].filter(Boolean).join(' ');
    const bytes = off ? await offertePdf(L, c, d, { bij, prijs, inruil, sub, tot, inrNaam }) : await koopPdf(L, d, { bij, prijs, inruil, sub, tot });
    const naam = `${off ? 'Offerte' : 'Koopovereenkomst'}_${(d.kenteken || cName(c)).replace(/[^\w-]+/g, '-')}_${(d.datum || vandaagNL()).replace(/[^\d-]/g, '')}.pdf`;
    const file = new File([bytes], naam, { type: 'application/pdf' });
    // Downloaden
    const u = URL.createObjectURL(file), a = Object.assign(document.createElement('a'), { href: u, download: naam });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60e3);
    // Bewaren bij de auto
    await upload(c.id, 'verkoop', [file]);
    // Inruilauto in de voorraad
    if (d.i_voorraad && (d.i_merk || d.i_kenteken)) {
      const r = { id: 'h-' + crypto.randomUUID(), bron: 'handmatig', online: true, door: me, merk: d.i_merk?.trim() || 'Inruilauto', model: nul((d.i_model || '').trim()), kenteken: nul((d.i_kenteken || '').trim()), kleur: nul((d.i_kleur || '').trim()), km: num(d.i_km), jaar: nul((d.i_datum1 || '').slice(-4)), notitie: `Inruil bij ${cName(c)}${d.k_naam ? ' (' + d.k_naam.trim() + ')' : ''}` };
      if (await w(ins('cars', r), 'Inruilauto in de voorraad gezet')) { await load('cars'); render() }
    }
  } catch (e) { console.error(e); toast('Maken lukte niet: ' + (e.message || e)) }
}

async function koopPdf(L, d, p) {
  const pdf = await L.PDFDocument.load(await (await fetch('sjablonen/koopovereenkomst.pdf')).arrayBuffer());
  const form = pdf.getForm(), font = await pdf.embedFont(L.StandardFonts.Helvetica);
  // Vaste letter (Helvetica 10) in alle velden; het sjabloon heeft de instelling vreemd gecodeerd
  form.getFields().forEach(f => { try { f.acroField.setDefaultAppearance('/Helv 10 Tf 0 g') } catch { } });
  const zet = (n, v) => { v = pdfTxt(v); if (!v) return; try { form.getTextField(n).setText(v) } catch (e) { console.warn(n, e) } };
  zet('Naam', d.k_naam); zet('Adres', d.k_adres); zet('Postcode + woonplaats', d.k_pc); zet('Telefoonnummer', d.k_tel); zet('E-mailadres', d.k_mail); zet('Datum', d.datum);
  zet('Merk', d.merk); zet('Model', d.model); zet('Kenteken', d.kenteken && kStreep(d.kenteken)); zet('Kleur', d.kleur); zet('Datum deel 1', d.datum1); zet('Kilometerstand', d.km);
  p.bij.forEach((b, i) => { zet(`Bijlevering 0${i + 1}`, b.o); zet(`Prijs bijlevering 0${i + 1}`, euro2(b.p)) });
  zet('Merk inkoop', d.i_merk); zet('Model inkoop', d.i_model); zet('Kenteken inkoop', d.i_kenteken && kStreep(d.i_kenteken)); zet('Kleur inkoop', d.i_kleur); zet('Datum deel 1 inkoop', d.i_datum1);
  zet('Kilometerstand inkoop', d.i_km && (/km/i.test(d.i_km) ? d.i_km : (num(d.i_km)?.toLocaleString('nl-NL') ?? d.i_km) + ' km'));
  zet('Inruilprijs', euro2(p.inruil));
  if (p.prijs != null) {
    zet('Uw prijs', euro2(p.prijs)); zet('Subtotaal', euro2(p.sub)); zet('Subtotaal aan u verkocht', euro2(p.sub));
    if (p.inruil != null) zet('Subtotaal van u in te kopen', '- ' + euro2(p.inruil));
    zet('Totaalprijs', euro2(p.tot));
  }
  zet('Naam van de klant', d.k_naam); zet('Naam van de verkoper', d.verkoper); zet('Datum klant', d.datum); zet('Datum verkoper', d.datum);
  form.updateFieldAppearances(font);
  return pdf.save();
}

async function offertePdf(L, c, d, p) {
  const { PDFDocument, StandardFonts, rgb } = L;
  const pdf = await PDFDocument.create(), tpl = await PDFDocument.load(await (await fetch('sjablonen/koopovereenkomst.pdf')).arrayBuffer());
  const kop = await pdf.embedPage(tpl.getPage(0), { left: 0, bottom: 772, right: 595.276, top: 841.89 });
  const F = await pdf.embedFont(StandardFonts.Helvetica), B = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.276, X0 = 28.5, X1 = W - 28.5, zwart = rgb(.11, .11, .11), grijs = rgb(.55, .55, .55), lijn = rgb(.86, .86, .86), vlak = rgb(.925, .925, .925), blauw = rgb(.1, .36, .66);
  let pg, y;
  const nieuw = () => { pg = pdf.addPage([W, 841.89]); pg.drawPage(kop, { x: 0, y: 772 }); y = 750 };
  const t = (s, x, yy, o = {}) => { s = pdfTxt(s); if (!s) return; const f = o.b ? B : F, size = o.s || 10; const xx = o.r ? x - f.widthOfTextAtSize(s, size) : x; pg.drawText(s, { x: xx, y: yy, size, font: f, color: o.c || zwart }) };
  const past = (s, f, size, max) => { s = pdfTxt(s); while (s && f.widthOfTextAtSize(s, size) > max) s = s.slice(0, -2) + '…'; return s };
  const wrap = (s, f, size, max) => { const out = []; let r = ''; for (const wd of pdfTxt(s).split(/\s+/)) { const tr = r ? r + ' ' + wd : wd; if (f.widthOfTextAtSize(tr, size) > max && r) { out.push(r); r = wd } else r = tr } if (r) out.push(r); return out };
  const blok = (titel, h) => { if (y - h - 34 < 70) nieuw(); pg.drawRectangle({ x: X0, y: y - 28, width: X1 - X0, height: 28, color: vlak }); t(titel.toUpperCase(), 43, y - 18, { b: true, s: 8.5 }); pg.drawRectangle({ x: X0, y: y - 28 - h, width: X1 - X0, height: h, borderColor: vlak, borderWidth: 1.2 }); const top = y - 28; y = y - 28 - h - 12; return top };
  const rij = (yy, l, v, xl = 43, xv = 208, xe = 553) => { t(l, xl, yy, { c: grijs, s: 9 }); pg.drawLine({ start: { x: xl, y: yy - 6 }, end: { x: xv - 20, y: yy - 6 }, thickness: .6, color: lijn }); t(past(v, F, 10, xe - xv), xv, yy); pg.drawLine({ start: { x: xv, y: yy - 6 }, end: { x: xe, y: yy - 6 }, thickness: .6, color: lijn }) };
  nieuw();
  // Titel en kenmerken
  const nr = 'OF-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 900) + 100);
  const dt = d.datum || vandaagNL(), [dd, mm, jj] = dt.split('-').map(Number), geldig = new Date(jj || 2026, (mm || 1) - 1, (dd || 1) + (num(d.geldig) || 14)).toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
  t('OFFERTE', X0 - 1, y - 18, { b: true, s: 26 }); t('UW AANBOD, ZWART OP WIT', X0, y - 34, { s: 9.5 });
  [['Offertenummer', nr], ['Datum', dt], ['Geldig tot', geldig]].forEach(([l, v], i) => { t(l, 420, y - 8 - i * 13, { c: grijs, s: 8.5 }); t(v, X1 - 13, y - 8 - i * 13, { s: 8.5, r: true }) });
  y -= 58;
  // Klant
  const kl = [['Naam', d.k_naam], ['Adres', d.k_adres], ['Postcode + woonplaats', d.k_pc], ['Telefoonnummer', d.k_tel], ['E-mailadres', d.k_mail]].filter(x => x[1]?.trim());
  if (kl.length) { const top = blok('Uw gegevens', kl.length * 21 + 14); kl.forEach(([l, v], i) => rij(top - 22 - i * 21, l, v)) }
  // Auto met foto
  const specs = [['Merk', d.merk], ['Model', d.model], ['Kenteken', d.kenteken && kStreep(d.kenteken)], ['Bouwjaar', c.jaar], ['Kilometerstand', d.km], ['Brandstof', c.brandstof], ['Transmissie', c.transmissie], ['Kleur', d.kleur]].filter(x => x[1]);
  let img = null;
  for (const u of [c.thumb, c.foto].filter(x => /^https:/.test(x || ''))) { try { const r = await fetch(u); if (r.ok) { img = await pdf.embedJpg(await r.arrayBuffer()); break } } catch { } }
  const hA = Math.max(specs.length * 21 + 14, img ? 150 : 0), topA = blok('Aan u aangeboden', hA);
  const xl = img ? 245 : 43, xv = img ? 340 : 208;
  if (img) { const bw = 190, bh = bw * img.height / img.width; pg.drawImage(img, { x: 43, y: topA - 12 - Math.min(bh, hA - 24), width: bw, height: Math.min(bh, hA - 24) }) }
  specs.forEach(([l, v], i) => rij(topA - 22 - i * 21, l, v, xl, xv));
  // Prijs
  const regels = [[d.model ? `${d.merk} ${d.model}` : 'Verkoopprijs', p.prijs], ...p.bij.map(b => [b.o || 'Bijlevering', b.p])];
  const heeftInr = p.inruil != null || p.inrNaam;
  const hP = regels.length * 21 + 14 + 30 + (heeftInr ? 21 : 0) + 44, topP = blok('Uw prijsoverzicht', hP);
  let yy = topP - 22;
  const prijsRij = (l, v, o = {}) => { t(past(l, o.b ? B : F, 9.5, 330), 43, yy, { c: o.c || (o.b ? zwart : grijs), s: o.b ? 9.5 : 9, b: o.b }); t('€', 446, yy, { b: true, s: 9.5 }); t(v, 553, yy, { r: true, s: 10, b: o.b }); pg.drawLine({ start: { x: 43, y: yy - 6 }, end: { x: 387, y: yy - 6 }, thickness: .6, color: lijn }); pg.drawLine({ start: { x: 446, y: yy - 6 }, end: { x: 553, y: yy - 6 }, thickness: .6, color: lijn }); yy -= 21 };
  regels.forEach(([l, v]) => prijsRij(l, euro2(v)));
  yy -= 4; prijsRij('Subtotaal', euro2(p.sub), { b: true });
  if (heeftInr) prijsRij(`Inruil${p.inrNaam ? ': ' + p.inrNaam : ''}${d.i_kenteken ? ' (' + kStreep(d.i_kenteken) + ')' : ''}`, p.inruil != null ? '- ' + euro2(p.inruil) : '');
  pg.drawRectangle({ x: X0 + 1, y: topP - hP + 1, width: X1 - X0 - 2, height: 40, color: rgb(.97, .97, .97) });
  t('TOTAAL TE BETALEN', 43, topP - hP + 16, { b: true, s: 10 }); t('€', 446, topP - hP + 16, { b: true, s: 10 }); t(euro2(p.tot), 553, topP - hP + 16, { b: true, s: 12, r: true });
  // Opmerking
  if (d.opm?.trim()) { const r = wrap(d.opm, F, 9.5, 500); const top = blok('Opmerkingen', r.length * 14 + 18); r.forEach((s, i) => t(s, 43, top - 20 - i * 14, { s: 9.5 })) }
  // Afsluiting
  if (y < 150) nieuw();
  t('Met vriendelijke groet,', X0, y - 12, { s: 9.5 }); t(d.verkoper || verkoperNaam(), X0, y - 27, { b: true, s: 10 }); t('Oostendorp Ommen', X0, y - 41, { s: 9.5, c: grijs });
  pdf.getPages().forEach(pp => {
    pp.drawText(pdfTxt(`Deze offerte is vrijblijvend en geldig tot en met ${geldig}. Prijzen zijn onder voorbehoud van tussentijdse verkoop, druk- en typefouten.`), { x: X0, y: 44, size: 7, font: F, color: grijs, maxWidth: X1 - X0 });
    pp.drawText('Oostendorp Ommen  ·  0529 - 45 36 59  ·  oostendorpommen.nl', { x: X0, y: 30, size: 7.5, font: B, color: zwart });
  });
  pdf.setTitle(`Offerte ${d.merk || ''} ${d.model || ''}`.trim()); pdf.setAuthor('Oostendorp Ommen');
  return pdf.save();
}

function render() {
  if (!me) return;
  const hs = location.hash.slice(1), autoId = hs.startsWith('auto/') ? decodeURIComponent(hs.slice(5)) : null;
  const view = autoId ? 'auto' : ['voorraad', 'poetser', 'uitdeuk', 'accu', 'hv'].includes(hs) ? hs : 'voorraad';
  document.querySelectorAll('#tabs a').forEach(a => a.toggleAttribute('aria-current', a.dataset.v === (view === 'auto' ? 'voorraad' : view)));
  const np = S.poets.filter(j => j.status !== 'klaar').length, nd = S.deuk.length;
  $('#n1').textContent = S.cars.filter(teKoop).length; $('#n2').textContent = np; $('#n3').textContent = nd;
  const na = accuDue().length; $('#n4').textContent = na; $('#led').hidden = !S.cars.some(c => accu(c)?.laadt);
  const nh = hvLeeg().length; $('#n5').textContent = nh; $('#n5').hidden = !nh; $('#led5').hidden = !S.cars.some(c => hv(c)?.st === 'laadt');
  $('#n2').hidden = !np; $('#n3').hidden = !nd; $('#n4').hidden = !na;
  const fid = ['q', 'qa', 'qh'].includes(document.activeElement?.id) ? document.activeElement.id : '', pos = fid ? document.activeElement.selectionStart : 0;
  $('#main').innerHTML = view === 'auto' ? vAuto(autoId) : view === 'poetser' ? vPoets() : view === 'uitdeuk' ? vDeuk() : view === 'accu' ? vAccu() : view === 'hv' ? vHV() : vVoorraad();
  if (view === 'auto') vulUrls();
  if (fid) { const q = $('#' + fid); if (q) { q.focus(); q.setSelectionRange(pos, pos) } }
  const s = S.sync, nx = volgendeSync(), fmt = d => d.toLocaleString('nl-NL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  $('#sync').textContent = (s && s.at ? 'Website is ververst ' + fmt(new Date(s.at)) : 'Nog niet gesynct') + ' · volgende rond ' + fmt(nx);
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
  <div class="cpbox"><input type="search" class="cpq" placeholder="Zoek merk, model, kenteken, kleur…" autocomplete="off" aria-label="Auto zoeken"><button type="button" class="wis cpx" aria-label="Zoekveld leegmaken" title="Leegmaken" hidden></button><button type="button" class="cpdd" aria-label="Toon alle auto’s"></button></div>
  <input type="hidden" name="car_id"><div class="cpl" role="listbox" hidden></div></div>`;
function initPicker(sel) {
  const box = frm.querySelector('.cp'), q = box.querySelector('.cpq'), hid = box.querySelector('[name=car_id]'), list = box.querySelector('.cpl');
  const all = S.cars.filter(c => inVoorraad(c) || (c.verkocht && !c.verborgen) || c.id === sel).sort((a, b) => cName(a).localeCompare(cName(b)));
  let hits = [];
  const x = box.querySelector('.cpx'), wisZicht = () => { x.hidden = !q.value };
  const pick = c => { hid.value = c ? c.id : ''; q.value = c ? cShort(c) : ''; box.classList.toggle('gekozen', !!c); list.hidden = true; wisZicht() };
  x.addEventListener('click', () => { pick(null); q.focus(); show('') });
  const show = term => {
    const t = norm(term);
    hits = t ? all.filter(c => norm([c.merk, c.model, c.uitvoering, c.kenteken, c.kleur, c.jaar].join(' ')).includes(t)) : all;
    list.innerHTML = hits.length ? hits.map(c => { const f = klein(c); return `<button type="button" role="option" data-car="${esc(c.id)}" aria-selected="${c.id === hid.value}">${f ? `<img src="${esc(f)}" data-alt="${esc(c.foto || '')}" onerror="fotoAlt(this)" alt="" loading="lazy">` : '<span class="ph"></span>'}<span class="nm"><strong>${esc(cName(c))}${isVerkocht(c) ? ' <span class="tag k">Verkocht</span>' : ''}</strong><span class="js">${esc([c.kleur, c.jaar, km(c.km)].filter(Boolean).join(' · '))}</span></span>${plate(c.kenteken, 'sm')}</button>` }).join('') : '<p class="note" style="padding:10px 12px;margin:0">Geen auto gevonden. Typ hieronder een omschrijving.</p>';
    list.hidden = false;
  };
  q.addEventListener('input', () => { hid.value = ''; box.classList.remove('gekozen'); wisZicht(); show(q.value) });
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
  <label>Kleur<input name="kleur"${dis}></label><label>Brandstof<select name="brandstof"${dis}>${['', 'Benzine', 'Diesel', 'Hybride', 'Plug-in hybride', 'Elektrisch', 'LPG'].map(x => `<option>${x}</option>`).join('')}</select></label>
  <label class="w">Notitie<textarea name="notitie" rows="2" placeholder="Bijv. staat bij hal 2, sleutel in kluis"></textarea></label>`, async d => {
    const data = ad ? { kenteken: nul(d.kenteken.trim()), notitie: nul(d.notitie.trim()) } : { merk: d.merk.trim(), model: nul(d.model.trim()), uitvoering: nul(d.uitvoering.trim()), kenteken: nul(d.kenteken.trim()), jaar: nul(d.jaar.trim()), km: num(d.km), prijs: num(d.prijs), kleur: nul(d.kleur.trim()), brandstof: nul(d.brandstof), notitie: nul(d.notitie.trim()) };
    if (c) await w(upd('cars', c.id, data), 'Opgeslagen');
    else await w(ins('cars', { ...data, id: 'h-' + crypto.randomUUID(), bron: 'handmatig', online: true, door: me }), 'Auto toegevoegd');
  }, c && (c.bron !== 'advertentie' || c.online === false) ? async () => { await wisBestanden(c.id); if (await w(del('cars', c.id), 'Auto verwijderd') && location.hash.startsWith('#auto/')) location.hash = '#voorraad' } : null);
  if (c) ['merk', 'model', 'uitvoering', 'kenteken', 'jaar', 'km', 'prijs', 'kleur', 'brandstof', 'notitie'].forEach(k => fv(k, c[k]));
}
function laadForm(c) {
  const a = accu(c); if (!a) return;
  const tijd = t => klok(t), nu = Date.now();
  modal(`<h2>Aan de lader · ${esc(cName(c))}</h2>
  <label class="w">Aan de lader gezet om<input type="time" name="sinds" required></label>
  <p class="note w">De accu is 4 uur na deze tijd vol. Is die tijd al voorbij, dan zie je meteen dat hij vol is. Een tijd die later is dan nu telt als gisteren.</p>`, async d => {
    const [u, m] = String(d.sinds).split(':').map(Number); if (isNaN(u) || isNaN(m)) return toast('Ongeldige tijd');
    const t = new Date(); t.setHours(u, m, 0, 0); if (t.getTime() > Date.now()) t.setDate(t.getDate() - 1);
    const v = t.toISOString(); vraagMelding();
    c.accu_laden_sinds = v; render();
    if (await w(upd('cars', c.id, { accu_laden_sinds: v }), `Aan de lader sinds ${klok(v)} · vol om ${klok(new Date(v).getTime() + LAADTIJD)}`)) { await load('cars'); render(); checkVol() }
  });
  fv('sinds', tijd(a.laadt ? new Date(a.laadt).getTime() : nu - 36e5));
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
/* ---------- schadeschets (bovenaanzicht sedan, voorkant rechts) ---------- */
const DELEN = [
  // [id, naam, vorm]  vorm: [x, y, b, h, rx]  – voorkant rechts
  ['velg-la', 'Velg linksachter', [90, 24, 50, 20, 5]], ['velg-lv', 'Velg linksvoor', [404, 24, 50, 20, 5]],
  ['velg-ra', 'Velg rechtsachter', [90, 226, 50, 20, 5]], ['velg-rv', 'Velg rechtsvoor', [404, 226, 50, 20, 5]],
  ['achterbumper', 'Achterbumper', [40, 40, 28, 190, 0]], ['kofferdeksel', 'Kofferdeksel', [68, 82, 70, 106, 0]],
  ['dak', 'Dak', [178, 82, 120, 106, 0]], ['motorkap', 'Motorkap', [360, 82, 130, 106, 0]], ['voorbumper', 'Voorbumper', [490, 40, 30, 190, 0]],
  ['achterscherm-l', 'Achterscherm links', [68, 40, 110, 42, 0]], ['achterportier-l', 'Achterportier links', [178, 40, 74, 42, 0]],
  ['voorportier-l', 'Voorportier links', [252, 40, 80, 42, 0]], ['voorscherm-l', 'Voorscherm links', [332, 40, 158, 42, 0]],
  ['achterscherm-r', 'Achterscherm rechts', [68, 188, 110, 42, 0]], ['achterportier-r', 'Achterportier rechts', [178, 188, 74, 42, 0]],
  ['voorportier-r', 'Voorportier rechts', [252, 188, 80, 42, 0]], ['voorscherm-r', 'Voorscherm rechts', [332, 188, 158, 42, 0]],
  ['spiegel-l', 'Spiegel links', [318, 22, 26, 20, 6]], ['spiegel-r', 'Spiegel rechts', [318, 228, 26, 20, 6]],
];
const deelNaam = id => (DELEN.find(d => d[0] === id) || [, id])[1];
function carSvg(sel = [], interactief = true) {
  const on = new Set(sel), r = ([id, naam, [x, y, b, h, rx]]) => `<rect class="dl${on.has(id) ? ' on' : ''}" data-deel="${id}" x="${x}" y="${y}" width="${b}" height="${h}" rx="${rx}"${interactief ? ` tabindex="0" role="checkbox" aria-checked="${on.has(id)}" aria-label="${naam}"` : ''}><title>${naam}</title></rect>`;
  const wiel = DELEN.filter(d => d[0].startsWith('velg')), spiegel = DELEN.filter(d => d[0].startsWith('spiegel')), body = DELEN.filter(d => !wiel.includes(d) && !spiegel.includes(d));
  return `<svg class="schets${interactief ? '' : ' mini'}" viewBox="${interactief ? '0 0 560 270' : '14 14 532 242'}" role="group" aria-label="Schadeschets auto, bovenaanzicht">
  <defs><clipPath id="kc${interactief ? 'i' : 'm'}"><path d="M95 40 H465 Q516 40 520 92 V178 Q516 230 465 230 H95 Q40 230 40 178 V92 Q40 40 95 40 Z"/></clipPath></defs>
  ${interactief ? `<g class="lbl"><text x="280" y="13" text-anchor="middle">LINKS</text><text x="280" y="266" text-anchor="middle">RECHTS</text><text x="20" y="135" text-anchor="middle" transform="rotate(-90 20 135)">ACHTER</text><text x="542" y="135" text-anchor="middle" transform="rotate(90 542 135)">VOOR</text></g>` : ''}
  ${wiel.map(r).join('')}
  <g clip-path="url(#kc${interactief ? 'i' : 'm'})">${body.map(r).join('')}
  <path class="glas" d="M138 84 Q132 135 138 186 L176 176 Q171 135 176 94 Z"/><path class="glas" d="M360 84 Q368 135 360 186 L302 174 Q308 135 302 96 Z"/></g>
  <path class="omtrek" d="M95 40 H465 Q516 40 520 92 V178 Q516 230 465 230 H95 Q40 230 40 178 V92 Q40 40 95 40 Z"/>
  ${spiegel.map(r).join('')}</svg>`;
}
function initSchets(sel, toel) {
  const box = frm.querySelector('.sk'), hid = box.querySelector('[name=delen]'), hidT = box.querySelector('[name=toel]'), lst = box.querySelector('.dsel');
  let gekozen = [...(sel || [])]; const notes = { ...(toel || {}) };
  const bewaar = () => { hid.value = gekozen.join(','); const t = {}; gekozen.forEach(id => { if ((notes[id] || '').trim()) t[id] = notes[id].trim() }); hidT.value = JSON.stringify(t) };
  const teken = (focus) => {
    box.querySelectorAll('.dl').forEach(e => { const on = gekozen.includes(e.dataset.deel); e.classList.toggle('on', on); e.setAttribute('aria-checked', on) });
    lst.innerHTML = gekozen.length ? gekozen.map(id => `<div class="drow"><div class="dh"><strong>${esc(deelNaam(id))}</strong><button type="button" class="dx" data-weg="${id}" aria-label="${esc(deelNaam(id))} weghalen">×</button></div><input data-noot="${id}" value="${esc(notes[id] || '')}" placeholder="Toelichting, bijv. voorop, deukje 2 cm" aria-label="Toelichting ${esc(deelNaam(id))}"></div>`).join('') : '<span class="note">Tik op de onderdelen met schade. Nog een keer tikken haalt het weg.</span>';
    if (focus) lst.querySelector(`[data-noot="${focus}"]`)?.focus({ preventScroll: true });
    bewaar();
  };
  const wissel = id => { const nieuw = !gekozen.includes(id); gekozen = nieuw ? [...gekozen, id].sort((a, b) => DELEN.findIndex(d => d[0] === a) - DELEN.findIndex(d => d[0] === b)) : gekozen.filter(x => x !== id); teken(nieuw && matchMedia('(pointer:fine)').matches ? id : null) };
  box.addEventListener('click', e => { const d = e.target.closest('[data-deel]'), x = e.target.closest('[data-weg]'); if (d) wissel(d.dataset.deel); else if (x) wissel(x.dataset.weg) });
  box.addEventListener('keydown', e => { const d = e.target.closest('[data-deel]'); if (d && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); wissel(d.dataset.deel) } else if (e.target.dataset.noot && e.key === 'Enter') e.preventDefault() });
  box.addEventListener('input', e => { const id = e.target.dataset.noot; if (id) { notes[id] = e.target.value; bewaar() } });
  teken();
}
// Printbaar overzicht voor de uitdeuker (Printen of Opslaan als PDF via het printvenster)
function printDeuk() {
  const L = [...S.deuk].sort((a, b) => (a.datum || '9').localeCompare(b.datum || '9') || String(a.gemaakt).localeCompare(String(b.gemaakt)));
  if (!L.length) return;
  const nu = new Date(), datum = nu.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const blok = (j, i) => {
    const c = carById(j.car_id), delen = j.delen || [];
    const titel = c ? cName(c) : (j.car_label || 'Auto'), sub = c ? [c.kleur, c.jaar].filter(Boolean).join(' · ') : '';
    return `<section class="pk"><div class="pn">${i + 1}</div><div class="pb">
      <div class="ph"><div><h2>${esc(titel)}</h2>${sub ? `<div class="ps">${esc(sub)}</div>` : ''}</div>${plate(c?.kenteken, 'pr')}</div>
      <div class="pg">${delen.length ? carSvg(delen, false) : '<div class="pgl">Geen onderdelen aangegeven</div>'}
      <ol class="pd">${delen.map(id => `<li><strong>${esc(deelNaam(id))}</strong>${j.toel?.[id] ? `<span>${esc(j.toel[id])}</span>` : ''}</li>`).join('')}${j.schade ? `<li class="po"><strong>Opmerking</strong><span>${esc(j.schade)}</span></li>` : ''}</ol></div>
      <div class="pf"><span class="pc"></span> Klaar <span class="pl">Notitie uitdeuker:</span></div></div></section>`;
  };
  let el = $('#print'); if (!el) { el = document.createElement('div'); el.id = 'print'; document.body.append(el) }
  el.innerHTML = `<header class="pt">${$('.logo')?.outerHTML || ''}<div><h1>Restylerlijst</h1><p>${esc(datum)} · ${L.length} auto${L.length > 1 ? '’s' : ''}</p></div></header>${L.map(blok).join('')}
  <footer class="pv">Oostendorp Ommen · Balkerweg 10, Ommen · 0529 - 45 36 59</footer>`;
  document.body.classList.add('printen');
  const klaar = () => { document.body.classList.remove('printen'); removeEventListener('afterprint', klaar) };
  addEventListener('afterprint', klaar);
  setTimeout(() => window.print(), 50);
}
function deukForm(j, carId) {
  modal(`<h2>${j ? 'Restylerklus bewerken' : 'Auto naar restyler'}</h2>
  ${pickerHtml()}
  ${carId ? '' : `<label class="w">Of omschrijf (auto staat nog niet in voorraad)<input name="car_label" placeholder="Bijv. inruil Polo wit"></label>`}
  <div class="w sk"><div class="lab">Waar zit de schade?</div>${carSvg(j?.delen || [])}<input type="hidden" name="delen"><input type="hidden" name="toel"><div class="dsel"></div></div>
  <label class="w">Algemene opmerking (optioneel)<input name="schade" placeholder="Bijv. sleutel ligt bij de receptie"></label>
  <label class="w">Gepland (optioneel)<input type="date" name="datum"></label>`, async d => {
    d.car_label = d.car_label || '';
    if (!d.car_id && !d.car_label.trim()) return toast('Kies een auto of typ een omschrijving');
    const delen = (d.delen || '').split(',').filter(Boolean);
    if (!delen.length && !d.schade.trim()) return toast('Tik de onderdelen met schade aan of schrijf wat er moet gebeuren');
    let toel = {}; try { toel = JSON.parse(d.toel || '{}') } catch (e) {}
    const c = carById(d.car_id), data = { car_id: nul(d.car_id), car_label: c ? cShort(c) : d.car_label.trim(), delen, toel, schade: nul(d.schade.trim()), status: 'bij', datum: nul(d.datum) };
    if (j) await w(upd('deuk', j.id, data), 'Opgeslagen'); else await w(ins('deuk', { ...data, door: me }), 'Op de restylerlijst gezet');
  }, j ? () => w(del('deuk', j.id), 'Verwijderd') : null);
  initPicker(j?.car_id || carId || ''); initSchets(j?.delen, j?.toel); if (j) { fv('car_label', j.car_id ? '' : j.car_label); fv('schade', j.schade); fv('datum', j.datum) }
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
const BEHEERDER = 'm.timmer@oostendorpommen.nl';
const isBeheerder = () => (me || '').toLowerCase() === BEHEERDER;
function teamForm() {
  const L = [...S.toegang].sort((a, b) => a.email.localeCompare(b.email));
  const bh = isBeheerder();
  const rij = t => `<div class="rs row"><span style="flex:1">${esc(t.email)}${t.email.toLowerCase() === me.toLowerCase() ? ' <span class="tag">Jij</span>' : ''}${t.email.toLowerCase() === BEHEERDER ? ' <span class="tag">Beheerder</span>' : ''}</span>${bh && t.email.toLowerCase() !== me.toLowerCase() ? `<button type="button" class="btn s g" data-a="rmlid" data-id="${esc(t.email)}">Verwijderen</button>` : ''}</div>`;
  if (!bh) {
    modal(`<h2>Team</h2><p class="note w">Alleen deze e-mailadressen kunnen inloggen. Moet er een collega bij of af? Vraag het aan de beheerder (${esc(BEHEERDER)}).</p>
  <div class="w list">${L.map(rij).join('')}</div>`, null);
    return;
  }
  modal(`<h2>Team</h2><p class="note w">Alleen deze e-mailadressen kunnen inloggen. Een collega toevoegen? Zet zijn e-mailadres erbij en laat hem op dit adres kiezen voor “Account aanmaken”: ${esc(location.origin + location.pathname)}</p>
  <div class="w list">${L.map(rij).join('')}</div>
  <label class="w">Collega toevoegen<input name="email" type="email" placeholder="naam@oostendorpommen.nl" required></label>`, async d => {
    await w(sb.from('toegang').insert({ email: d.email.trim().toLowerCase() }), 'Collega toegevoegd'); await load('toegang');
  }, null, 'Toevoegen');
}

/* ---------- events ---------- */
document.addEventListener('click', e => { document.querySelectorAll('details.menu[open]').forEach(d => { if (!d.contains(e.target) || (e.target.closest('.mn') && !e.target.closest('.keep') && !(e.target.closest('.rm') && !e.target.closest('.rm').dataset.sure))) d.open = false }) });
// Filtermenu: openklappen naar de kant waar ruimte is (op smalle schermen)
document.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('details.fl') || !d.open) return; const m = d.querySelector('.mn'); m.style.left = m.style.right = ''; if (m.getBoundingClientRect().left < 8) { m.style.left = '0'; m.style.right = 'auto' } }, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a],[data-f],[data-sort]'); if (!b) return;
  if (b.dataset.f) { S.f = b.dataset.f; return render() }
  if (b.dataset.sort) { S.s = b.dataset.sort; try { localStorage.setItem('sorteer', S.s) } catch { } return render() }
  const a = b.dataset.a, id = b.dataset.id, col = b.dataset.c, coll = col === 'poets' ? S.poets : S.deuk;
  if (a === 'wisqh') { S.qh = ''; render(); const q = $('#qh'); q && q.focus(); return }
  if (a === 'wisqa') { S.qa = ''; render(); const q = $('#qa'); q && q.focus(); return }
  if (a === 'wisq') { S.q = ''; render(); const q = $('#q'); q && q.focus(); return }
  if (a === 'newcar') carForm();
  else if (a === 'editcar') carForm(carById(id));
  else if (a === 'poets') poetsForm(null, id);
  else if (a === 'deuk') deukForm(null, id);
  else if (a === 'editpoets') poetsForm(S.poets.find(j => j.id === id));
  else if (a === 'editdeuk') deukForm(S.deuk.find(j => j.id === id));
  else if (a === 'accu') accuForm(carById(id));
  else if (a === 'verhuur') { document.querySelectorAll('details.menu[open]').forEach(d => d.open = false); const c = carById(id); if (c) { const aan = !c.verhuur, data = aan ? { verhuur: true, accu_laden_sinds: null, accu_druppel: null } : { verhuur: false, accu_geladen: today() }; Object.assign(c, data); render(); if (await w(upd('cars', id, data), aan ? 'Gemarkeerd als verhuur' : 'Niet meer in de verhuur · accu telt af vanaf vandaag')) { await load('cars'); render() } } }
  else if (a === 'druppel') { document.querySelectorAll('details.menu[open]').forEach(d => d.open = false); const c = carById(id); if (c) { const aan = !c.accu_druppel, data = aan ? { accu_druppel: new Date().toISOString(), accu_laden_sinds: null } : { accu_druppel: null, accu_geladen: today() }; Object.assign(c, data); render(); if (await w(upd('cars', id, data), aan ? 'Aan de druppellader 💧' : 'Van de druppellader · telt af vanaf vandaag, volgende keer ' + dfmt(dAdd(today(), c.accu_dagen || ACCU)))) { await load('cars'); render() } } }
  else if (a === 'laadeerder') { document.querySelectorAll('details.menu[open]').forEach(d => d.open = false); laadForm(carById(id)) }
  else if (a === 'acculaden') { document.querySelectorAll('details.menu[open]').forEach(d => d.open = false); const c = carById(id); if (c) { const v = c.accu_laden_sinds ? null : new Date().toISOString(); if (v) vraagMelding(); c.accu_laden_sinds = v; render(); if (await w(upd('cars', id, { accu_laden_sinds: v }), v ? `Aan de lader ⚡ vol om ${klok(Date.now() + LAADTIJD)}` : 'Niet meer aan het laden')) { await load('cars'); render() } } }
  else if (a === 'hv') { const c = carById(id), st = b.dataset.s; if (c && c.hv !== st) { const data = { hv: st, hv_sinds: new Date().toISOString() }; Object.assign(c, data); render(); if (await w(upd('cars', id, data), st === 'vol' ? 'Hoogvolt vol ✓' : st === 'laadt' ? 'Aan de lader ⚡' : 'Gemarkeerd als leeg')) { await load('cars'); render() } } }
  else if (a === 'gohv') { location.hash = '#hv' }
  else if (a === 'accunu') { dlg.open && dlg.close(); const c = carById(id); if (c) { c.accu_geladen = today(); c.accu_laden_sinds = null; render(); if (await w(upd('cars', id, { accu_geladen: today(), accu_laden_sinds: null }), 'Accu geladen ✓ volgende keer ' + dfmt(dAdd(today(), c.accu_dagen || ACCU)))) { await load('cars'); render() } } }
  else if (a === 'deukprint') printDeuk();
  else if (a === 'terug') { if (S.terug) history.back(); else location.hash = '#voorraad' }
  else if (a === 'servform') servForm(carById(id));
  else if (a === 'koopovk') docForm(carById(id), 'koop');
  else if (a === 'offerte') docForm(carById(id), 'offerte');
  else if (a === 'upload') kiesBestand(id, b.dataset.soort);
  else if (a === 'delbestand') { if (b.dataset.sure) { const x = S.bestanden.find(f => f.id === id); if (x) { const { error } = await sb.storage.from(BUCKET).remove([x.pad]); if (error) console.warn(error); if (await w(del('bestanden', id), 'Bestand verwijderd')) { await load('bestanden'); render() } } } else { b.dataset.sure = 1; b.textContent = 'Zeker weten? Klik nogmaals' } }
  else if (a === 'soortbestand') { const x = S.bestanden.find(f => f.id === id); if (x) { x.soort = b.dataset.s; render(); if (await w(upd('bestanden', id, { soort: b.dataset.s }), 'Verplaatst naar ' + SOORT[b.dataset.s][1])) { await load('bestanden'); render() } } }
  else if (a === 'deukalles') {
    const n = S.deuk.length; if (!n) return;
    modal(`<h2>Lijst verwijderen?</h2><p class="w" style="margin:0">Weet je zeker dat je <strong>alle ${n} auto${n > 1 ? '’s' : ''}</strong> van de restylerlijst wilt halen? Dit kun je niet ongedaan maken.</p>`, async () => {
      if (await w(sb.from('deuk').delete().not('id', 'is', null), 'Restylerlijst is leeg')) { await load('deuk'); render() }
    }, null, 'Ja, verwijder lijst');
    frm.querySelector('.ft .btn:last-child').classList.add('rood', 'bin');
  }
  else if (a === 'newrest') restForm();
  else if (a === 'editrest') restForm(S.restylers.find(r => r.id === id));
  else if (a === 'team') teamForm();
  else if (a === 'rmlid') { if (!isBeheerder()) return; if (b.dataset.sure) { dlg.close(); await w(sb.from('toegang').delete().eq('email', id), 'Verwijderd'); await load('toegang') } else { b.dataset.sure = 1; b.textContent = 'Zeker?' } }
  else if (a === 'thema') { const t = isDonker() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('thema', t) } catch { } themaKnop() }
  else if (a === 'logout') { await sb.auth.signOut(); location.reload() }
  else if (a === 'install') install();
  else if (a === 'tick') { const j = coll.find(x => x.id === id); if (j) { j.status = j.status === 'klaar' ? (col === 'poets' ? 'wacht' : 'wegbrengen') : 'klaar'; render(); w(upd(col, id, { status: j.status })) } }
  else if (a === 'st') { const j = coll.find(x => x.id === id); if (j && j.status !== b.dataset.s) { j.status = b.dataset.s; render(); w(upd(col, id, { status: j.status })) } }
  else if (a === 'hidecar') { if (b.dataset.sure) { const c = carById(id); const ok = c && c.bron !== 'advertentie' ? (await wisBestanden(id), await w(del('cars', id), 'Auto verwijderd')) : await w(upd('cars', id, { verborgen: true }), 'Auto verwijderd; komt niet terug bij de sync'); if (ok) { await load('cars'); render() } } else { b.dataset.sure = 1; b.textContent = 'Zeker weten? Klik nogmaals' } }
  else if (a === 'verkochtcar') { const c = carById(id); if (c && c.bron !== 'advertentie' && await w(upd('cars', id, { verkocht: !c.verkocht }), c.verkocht ? 'Weer te koop' : 'Gemarkeerd als verkocht')) { await load('cars'); render() } }
  else if (a === 'unhidecar') { if (await w(upd('cars', id, { verborgen: false }), 'Terug in de voorraad')) { await load('cars'); render() } }
  else if (a === 'delitem') { if (b.dataset.sure) { const t = b.dataset.t; if (await w(del(t, id), 'Verwijderd')) { await load(t); render() } } else { b.dataset.sure = 1; b.textContent = 'Zeker weten? Klik nogmaals' } }
  else if (a === 'clean') { if (b.dataset.sure) { const ok = await w(sb.from(col).delete().eq('status', 'klaar'), 'Opgeruimd'); if (ok) { await load(col); render() } } else { b.dataset.sure = 1; b.textContent = 'Klik nogmaals om te verwijderen' } }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; render() } else if (e.target.id === 'qa') { S.qa = e.target.value; render() } else if (e.target.id === 'qh') { S.qh = e.target.value; render() } });
// Auto openen: onthoud waar je was, zodat Terug je weer op dezelfde plek zet
let vorigeHash = location.hash;
addEventListener('hashchange', () => {
  const nu = location.hash, isAuto = h => h.startsWith('#auto/');
  document.querySelectorAll('details.menu[open]').forEach(d => d.open = false);
  if (isAuto(nu)) { if (!isAuto(vorigeHash)) S.terug = { h: vorigeHash || '#voorraad', y: scrollY }; render(); scrollTo(0, 0) }
  else { render(); if (S.terug && S.terug.h === nu) scrollTo(0, S.terug.y); S.terug = null }
  vorigeHash = nu;
});

/* ---------- volgende sync (zelfde schema als .github/workflows/sync.yml: 45 6,9,12,18 * * 1-6, UTC) ---------- */
const SYNC_UUR_UTC = [6, 9, 12, 18], SYNC_MIN = 45;
function volgendeSync(van = new Date()) {
  for (let dag = 0; dag < 8; dag++) for (const u of SYNC_UUR_UTC) {
    const d = new Date(Date.UTC(van.getUTCFullYear(), van.getUTCMonth(), van.getUTCDate() + dag, u, SYNC_MIN));
    if (d > van && d.getUTCDay() !== 0) return d;
  }
}

/* ---------- licht / donker ---------- */
const isDonker = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches };
function themaKnop() { document.querySelectorAll('[data-a=thema]').forEach(b => b.setAttribute('aria-checked', String(isDonker()))) }
themaKnop(); matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', themaKnop);

/* ---------- installeren als app ---------- */
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#inst').hidden = false });
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone && /iphone|ipad/i.test(navigator.userAgent)) $('#inst').hidden = false;
async function install() {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; $('#inst').hidden = true; return }
  modal(`<h2>Op je beginscherm zetten</h2><p class="w">Tik in Safari onderaan op de deelknop (vierkantje met pijl omhoog) en kies <strong>Zet op beginscherm</strong>. Daarna open je Verkoop Oostendorp als een gewone app.</p>`, null, null);
}
// Nieuwe versie van de app? Bij openen/terugkomen controleren en dan zelf één keer herladen.
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let herladen = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !herladen) { herladen = true; location.reload() } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}) });
}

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
    $('#main').innerHTML = `<section class="login"><h2>Nog geen toegang</h2><p>Je bent ingelogd als <strong>${esc(me)}</strong>, maar dit adres staat nog niet in het team. Vraag de beheerder (${esc(BEHEERDER)}) om je toe te voegen.</p><button class="btn g" data-a="logout">Uitloggen</button></section>`;
    return;
  }
  document.body.classList.remove('uit');
  $('#who').textContent = 'Ingelogd als ' + me; $('#acme').textContent = me;
  startData();
}

if (!SUPABASE_URL || SUPABASE_URL.includes('JOUW')) {
  $('#main').innerHTML = '<section class="login"><h2>Nog niet ingesteld</h2><p>Vul in <code>config.js</code> het adres en de publieke sleutel van je Supabase-project in. Zie de handleiding.</p></section>';
} else {
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  sb.auth.onAuthStateChange((_ev, session) => setTimeout(() => onSession(session), 0));
  sb.auth.getSession().then(({ data }) => onSession(data.session));
}
