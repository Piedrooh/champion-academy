// Lê replays públicos do Showdown (formato da temporada) e descobre, para cada time pronto,
// o que os jogadores fizeram de verdade: com quem começaram, quais 4 levaram, o que usaram no turno 1 e qual Mega evoluíram.
// Guarda um resumo compacto de cada partida em .cache/replays.json (fica no cache do GitHub Actions, não vai para o site)
// e publica só o agregado em data/planos-reais.json.
import fs from 'node:fs';

const BASE = 'https://replay.pokemonshowdown.com';
const CACHE = '.cache/replays-v2.json';
const OUT = 'data/planos-reais.json';
const DIAS = 21;               // janela de partidas consideradas
const RATING_MIN = 1300;       // partidas abaixo disso ficam de fora
const MAX_NOVAS = Number(process.env.MAX_NOVAS || 2000);   // logs novos lidos por rodada
const MAX_PAGINAS = Number(process.env.MAX_PAGINAS || 200);
const BOT = /bot\b|bot$|^bot|stockvish|coach|-ai\b|\bai$|mizuki-ai|^guest /i;

const times = JSON.parse(fs.readFileSync('data/times.json', 'utf8'));
const formato = times.formato;
const base = n => { const x = String(n || '').split(',')[0].trim().replace(/-Mega(-[XYZ])?$/, '').replace(/-\*$/, ''); return /^Urshifu/.test(x) ? 'Urshifu' : x; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tipo = 'json', tent = 3){
  for(let i = 0; i < tent; i++){
    try{
      const r = await fetch(url, {headers: {'user-agent': 'champion-academy-stats (github pages)'}});
      if(r.status === 429){ await sleep(3000 * (i + 1)); continue; }
      if(!r.ok) throw new Error(r.status + ' ' + url);
      return tipo === 'json' ? await r.json() : await r.text();
    }catch(e){ if(i === tent - 1) throw e; await sleep(1000 * (i + 1)); }
  }
}

// ---------- ler um log ----------
export function lerLog(log){
  const L = log.split('\n');
  const lado = {p1: {nome: '', rating: 0, prev: [], lead: [], leva: [], t1: {}, mega: null}, p2: {nome: '', rating: 0, prev: [], lead: [], leva: [], t1: {}, mega: null}};
  const apelido = {};        // 'p1a: Nick' -> espécie
  let turno = 0, vencedor = null;
  for(const l of L){
    const c = l.split('|'); const tag = c[1];
    if(tag === 'player' && c[3]){ lado[c[2]].nome = c[3]; lado[c[2]].rating = Number(c[5]) || 0; }
    else if(tag === 'poke'){ lado[c[2]].prev.push(base(c[3])); }
    else if(tag === 'switch' || tag === 'drag'){
      const pos = c[2].slice(0, 3), quem = c[2].slice(0, 2), nick = c[2].replace(/^p\d[ab]: /, '');
      const sp = base(c[3]); apelido[quem + ': ' + nick] = sp; apelido[pos + ': ' + nick] = sp;
      const s = lado[quem]; if(!s.leva.includes(sp)) s.leva.push(sp);
      if(turno === 0 && s.lead.length < 2) s.lead.push(sp);
    }
    else if(tag === 'turn'){ turno = Number(c[2]); }
    else if(tag === 'detailschange' && /-Mega/.test(c[3] || '')){ const quem = c[2].slice(0, 2); lado[quem].mega = String(c[3]).split(',')[0].trim(); }
    else if(tag === '-mega'){ const quem = c[2].slice(0, 2); if(!lado[quem].mega) lado[quem].mega = base(c[3]) + '-Mega'; }
    else if(tag === 'move' && turno === 1 && !/\[from\]/.test(l)){
      const quem = c[2].slice(0, 2), sp = apelido[c[2]] || base(c[2].replace(/^p\d[ab]: /, ''));
      const s = lado[quem]; if(s.lead.includes(sp) && !s.t1[sp]) s.t1[sp] = c[3];
    }
    else if(tag === 'win'){ vencedor = c[2]; }
  }
  if(!vencedor || lado.p1.prev.length !== 6 || lado.p2.prev.length !== 6) return null;
  return ['p1', 'p2'].map(k => { const s = lado[k]; return {nome: s.nome, r: s.rating, prev: s.prev.slice().sort(), lead: s.lead.slice().sort(), leva: s.leva.slice(0, 4).sort(), t1: s.t1, mega: s.mega, v: s.nome === vencedor}; });
}

