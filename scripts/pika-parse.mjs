// Leitura das páginas /ai do Pikalytics (tier list e counters).
// Funciona com o markdown normal ou com as quebras de linha achatadas.
const nm = s => s.trim().replace(/\s+/g, '-');
const num = s => +String(s).replace(/,/g, '');
function between(md, start, ends) {
  const i = md.indexOf(start); if (i < 0) return '';
  let j = md.length;
  for (const e of ends) { const k = md.indexOf(e, i + start.length); if (k >= 0 && k < j) j = k; }
  return md.slice(i + start.length, j);
}
const qi = (md, k) => { const m = md.match(new RegExp('\\|\\s*' + k + '\\s*\\|\\s*([^|\\n]+?)\\s*\\|')); return m ? m[1].trim() : null; };

export function parseTier(md) {
  const mov = txt => [...txt.matchAll(/\|\s*\[([^\]]+)\]\([^)]*\/counters\/([a-z0-9-]+)\)\s*\|\s*([SABCD])(?:\s*\(([SABCD])\s*→\s*([SABCD])\))?\s*\|\s*#(\d+)\s*\|\s*([\d.]+)%\s*\|\s*([\d.]+)%\s*\|\s*([▲▼])(\d+)\s*\|/g)]
    .map(m => ({ name: nm(m[1]), slug: m[2], tier: m[3], de: m[4] || null, rank: +m[6], usage: +m[7], win: +m[8], passo: (m[9] === '▲' ? 1 : -1) * +m[10] }));
  const sobe = mov(between(md, '### Rising', ['### Falling', '## S Tier']));
  const cai = mov(between(md, '### Falling', ['## S Tier', '## A Tier']));
  const tiers = {}; const lista = [];
  for (const T of ['S', 'A', 'B', 'C', 'D']) {
    const txt = between(md, `## ${T} Tier`, ['## S Tier', '## A Tier', '## B Tier', '## C Tier', '## D Tier', '## Notable', '## Frequently'].filter(x => x !== `## ${T} Tier`));
    tiers[T] = [...txt.matchAll(/\|\s*(\d+)\s*\|\s*\[([^\]]+)\]\([^)]*\/counters\/([a-z0-9-]+)\)\s*\|\s*([\d.]+)%\s*\|\s*([\d.]+)%\s*\|\s*([\d.]+)%\s*\|/g)]
      .map(m => ({ rank: +m[1], name: nm(m[2]), slug: m[3], usage: +m[4], bring: +m[5], win: +m[6] }));
    tiers[T].forEach(p => lista.push({ ...p, tier: T }));
  }
  const notas = {};
  const nt = between(md, '## Notable numbers', ['## Frequently', '## Related']);
  let m;
  if ((m = nt.match(/Best lead pair\*\*:\s*([^+]+?)\s*\+\s*(.+?) leads have won ([\d.]+)% of ([\d,]+) games/))) notas.melhorLead = { a: nm(m[1]), b: nm(m[2]), win: +m[3], jogos: num(m[4]) };
  if ((m = nt.match(/Biggest gain from bringing it\*\*:\s*(.+?) teams win ([\d.]+)% when it is brought and ([\d.]+)% when it is benched/))) notas.maiorGanho = { name: nm(m[1]), levado: +m[2], banco: +m[3] };
  if ((m = nt.match(/Wins more on the bench\*\*:\s*(.+?) teams win ([\d.]+)% when it is brought and ([\d.]+)% when it is benched/))) notas.melhorNoBanco = { name: nm(m[1]), levado: +m[2], banco: +m[3] };
  if ((m = nt.match(/Most often left in the back\*\*:\s*(.+?) is on ([\d.]+)% of teams and brought in ([\d.]+)%/))) notas.maisNoBanco = { name: nm(m[1]), usage: +m[2], bring: +m[3] };
  if ((m = nt.match(/Worst matchup in the top 20\*\*:\s*(.+?) wins ([\d.]+)% when brought, and ([\d.]+)% when (.+?) is on the other side \(([\d,]+) games\)/))) notas.piorConfronto = { name: nm(m[1]), win: +m[2], contra: +m[3], rival: nm(m[4]), jogos: num(m[5]) };
  if ((m = nt.match(/Best win rate under 8% usage\*\*:\s*(.+?) is on ([\d.]+)% of teams and wins ([\d.]+)%/))) notas.joia = { name: nm(m[1]), usage: +m[2], win: +m[3] };
  const janela = qi(md, 'Data window');
  const comp = (md.match(/## Rising & Falling \((.+?) vs (.+?)\)\s/) || []);
  return { formato: qi(md, 'Format'), janela, comparacao: comp[1] ? { agora: comp[1], antes: comp[2] } : null, atualizadoFonte: qi(md, 'Data Updated'), jogos: num(qi(md, 'Games') || 0), times: num(qi(md, 'Teams') || 0), sobe, cai, tiers, lista, notas };
}

export function parseCounters(md) {
  const p = s => { const v = qi(md, s); return v == null ? null : parseFloat(v); };
  const rows = (title, re, map) => [...between(md, title, ['\n## ', ' ## ']).matchAll(re)].map(map);
  const vs = /\|\s*([A-Z][^|\[\]]*?)\s*\|\s*([\d,]+)\s*\|\s*([\d.]+)%\s*\|\s*(-?[\d.]+) pts\s*\|/g;
  const vsMap = m => ({ name: nm(m[1]), jogos: num(m[2]), win: +m[3], dif: +m[4] });
  return {
    tier: qi(md, 'Tier'), usage: p('Usage'), bring: p('Bring rate'), lead: p('Lead rate'),
    winLevado: p('Win rate when brought'), winBanco: p('Win rate when benched'), winLead: p('Win rate when led'), winAtras: p('Win rate when in back'),
    contras: rows('## Top Counters', vs, vsMap).slice(0, 8),
    vence: rows('## Favorable Matchups', vs, vsMap).slice(0, 8),
    parceiros: rows('## Best Teammates', /\|\s*([A-Z][^|\[\]]*?)\s*\|\s*([\d,]+)\s*\|\s*([\d.]+)%\s*\|\s*([\d.]+)x\s*\|\s*([\d.]+)%\s*\|/g, m => ({ name: nm(m[1]), times: num(m[2]), share: +m[3], razao: +m[4], win: +m[5] })).slice(0, 10),
    leads: rows('## Lead Partners', /\|\s*([A-Z][^|\[\]]*?)\s*\|\s*([\d,]+)\s*\|\s*([\d.]+)%\s*\|/g, m => ({ name: nm(m[1]), jogos: num(m[2]), win: +m[3] })).slice(0, 6),
  };
}
