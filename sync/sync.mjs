// Verkoop Oostendorp – voorraad synchroniseren met de eigen website oostendorpommen.nl
// Draait automatisch via GitHub Actions (.github/workflows/sync.yml).
import { parse } from 'node-html-parser';

const SITE = 'https://oostendorpommen.nl';
const LIJSTEN = ['/luxe-auto-kopen', '/exclusive'];
const MERKEN = ['Volkswagen', 'Audi', 'SEAT', 'Škoda', 'Skoda', 'CUPRA', 'Land Rover', 'Porsche', 'BMW', 'Mercedes-Benz',
  'MINI', 'Volvo', 'Tesla', 'Kia', 'Hyundai', 'Toyota', 'Ford', 'Peugeot', 'Renault', 'Opel', 'Polestar', 'Lexus', 'Jaguar', 'Range Rover'];
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; OostendorpVerkoopSync/1.0)', 'Accept-Language': 'nl-NL' };
const num = s => { const d = String(s || '').replace(/[^\d]/g, ''); return d ? Number(d) : null; };
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const abs = u => !u ? null : u.startsWith('http') ? u : SITE + (u.startsWith('/') ? '' : '/') + u;

function splitTitel(t) {
  const m = MERKEN.find(b => t.toLowerCase().startsWith(b.toLowerCase() + ' ') || t.toLowerCase() === b.toLowerCase());
  if (m) return [m === 'Škoda' ? 'Skoda' : m, t.slice(m.length).trim()];
  const [merk, ...rest] = t.split(' ');
  return [merk, rest.join(' ')];
}

