// Copia para o site (sprites/home/) as imagens dos Pokémon que aparecem no meta, nos times e na tier list,
// para que elas também funcionem sem internet. Roda no GitHub Actions depois de atualizar os dados.
// Saída: sprites/home/<id>.png e data/sprites.json (lista do que já está no site).
import fs from 'node:fs/promises';
const RAIZ = new URL('../', import.meta.url);
const DIR = new URL('sprites/home/', RAIZ);
const SPR = 'https://play.pokemonshowdown.com/sprites/';
const UA = {'User-Agent': 'ChampionAcademyBot/1.0 (site de estudo de VGC)'};
const ler = async n => { try { return JSON.parse(await fs.readFile(new URL('data/' + n, RAIZ), 'utf8')); } catch(e) { return null; } };
const toID = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
// Mesma regra do hub/hub.js (H.spriteId)
const HYPHEN_BASE = ['ho-oh','porygon-z','kommo-o','jangmo-o','hakamo-o','chi-yu','chien-pao','ting-lu','wo-chien'];
function spriteId(name){ const n = String(name).toLowerCase().replace(/[’']/g, '').replace(/\./g, '').replace(/ /g, '');
  for(const b of HYPHEN_BASE) if(n === b || n.startsWith(b + '-')){ const r = n.slice(b.length + 1); return b.replace(/-/g, '') + (r ? '-' + r.replace(/-/g, '') : ''); }
  const i = n.indexOf('-'); return i < 0 ? toID(n) : toID(n.slice(0, i)) + '-' + toID(n.slice(i + 1)); }
const SPR_FIX = {'floette-eternal': 'floette'};

const [M, T, TL, E, G] = await Promise.all(['meta.json', 'times.json', 'tier.json', 'especies.json', 'guias.json'].map(ler));
const nomes = new Set();
for(const p of (M && M.pokemon) || []){ nomes.add(p.name); for(const [n] of p.mates || []) nomes.add(n); }
for(const t of [...((T && T.times) || []), ...((T && T.composicoes) || [])]){ for(const p of t.pokemon || []) nomes.add(p); for(const s of t.sets || []) nomes.add(s.species); }
if(TL) for(const k of Object.keys(TL.tiers || {})) for(const p of TL.tiers[k]) nomes.add(p.name);
if(G && G.pokemon) for(const [n, g] of Object.entries(G.pokemon)){ nomes.add(n); for(const k of ['contras', 'vence', 'parceiros', 'leads']) for(const x of g[k] || []) if(x.name) nomes.add(x.name); }
if(E && E.especies){ const base = new Set([...nomes].map(toID)); for(const s of Object.values(E.especies)) if(/-Mega/.test(s.n) && s.base && base.has(toID(s.base))) nomes.add(s.n); }

await fs.mkdir(DIR, {recursive: true});
const tem = new Set((await fs.readdir(DIR)).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)));
const ids = [...new Set([...nomes].filter(Boolean).map(n => { const id = spriteId(n); return SPR_FIX[id] || id; }))];
let novos = 0;
for(const id of ids){
  if(tem.has(id)) continue;
  for(const u of [SPR + 'home-centered/' + id + '.png', SPR + 'gen5/' + id + '.png']){
    try{ const r = await fetch(u, {headers: UA}); if(!r.ok) continue; await fs.writeFile(new URL(id + '.png', DIR), Buffer.from(await r.arrayBuffer())); tem.add(id); novos++; break; }catch(e){}
  }
}
await fs.writeFile(new URL('data/sprites.json', RAIZ), JSON.stringify([...tem].sort()) + '\n');
console.log(`${novos} sprites novos, ${tem.size} no site`);
