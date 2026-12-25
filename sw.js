// Champion Academy: funciona sem internet.
// Na primeira visita guarda no aparelho os arquivos da lista sw-arquivos.json (tudo menos o Manual)
// e as imagens dos Pokémon do meta. Com internet, o site sempre busca a versão nova e atualiza a cópia;
// sem internet, usa a cópia guardada. O Manual é guardado só quando a pessoa aperta o botão dele.
const CORE = 'ca-core-v1', SPR = 'ca-sprites-v1', MAN = 'ca-manual-v1', INFO = 'ca-info-v1';
const BASE = self.registration.scope;                 // raiz do site, termina com /
const SHOWDOWN = 'https://play.pokemonshowdown.com/sprites/';
const SEIS_HORAS = 6 * 36e5;

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(encher().catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keep = new Set([CORE, SPR, MAN, INFO]);
  for(const k of await caches.keys()) if(k.startsWith('ca-') && !keep.has(k)) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  const d = e.data || {};
  if(d.tipo === 'encher') e.waitUntil(encherSePreciso().catch(() => {}));
  if(d.tipo === 'teste-offline') testeAte = Date.now() + (d.ms || 0); // TESTE TEMPORÁRIO
  if(d.tipo === 'status') e.waitUntil(status().then(x => e.source && e.source.postMessage(x)));
});

// ---------- guardar a lista ----------
let enchendo = null;
async function lerInfo(k){ const r = await (await caches.open(INFO)).match(BASE + '__' + k); return r ? r.json() : null; }
async function gravarInfo(k, v){ await (await caches.open(INFO)).put(BASE + '__' + k, new Response(JSON.stringify(v), {headers: {'content-type': 'application/json'}})); }
async function encherSePreciso(){ const t = await lerInfo('quando'); if(t && Date.now() - t < SEIS_HORAS) return; return encher(); }
function encher(){ return enchendo || (enchendo = (async () => {
  try{
    const r = await fetch(BASE + 'sw-arquivos.json', {cache: 'no-store'}); if(!r.ok) return;
    const lista = (await r.json()).arquivos || {};
    const antes = (await lerInfo('mapa')) || {};
    const cache = await caches.open(CORE);
    const falta = [];
    for(const [p, h] of Object.entries(lista)){ if(antes[p] !== h || !(await cache.match(BASE + p))) falta.push(p); }
    const feito = {...antes};
    for(const p of Object.keys(feito)) if(!(p in lista)) { delete feito[p]; await cache.delete(BASE + p); }
    await emLotes(falta, 6, async p => {
      try{ const res = await fetch(BASE + p, {cache: 'no-cache'}); if(res.ok){ await cache.put(BASE + p, res); feito[p] = lista[p]; } }catch(e){}
    });
    await gravarInfo('mapa', feito);
    await guardarSprites().catch(() => {});
    await gravarInfo('quando', Date.now());
  } finally { enchendo = null; }
})()); }
async function emLotes(itens, n, f){ let i = 0; await Promise.all(Array.from({length: n}, async () => { while(i < itens.length) await f(itens[i++]); })); }