// ---------- coletar ----------
async function coletar(cache){
  const lidos = new Set(cache.partidas.map(p => p.id).concat(cache.ruins || []));
  const corte = Date.now() / 1000 - DIAS * 86400;
  const fila = []; let paginas = 0;
  // passo 1: do mais novo até alcançar o que já foi lido; passo 2: continua de onde parou para trás (até a janela de dias)
  async function varre(before, pararNoVisto){
    while(paginas < MAX_PAGINAS && fila.length < MAX_NOVAS){
      const url = `${BASE}/search.json?format=${formato}` + (before ? `&before=${before}` : '');
      let lista; try{ lista = await get(url); }catch(e){ console.log('busca falhou:', e.message); return; }
      paginas++;
      if(!Array.isArray(lista) || !lista.length) return;
      let vistos = 0, fim = false;
      for(const x of lista.slice(0, 50)){
        if(x.uploadtime < corte){ fim = true; break; }
        if(lidos.has(x.id)){ vistos++; continue; }
        lidos.add(x.id);
        if(x.private || x.password) continue;
        if((x.rating || 0) < RATING_MIN) continue;
        if((x.players || []).every(n => BOT.test(n))) continue;
        fila.push(x);
      }
      const ult = lista[Math.min(lista.length, 50) - 1];
      if(ult) cache.maisAntigo = Math.min(cache.maisAntigo || Infinity, ult.uploadtime);
      if(fim || !ult || lista.length < 51) { if(!pararNoVisto) cache.completo = true; return; }
      if(pararNoVisto && vistos >= 25) return;
      before = ult.uploadtime;
      await sleep(250);
    }
  }
  const tinha = cache.partidas.length > 0;
  if(tinha && !cache.maisAntigo) cache.maisAntigo = Math.min(...cache.partidas.map(p => p.t));
  await varre(null, tinha);
  if(tinha && !cache.completo && cache.maisAntigo) await varre(cache.maisAntigo, false);
  console.log(`páginas lidas: ${paginas}, logs novos para ler: ${fila.length}`);
  let ok = 0, i = 0;
  await Promise.all(Array.from({length: 4}, async () => {
    while(i < fila.length){
      const x = fila[i++];
      try{
        const log = await get(`${BASE}/${x.id}.log`, 'text');
        const lados = lerLog(log);
        if(!lados){ (cache.ruins ||= []).push(x.id); continue; }
        for(const s of lados) if(!BOT.test(s.nome)) cache.partidas.push({id: x.id, t: x.uploadtime, r: s.r || x.rating || 0, prev: s.prev, lead: s.lead, leva: s.leva, t1: s.t1, mega: s.mega, v: s.v});
        ok++;
      }catch(e){ /* tenta de novo na próxima rodada */ }
      await sleep(150);
    }
  }));
  console.log(`logs lidos agora: ${ok}`);
  cache.partidas = cache.partidas.filter(p => p.t >= corte);
  cache.ruins = (cache.ruins || []).slice(-3000);
}

// ---------- agregar por time pronto ----------
const conta = (arr, k) => { const m = new Map(); for(const x of arr){ const c = k(x); if(c == null) continue; m.set(c, (m.get(c) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
function agregar(partidas){
  const res = {};
  for(const t of times.times){
    const seis = (t.sets ? t.sets.map(s => base(s.species)) : t.pokemon.map(base));
    if(seis.length !== 6) continue;
    const chave = seis.slice().sort().join('|');
    const iguais = n => partidas.filter(p => p.prev.filter(x => seis.includes(x)).length >= n);
    let ps = iguais(6), nivel = 6;
    if(ps.length < 10){ ps = iguais(5); nivel = 5; }
    if(ps.length < 3) continue;
    const t1 = {};
    for(const sp of seis){ const mv = conta(ps.filter(p => p.t1 && p.t1[sp]), p => p.t1[sp]).slice(0, 3); if(mv.length) t1[sp] = mv; }
    res[chave] = {
      n: ps.length, nivel,
      vitorias: ps.filter(p => p.v).length,
      rating: Math.round(ps.reduce((a, p) => a + (p.r || 0), 0) / ps.length),
      leads: conta(ps.filter(p => p.lead.length === 2 && p.lead.every(x => seis.includes(x))), p => p.lead.join('+')).slice(0, 3),
      leva: conta(ps.filter(p => p.leva.length === 4 && p.leva.every(x => seis.includes(x))), p => p.leva.join('+')).slice(0, 3),
      t1,
      pares: conta(ps.filter(p => p.lead.length === 2 && p.lead.every(x => seis.includes(x))), p => p.lead.join('+')).slice(0, 3).map(([par, c]) => {
        const qs = ps.filter(p => p.lead.join('+') === par), sp = par.split('+');
        const t = {}; for(const x of sp) t[x] = conta(qs.filter(p => p.t1 && p.t1[x]), p => p.t1[x]).slice(0, 3);
        const atras = conta(qs.filter(p => p.leva.length === 4 && p.leva.every(y => seis.includes(y))), p => p.leva.filter(y => !sp.includes(y)).join('+'))[0] || null;
        return {par, n: c, v: qs.filter(p => p.v).length, t1: t, atras};
      }),
      mega: conta(ps.filter(p => !p.mega || seis.includes(base(p.mega))), p => p.mega).slice(0, 2),
      semMega: ps.filter(p => !p.mega).length,
      ultima: Math.max(...ps.map(p => p.t))
    };
  }
  return res;
}

// ---------- rodar ----------
if(import.meta.url === `file://${process.argv[1]}`){
  fs.mkdirSync('.cache', {recursive: true});
  let cache = {partidas: [], ruins: []};
  try{ cache = JSON.parse(fs.readFileSync(CACHE, 'utf8')); }catch(e){}
  await coletar(cache);
  fs.writeFileSync(CACHE, JSON.stringify(cache));
  const out = {formato, geradoEm: new Date().toISOString(), dias: DIAS, ratingMin: RATING_MIN, partidas: cache.partidas.length, times: agregar(cache.partidas)};
  if(cache.partidas.length) fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`partidas na janela: ${cache.partidas.length}; times com dados: ${Object.keys(out.times).length} de ${times.times.length}`);
}
