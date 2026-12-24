// Atualiza os dados do Hub (meta, times e regras) a partir de fontes públicas.
// Roda no GitHub Actions a cada 6 horas (.github/workflows/atualizar-dados.yml).
// Saída: data/meta.json, data/times.json, data/regras.json
// Se uma fonte falhar, o arquivo antigo fica como está (o site nunca fica vazio).
import fs from 'node:fs/promises';
import { parseTier, parseCounters } from './pika-parse.mjs';
import { parseCalendar, parseFeed, ladder } from './arena-parse.mjs';

const PIKA = 'https://www.pikalytics.com';
const UA = { 'User-Agent': 'ChampionAcademyBot/1.0 (site de estudo de VGC)' };
const OUT = new URL('../data/', import.meta.url);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return await r.text();
      console.warn('HTTP', r.status, url);
    } catch (e) { console.warn('ERRO', url, e.message); }
    await sleep(1500 * (i + 1));
  }
  throw new Error('falhou: ' + url);
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { console.warn(e.message); out[k] = null; } }
  }));
  return out;
}

// ---------- helpers de markdown ----------
const lines = md => md.split('\n');
function section(md, title, level = '## ') {
  const L = lines(md); const i = L.findIndex(l => l.startsWith(level) && l.includes(title));
  if (i < 0) return [];
  const out = [];
  for (let j = i + 1; j < L.length; j++) { if (L[j].startsWith('## ') || (level === '### ' && L[j].startsWith('### '))) break; out.push(L[j]); }
  return out;
}
const pct = ls => ls.map(l => l.match(/^- \*\*(.+?)\*\*: ([\d.]+)%/)).filter(Boolean).map(m => [m[1], +(+m[2]).toFixed(1)]);
const cells = l => l.split('|').slice(1, -1).map(s => s.trim());
const tableRows = ls => ls.filter(l => /^\|\s*\d+\s*\|/.test(l)).map(cells);
const field = (md, name) => { const m = md.match(new RegExp('\\*\\*' + name + '\\*\\*\\s*\\|?\\s*:?\\s*([^|\\n]+)')); return m ? m[1].trim().replace(/`/g, '') : null; };
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const typeList = s => (s || '').split(',').map(x => x.trim()).filter(x => x && x !== 'None').map(x => { const m = x.match(/^(\w+)\s*\((.+)\)/); return m ? [m[1], m[2]] : [x, '']; });

// ---------- META ----------
async function meta() {
  const idx = await get(PIKA + '/ai/pokedex');
  const slug = (idx.match(/\*\*Format Code\*\*:?\s*`([^`]+)`/) || [])[1];
  if (!slug) throw new Error('não achei o código do formato');
  const md = await get(`${PIKA}/ai/pokedex/${slug}`);
  const formatName = (md.match(/^# (.+?) - Best/m) || [])[1] || slug;
  const rows = lines(md).filter(l => /^\| \d+ \| \*\*/.test(l)).map(l => {
    const c = cells(l);
    return { rank: +c[0], name: c[1].replace(/\*/g, ''), usage: +parseFloat(c[2]).toFixed(2), win: +parseFloat(c[3]).toFixed(1), record: c[4], ai: (l.match(/\[AI\]\((https:[^)]+)\)/) || [])[1] };
  });
  if (rows.length < 10) throw new Error('lista de uso curta demais');
  const cores = {};
  for (const n of [2, 3, 4]) cores[n] = tableRows(section(md, `${n}-Pokemon Cores`, '### ')).slice(0, 8).map(c => ({ core: c[1].split(',').map(s => s.trim()), teams: +c[2], usage: c[3] }));
  let updated = null;
  const pokemon = await pool(rows.slice(0, 50), 5, async r => {
    const p = await get(r.ai || `${PIKA}/ai/pokemon/${slugify(r.name)}`);
    updated = updated || field(p, 'Data Updated');
    const builds = [];
    const L = section(p, 'Most Common');
    let cur = null;
    for (const l of L) {
      let m;
      if ((m = l.match(/^### Build \d+: (\d+) of (\d+) teams \(([\d.]+)%\)/))) { cur = { share: +m[3], teams: +m[1] }; builds.push(cur); }
      else if (cur && (m = l.match(/^- \*\*(Item|Ability|Moves|Tournament Win Rate|Best Finish|Paired With)\*\*: (.+)/))) {
        const k = { Item: 'item', Ability: 'ability', Moves: 'moves', 'Tournament Win Rate': 'win', 'Best Finish': 'best', 'Paired With': 'with' }[m[1]];
        cur[k] = k === 'moves' ? m[2].split(',').map(s => s.trim()) : m[2].replace(/\\\|/g, '|').trim();
      }
    }
    const tm = section(p, 'Defensive Type');
    const pick = k => (tm.find(l => l.includes(k)) || '').split('|').slice(2, -1).join('').trim();
    const { ai, ...rest } = r;
    return {
      ...rest,
      moves: pct(section(p, 'Common Moves')).slice(0, 10),
      items: pct(section(p, 'Common Items')).slice(0, 6),
      abilities: pct(section(p, 'Common Abilities')).slice(0, 3),
      mates: pct(section(p, 'Common Teammates')).slice(0, 8),
      builds: builds.slice(0, 3),
      weak: typeList(pick('Weak To')), resist: typeList(pick('Resists')), immune: typeList(pick('Immune To')),
    };
  });
  const lista = pokemon.filter(Boolean);
  if (lista.length < 10) throw new Error('poucos pokémon com detalhes');
  return { formato: slug, nome: formatName, atualizadoFonte: updated, fonte: `${PIKA}/pokedex/${slug}`, pokemon: lista, cores };
}

// ---------- TIMES ----------
const SPECIES_FIX = { 'Indeedee ♀': 'Indeedee-F', 'Indeedee ♂': 'Indeedee', 'Meowstic ♀': 'Meowstic-F', 'Basculegion ♀': 'Basculegion-F', 'Oinkologne ♀': 'Oinkologne-F' };
function decode(s) { return s.replace(/&#039;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim(); }
function parseTeamlist(html) {
  const blocks = html.split('<div class="pkmn">').slice(1);
  return blocks.map(b => {
    const img = (b.match(/pokemon\/gen\d+\/([a-z0-9-]+)\.png/) || [])[1] || '';
    const shown = decode((b.match(/<span>([^<]+)<\/span>/) || [])[1] || '');
    const fromImg = img.includes('-') ? img.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('-') : '';
    const species = SPECIES_FIX[shown] || fromImg || shown || img;
    const item = decode((b.match(/class="item">([^<]*)</) || [])[1] || '');
    const ability = decode(((b.match(/class="ability">([^<]*)</) || [])[1] || '').replace(/^Ability:\s*/, ''));
    const nature = decode(((b.match(/class="nature">([^<]*)</) || [])[1] || '').replace(/\s*Nature$/, ''));
    const moves = [...(b.split('<ul class="attacks">')[1] || '').split('</ul>')[0].matchAll(/<li>([^<]+)<\/li>/g)].map(m => decode(m[1]));
    return { species, item, ability, nature, moves };
  }).filter(p => p.species);
}
function paste(team) {
  return team.map(p => [
    `${p.species}${p.item ? ' @ ' + p.item : ''}`,
    p.ability ? `Ability: ${p.ability}` : null, 'Level: 50',
    p.nature ? `${p.nature} Nature` : null,
    ...p.moves.map(m => `- ${m}`),
  ].filter(Boolean).join('\n')).join('\n\n');
}
async function times(slug) {
  let md;
  try { md = await get(`${PIKA}/ai/topteams/${slug}`, 1); if (!/Top Teams Table/.test(md)) throw 0; } catch { md = await get(`${PIKA}/ai/topteams`); }
  const archetypes = tableRows(section(md, 'Top Archetypes').map(l => l.replace(/^\| (\w)/, '| 0 | $1'))).map(c => ({ nome: c[1], share: c[2], times: +c[3] }));
  const arq = lines(md).filter(l => /^\| [A-Z][\w ]+ \| [\d.]+% \|/.test(l)).map(l => { const c = cells(l); return { nome: c[0], share: c[1], times: +c[2] }; });
  const rows = lines(section(md, 'Top Teams Table').join('\n')).filter(l => /^\| \d+ \|/.test(l)).map(l => {
    const c = cells(l);
    const pokes = c[c.length - 1].split(',').map(s => s.trim());
    const tipos = c[c.length - 2];
    return { rank: +c[0], autor: c[1], record: c[2], torneio: c.slice(3, -2).join(' | '), estilos: tipos === 'None' ? [] : tipos.split(',').map(s => s.trim()), pokemon: pokes };
  });
  const links = [...section(md, 'Source Links').join('\n').matchAll(/\*\*Team (\d+)\*\*: \[[^\]]*\]\((https:\/\/play\.limitlesstcg\.com\/[^)]+)\)/g)].map(m => [+m[1], m[2]]);
  await pool(links, 3, async ([rank, url]) => {
    const t = rows.find(r => r.rank === rank); if (!t) return;
    const html = await get(url);
    const sets = parseTeamlist(html);
    if (sets.length >= 4) { t.sets = sets; t.paste = paste(sets); t.link = url; }
  });
  let composicoes = [];
  try {
    const tu = await get(`${PIKA}/ai/team-usage/${slug}`);
    composicoes = tableRows(section(tu, 'Team Usage Table')).slice(0, 12).map(c => ({ usos: +c[1], win: c[2], record: c[3], pokemon: c[5].split(',').map(s => s.trim()) }));
  } catch (e) { console.warn('team-usage', e.message); }
  if (rows.length < 5) throw new Error('poucos times');
  return { formato: slug, atualizadoFonte: field(md, 'Data Updated'), fonte: `${PIKA}/topteams`, estilos: arq.length ? arq : archetypes, times: rows, composicoes };
}

// ---------- REGRAS ----------
const MESES = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
function isoDate(d, m, y) { return `${y}-${String(MESES[m.toLowerCase()]).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
async function regras(anterior, slug) {
  const html = await get('https://victoryroad.pro/champions-regulations/');
  const txt = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&#8211;|&ndash;|&#8212;/g, '–').replace(/\s+/g, ' ');
  const sets = [];
  const re = /Regulation Set ([A-Z]-[A-Z])\s*:\s*(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December)(?:,? (\d{4}))?\s*[–—-]\s*(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December),? (\d{4})/g;
  let m;
  while ((m = re.exec(txt))) {
    const y2 = +m[7]; const y1 = m[4] ? +m[4] : (MESES[m[3].toLowerCase()] > MESES[m[6].toLowerCase()] ? y2 - 1 : y2);
    const s = { nome: m[1], inicio: isoDate(m[2], m[3], y1), fim: isoDate(m[5], m[6], y2) };
    if (!sets.find(x => x.nome === s.nome)) sets.push(s);
  }
  const hoje = new Date().toISOString().slice(0, 10);
  const atual = sets.filter(s => s.inicio <= hoje).sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
  const out = structuredClone(anterior);
  if (sets.length) out.temporadas = sets.sort((a, b) => a.inicio.localeCompare(b.inicio));
  if (atual) {
    if (out.atual.nome !== atual.nome) {
      // Regulação nova: guarda a antiga e marca que os detalhes precisam de revisão.
      out.historico = [...(out.historico || []), { nome: out.atual.nome, inicio: out.atual.inicio, fim: out.atual.fim }];
      out.atual = { ...out.atual, nome: atual.nome, inicio: atual.inicio, fim: atual.fim, revisar: true, novidades: [] };
    } else { out.atual.inicio = atual.inicio; out.atual.fim = atual.fim; }
  }
  const prox = sets.find(s => s.inicio > hoje);
  out.proxima = prox || null;
  out.formatoShowdown = slug || out.formatoShowdown;
  return out;
}

// ---------- TIER LIST + GUIAS ----------
async function tierList() {
  const t = parseTier(await get(`${PIKA}/ai/tier-list`));
  if (t.lista.length < 20) throw new Error('tier list curta demais');
  return t;
}
async function guias(t, metaJson) {
  const alvo = new Map(t.lista.map(p => [p.name, p.slug]));
  for (const p of (metaJson?.pokemon || [])) if (!alvo.has(p.name)) alvo.set(p.name, slugify(p.name));
  const out = {};
  await pool([...alvo], 4, async ([name, slug]) => {
    const c = parseCounters(await get(`${PIKA}/ai/counters/${slug}`, 2));
    if (c.contras.length || c.parceiros.length) out[name] = c;
  });
  if (Object.keys(out).length < 15) throw new Error('poucos guias');
  return { formato: t.formato, atualizadoFonte: t.atualizadoFonte, fonte: `${PIKA}/counters`, pokemon: Object.fromEntries(Object.entries(out).sort()) };
}
function historico(ant, t) {
  const h = ant || { semanas: [] };
  const chave = (t.janela || '').replace(/,?\s*live$/i, '').trim() || t.atualizadoFonte;
  const snap = { semana: chave, data: t.atualizadoFonte, r: Object.fromEntries(t.lista.map(p => [p.name, [p.rank, p.tier, p.usage, p.win]])) };
  const i = h.semanas.findIndex(s => s.semana === chave && s.formato === t.formato);
  snap.formato = t.formato;
  if (i >= 0) h.semanas[i] = snap; else h.semanas.push(snap);
  h.semanas = h.semanas.slice(-12);
  return h;
}

// ---------- ARENA: calendário, notícias e ladder ----------
const VR = 'https://victoryroad.pro';
async function calendario() {
  let url = null;
  try { const home = await get(VR + '/', 2); url = (home.match(/href=["'](https:\/\/victoryroad\.pro\/\d{4}-season-calendar\/?)["']/) || [])[1]; } catch {}
  url = url || `${VR}/${new Date().getUTCFullYear() + (new Date().getUTCMonth() >= 8 ? 1 : 0)}-season-calendar/`;
  const eventos = parseCalendar(await get(url));
  if (eventos.length < 10) throw new Error('calendário curto demais');
  return { fonte: url, eventos };
}
async function noticias() {
  const itens = [];
  for (const pg of ['', '?paged=2', '?paged=3']) { try { itens.push(...parseFeed(await get(`${VR}/feed/${pg}`, 2))); } catch (e) { if (!pg) throw e; } }
  const vistos = new Set();
  const lista = itens.filter(i => i.titulo && !vistos.has(i.link) && vistos.add(i.link)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 20);
  if (!lista.length) throw new Error('sem notícias');
  return { fonte: VR, noticias: lista };
}
async function ladderShowdown(slug) {
  const js = JSON.parse(await get(`https://pokemonshowdown.com/ladder/${slug}.json`));
  const top = ladder(js); if (top.length < 10) throw new Error('ladder curta');
  return { formato: slug, fonte: `https://pokemonshowdown.com/ladder/${slug}`, top };
}

// ---------- main ----------
async function readJson(name) { try { return JSON.parse(await fs.readFile(new URL(name, OUT), 'utf8')); } catch { return null; } }
async function writeIfChanged(name, obj) {
  const old = await readJson(name);
  const strip = o => { if (!o) return o; const { geradoEm, ...r } = o; return JSON.stringify(r); };
  if (old && strip(old) === strip(obj)) { console.log('sem mudança:', name); return false; }
  obj.geradoEm = new Date().toISOString();
  await fs.writeFile(new URL(name, OUT), JSON.stringify(obj, null, 1) + '\n');
  console.log('atualizado:', name); return true;
}

let slug = null; let erros = 0; const falhas = [];
try { const m = await meta(); slug = m.formato; await writeIfChanged('meta.json', m); } catch (e) { erros++; falhas.push('meta'); console.error('META', e.message); }
try { const t = await times(slug || (await readJson('meta.json'))?.formato); await writeIfChanged('times.json', t); } catch (e) { erros++; falhas.push('times'); console.error('TIMES', e.message); }
try { const ant = await readJson('regras.json'); if (ant) await writeIfChanged('regras.json', await regras(ant, slug)); } catch (e) { erros++; falhas.push('regras'); console.error('REGRAS', e.message); }
try {
  const t = await tierList();
  const { lista, ...tj } = t;
  await writeIfChanged('tier.json', { ...tj, fonte: `${PIKA}/tier-list` });
  await writeIfChanged('tier-historico.json', historico(await readJson('tier-historico.json'), t));
  try { await writeIfChanged('guias.json', await guias(t, await readJson('meta.json'))); } catch (e) { falhas.push('guias'); console.error('GUIAS', e.message); }
} catch (e) { falhas.push('tier'); console.error('TIER', e.message); }
try { await writeIfChanged('torneios.json', await calendario()); } catch (e) { falhas.push('torneios'); console.error('TORNEIOS', e.message); }
try { await writeIfChanged('noticias.json', await noticias()); } catch (e) { falhas.push('noticias'); console.error('NOTICIAS', e.message); }
try { const sl = slug || (await readJson('meta.json'))?.formato; if (sl) await writeIfChanged('ladder.json', await ladderShowdown(sl)); } catch (e) { falhas.push('ladder'); console.error('LADDER', e.message); }
await fs.writeFile(new URL('status.json', OUT), JSON.stringify({ conferidoEm: new Date().toISOString(), falhas }) + '\n');
if (erros === 3) process.exit(1);