// ---------- imagens dos Pokémon do meta (vêm do Showdown) ----------
const HYPHEN_BASE = ['ho-oh','porygon-z','kommo-o','jangmo-o','hakamo-o','chi-yu','chien-pao','ting-lu','wo-chien'];
const toID = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
function spriteId(name){ const n = String(name).toLowerCase().replace(/[’']/g, '').replace(/\./g, '').replace(/ /g, '');
  for(const b of HYPHEN_BASE) if(n === b || n.startsWith(b + '-')){ const r = n.slice(b.length + 1); return b.replace(/-/g, '') + (r ? '-' + r.replace(/-/g, '') : ''); }
  const i = n.indexOf('-'); return i < 0 ? toID(n) : toID(n.slice(0, i)) + '-' + toID(n.slice(i + 1)); }
const SPR_FIX = {'floette-eternal': 'floette'};
async function jsonGuardado(nome){ const r = await caches.match(BASE + 'data/' + nome); return r ? r.json() : null; }
async function guardarSprites(){
  const [M, T, TL, E] = await Promise.all(['meta.json', 'times.json', 'tier.json', 'especies.json'].map(n => jsonGuardado(n).catch(() => null)));
  const nomes = new Set();
  for(const p of (M && M.pokemon) || []) nomes.add(p.name);
  for(const t of [...((T && T.times) || []), ...((T && T.composicoes) || [])]) for(const p of t.pokemon || []) nomes.add(p);
  if(TL) for(const k of Object.keys(TL.tiers || {})) for(const p of TL.tiers[k]) nomes.add(p.name);
  // Megas de quem está no meta
  if(E && E.especies){ const base = new Set([...nomes].map(toID)); for(const s of Object.values(E.especies)) if(/-Mega/.test(s.n) && s.base && base.has(toID(s.base))) nomes.add(s.n); }
  const urls = [...nomes].map(n => { let id = spriteId(n); id = SPR_FIX[id] || id; return SHOWDOWN + 'home-centered/' + id + '.png'; });
  const cache = await caches.open(SPR);
  await emLotes(urls, 6, async u => { if(await cache.match(u)) return; try{ const res = await fetch(u, {mode: 'cors'}); if(res.ok) await cache.put(u, res); }catch(e){} });
}

// ---------- servir ----------
const semBusca = u => { const x = new URL(u); x.search = ''; x.hash = ''; if(x.pathname.endsWith('/')) x.pathname += 'index.html'; return x.href; };
const ehManualPesado = p => /^manual\/(pg|pg-en)\//.test(p) || /^manual\/.*\.pdf$/.test(p) || /^manual\/pdfjs\//.test(p);

self.addEventListener('fetch', e => {
  const req = e.request; if(req.method !== 'GET') return;
  const url = req.url;
  if(url.startsWith(SHOWDOWN)) return e.respondWith(sprite(req));
  if(!url.startsWith(BASE)) return;                    // YouTube, fontes, ladder ao vivo: passa direto
  e.respondWith(site(req));
});

async function sprite(req){
  const cache = await caches.open(SPR);
  const hit = await cache.match(req.url); if(hit) return hit;
  if(testeAte > Date.now()) return Response.error();
  try{ const res = await fetch(req.url, {mode: 'cors'}); if(res.ok){ cache.put(req.url, res.clone()); return res; } return res; }
  catch(e){ try{ return await fetch(req); }catch(e2){ return Response.error(); } }
}

let testeAte = 0; // TESTE TEMPORÁRIO
async function status(){ const out = {}; for(const k of [CORE, SPR, MAN]) out[k] = (await (await caches.open(k)).keys()).length; out.quando = await lerInfo('quando'); out.teste = testeAte > Date.now(); return out; }
async function site(req){
  const chave = semBusca(req.url), p = chave.slice(BASE.length);
  const faixa = req.headers.has('range');
  try{
    if(testeAte > Date.now()) throw new Error('teste offline');
    const res = await fetch(req);
    if(res.ok && res.status === 200 && !faixa && res.type === 'basic'){
      if(!ehManualPesado(p)) (await caches.open(CORE)).put(chave, res.clone());
      if(p === 'data/meta.json') encherSePreciso().catch(() => {});
    }
    return res;
  }catch(err){
    let hit = await caches.match(chave);
    if(!hit && /^manual\/(pg|pg-en)\/\d+\/\d+\.webp$/.test(p)) hit = await caches.match(BASE + p.replace(/\/\d+\/(\d+\.webp)$/, '/860/$1'));
    if(!hit && req.mode === 'navigate') hit = await caches.match(BASE + 'index.html');
    if(!hit) return Response.error();
    if(faixa) return parte(hit, req.headers.get('range'));
    if(/\.pdf$/.test(p)){ // sem internet o PDF vem inteiro, sem pedidos por partes
      const h = new Headers(hit.headers); h.delete('accept-ranges');
      return new Response(hit.body, {status: 200, headers: h});
    }
    return hit;
  }
}

// Pedido por partes (música, PDF) atendido a partir da cópia inteira
async function parte(res, range){
  const blob = await res.blob(), tam = blob.size;
  const m = /bytes=(\d*)-(\d*)/.exec(range || '');
  let ini = m && m[1] ? +m[1] : 0, fim = m && m[2] ? +m[2] : tam - 1;
  if(m && !m[1] && m[2]){ ini = Math.max(0, tam - +m[2]); fim = tam - 1; }
  fim = Math.min(fim, tam - 1);
  if(ini > fim) return new Response(null, {status: 416, headers: {'content-range': 'bytes */' + tam}});
  return new Response(blob.slice(ini, fim + 1), {status: 206, headers: {
    'content-type': res.headers.get('content-type') || 'application/octet-stream',
    'content-range': `bytes ${ini}-${fim}/${tam}`, 'content-length': String(fim - ini + 1), 'accept-ranges': 'bytes'}});
}