export function parseLijst(html) {
  const root = parse(html);
  return root.querySelectorAll('a.c-product').map(a => {
    const href = (a.getAttribute('href') || '').split('?')[0];
    if (!href.includes('/occasions/')) return null;
    const img = a.querySelector('img.o-img') || a.querySelector('img');
    const src = img?.getAttribute('src') || img?.getAttribute('data-src') || '';
    const nr = (src.match(/\/occasions\/(\d+)\//) || [])[1];
    const slug = href.split('/').filter(Boolean).pop();
    const labels = a.querySelectorAll('.c-product__label').map(l => clean(l.text).toLowerCase());
    const pills = a.querySelectorAll('.c-pill').map(p => clean(p.text));
    const [merk, model] = splitTitel(clean(a.querySelector('.c-product__title')?.text));
    const prijsEl = a.querySelectorAll('.c-product__price').map(p => clean(p.text)).find(t => /€/.test(t) && !/p\/m/.test(t));
    return {
      id: nr ? 'op-' + nr : 'op-' + slug,
      merk, model,
      uitvoering: clean(a.querySelector('.c-product__description')?.text) || null,
      jaar: pills.find(p => /^\d{4}$/.test(p)) || null,
      km: num(pills.find(p => /km$/i.test(p))),
      brandstof: pills.find(p => !/^\d{4}$/.test(p) && !/km$/i.test(p)) || null,
      prijs: num(prijsEl),
      url: abs(href),
      foto: /^https:\/\//.test(abs(src) || '') ? abs(src).split('?')[0] : null,
      verkocht: labels.some(l => l.includes('verkocht')),
      exclusive: labels.some(l => l.includes('exclusive')),
    };
  }).filter(Boolean);
}

export function parseDetail(html) {
  const root = parse(html), spec = {};
  root.querySelectorAll('.c-table__td').forEach(td => {
    const k = clean(td.querySelector('.jota')?.text).toLowerCase(), v = clean(td.querySelector('.delta')?.text);
    if (k && v) spec[k] = v;
  });
  let kenteken = null;
  root.querySelectorAll('.c-table__td').forEach(td => {
    if (/kenteken/i.test(td.querySelector('.jota')?.text || '')) {
      const t = clean((td.querySelector('svg text') || td.querySelector('.delta') || td).text).replace(/kenteken/i, '').trim();
      if (/^[A-Z0-9]{1,3}-[A-Z0-9]{1,3}-[A-Z0-9]{1,3}$/i.test(t)) kenteken = t.toUpperCase();
    }
  });
  return { kleur: spec['kleur'] || null, transmissie: spec['transmissie'] || null, vermogen: spec['vermogen pk'] || null, kenteken };
}

async function get(path) {
  const res = await fetch(SITE + path, { headers: UA });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

async function haalAlles() {
  const autos = new Map();
  for (const lijst of LIJSTEN) {
    for (let p = 1; p <= 15; p++) {
      const html = await get(p === 1 ? lijst : `${lijst}/p${p}`);
      if (!html) break;
      const kaarten = parseLijst(html);
      const nieuw = kaarten.filter(k => !autos.has(k.id));
      kaarten.forEach(k => autos.set(k.id, { ...(autos.get(k.id) || {}), ...k, exclusive: k.exclusive || autos.get(k.id)?.exclusive || lijst === '/exclusive' }));
      if (!nieuw.length) break;
    }
  }
  for (const a of autos.values()) {
    try { const html = await get(new URL(a.url).pathname); if (html) Object.assign(a, parseDetail(html)); }
    catch (e) { console.warn('Detail mislukt:', a.url, e.message); }
  }
  // Foto's: de website vervangt een foto soms onder hetzelfde adres en laat browsers hem een jaar bewaren.
  // Daarom het tijdstip van de laatste wijziging achter het adres zetten, dan haalt de app de nieuwe foto op.
  for (const a of autos.values()) {
    if (!a.foto) continue;
    try {
      const r = await fetch(a.foto, { method: 'HEAD', headers: UA });
      const lm = Date.parse(r.headers.get('last-modified') || ''), len = r.headers.get('content-length');
      const v = lm ? Math.floor(lm / 1000) : len;
      if (r.ok && v) a.foto += '?v=' + v;
    } catch (e) { console.warn('Foto-check mislukt:', a.foto, e.message); }
  }
  return [...autos.values()];
}

async function sb(path, opts = {}) {
  const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
  const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${path}`, { ...opts, headers: {
    apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
    'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (!res.ok) throw new Error(`Supabase ${path}: HTTP ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

async function main() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) throw new Error('SUPABASE_URL of SUPABASE_SERVICE_KEY ontbreekt');
  const nu = new Date().toISOString();
  const autos = await haalAlles();
  if (!autos.length) throw new Error('Geen auto’s gevonden op oostendorpommen.nl: niets aangepast (is de website veranderd?)');

  const bestaand = await sb('cars?select=id,online&bron=eq.advertentie');
  const ids = new Set(autos.map(a => a.id));
  const nieuw = autos.filter(a => !bestaand.some(b => b.id === a.id)).length;

  const rijen = autos.map(a => ({
    id: a.id, merk: a.merk, model: a.model, uitvoering: a.uitvoering, jaar: a.jaar, km: a.km, prijs: a.prijs,
    brandstof: a.brandstof, kleur: a.kleur ?? null, transmissie: a.transmissie ?? null, vermogen: a.vermogen ?? null,
    url: a.url, foto: a.foto, exclusive: a.exclusive, verkocht: a.verkocht,
    bron: 'advertentie', online: !a.verkocht, last_seen: nu,
  }));
  const metK = rijen.map((r, i) => ({ r, k: autos[i].kenteken })).filter(x => x.k).map(x => ({ ...x.r, kenteken: x.k }));
  const zonderK = rijen.filter((r, i) => !autos[i].kenteken);
  for (const batch of [metK, zonderK]) if (batch.length)
    await sb('cars?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(batch) });

  const weg = bestaand.filter(b => b.online && !ids.has(b.id)).map(b => b.id);
  if (weg.length) await sb(`cars?id=in.(${weg.map(encodeURIComponent).join(',')})`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ online: false }) });

  const opVoorraad = rijen.filter(r => r.online).length;
  await sb('meta?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ key: 'sync', at: nu, aantal: opVoorraad }]) });

  console.log(`Klaar: ${opVoorraad} te koop, ${metK.length} met kenteken, ${rijen.length - opVoorraad} verkocht, ${nieuw} nieuw, ${weg.length} van de site verdwenen.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1); });
