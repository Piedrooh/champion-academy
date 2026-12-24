// Calendário (Victory Road), notícias (RSS do Victory Road) e ladder (Showdown).
const ENT = { '&amp;': '&', '&#038;': '&', '&#38;': '&', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&#8217;': '’', '&#8216;': '‘', '&#8211;': '–', '&#8212;': '—', '&ndash;': '–', '&mdash;': '—', '&nbsp;': ' ', '&#160;': ' ', '&lt;': '<', '&gt;': '>', '&#8220;': '“', '&#8221;': '”', '&#233;': 'é', '&eacute;': 'é' };
export const decode = s => String(s).replace(/&[#\w]+;/g, e => ENT[e] ?? (/^&#(\d+);$/.test(e) ? String.fromCodePoint(+e.slice(2, -1)) : e));
const MES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const mm = s => MES[String(s).slice(0, 3).toLowerCase()];
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function parseDate(t) {
  t = t.replace(/\s+/g, ' ').trim();
  let m;
  // 31 Oct–1 Nov 2026 · 2 Dec 2026–14 Feb 2027
  if ((m = t.match(/^(\d{1,2}) ([A-Za-z]{3,})(?: (\d{4}))?\s*[–-]\s*(\d{1,2}) ([A-Za-z]{3,}) (\d{4})/))) {
    const y2 = +m[6], m1 = mm(m[2]), m2 = mm(m[5]); const y1 = m[3] ? +m[3] : (m1 > m2 ? y2 - 1 : y2);
    if (m1 && m2) return { inicio: iso(y1, m1, m[1]), fim: iso(y2, m2, m[4]) };
  }
  // 19–20 Sep 2026
  if ((m = t.match(/^(\d{1,2})\s*[–-]\s*(\d{1,2}) ([A-Za-z]{3,}) (\d{4})/)) && mm(m[3])) return { inicio: iso(m[4], mm(m[3]), m[1]), fim: iso(m[4], mm(m[3]), m[2]) };
  // 24 Oct 2026
  if ((m = t.match(/^(\d{1,2}) ([A-Za-z]{3,}) (\d{4})/)) && mm(m[2])) { const d = iso(m[3], mm(m[2]), m[1]); return { inicio: d, fim: d }; }
  // March 2027 (TBC) · June 2027 (TBD)
  if ((m = t.match(/^([A-Za-z]{3,}) (\d{4})/)) && mm(m[1])) { const d = iso(m[2], mm(m[1]), 1); return { inicio: d, fim: d, aprox: true }; }
  return null;
}

const STATUS = [
  [/sign-?ups? open (\d{1,2} [A-Za-z]{3,})/i, ['Inscrições abrem em $1', 'Sign-ups open $1']],
  [/sign-?ups? (?:are )?open!?/i, ['Inscrições abertas', 'Sign-ups open']],
  [/qualifying needed/i, ['Precisa se classificar', 'Qualification needed']],
  [/ongoing/i, ['Em andamento', 'Ongoing']],
  [/sold out/i, ['Esgotado', 'Sold out']],
  [/^TB[DC]$/i, ['A definir', 'TBD']],
];
function status(txt) {
  for (const [re, [pt, en]] of STATUS) { const m = txt.match(re); if (m) return { pt: pt.replace('$1', m[1] || ''), en: en.replace('$1', m[1] || '') }; }
  return txt ? { pt: txt, en: txt } : null;
}

export function parseCalendar(html) {
  let h = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, '');
  h = h.replace(/<img[^>]*?\balt=["']([A-Z]{3})["'][^>]*>/gi, ' {{$1}} ');
  h = h.replace(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>/gi, ' [[$1]] ').replace(/<\/a>/gi, ' [[/]] ');
  h = h.replace(/<h2\b[^>]*>/gi, '\n§2 ').replace(/<\/h2>/gi, '\n').replace(/<h3\b[^>]*>/gi, '\n§3 ').replace(/<\/h3>/gi, '\n');
  h = h.replace(/<tr\b[^>]*>/gi, '\n¤ ').replace(/<\/tr>/gi, '\n').replace(/<\/t[dh]>/gi, ' ¦ ');
  h = h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ');
  h = decode(h);
  let g2 = '', g3 = ''; const out = [];
  for (const raw of h.split('\n')) {
    const l = raw.replace(/[ \t]+/g, ' ').trim(); if (!l) continue;
    if (l.startsWith('§2')) { g2 = l.slice(2).replace(/\[\[[^\]]*\]\]/g, '').trim(); g3 = ''; continue; }
    if (l.startsWith('§3')) { g3 = l.slice(2).replace(/\[\[[^\]]*\]\]/g, '').trim(); continue; }
    if (!l.startsWith('¤')) continue;
    const c = l.slice(1).split('¦').map(s => s.trim());
    if (c.length < 4 || /^Date$/i.test(c[0])) continue;
    const plain = s => s.replace(/\[\[[^\]]*\]\]|\{\{[A-Z]{3}\}\}/g, ' ').replace(/\s+/g, ' ').trim();
    const dt = parseDate(plain(c[0]));
    const ev = c[1];
    const link = (ev.match(/\[\[(https?:[^\]]+)\]\]/) || [])[1] || null;
    const inLink = (ev.match(/\[\[https?:[^\]]+\]\]\s*([^\[]+?)\s*\[\[\/\]\]/) || [])[1];
    const pais = (ev.match(/\{\{([A-Z]{3})\}\}/) || [])[1] || null;
    const full = plain(ev);
    let nome = inLink ? inLink.trim() : full, cidade = '';
    if (inLink) cidade = full.replace(inLink.trim(), '').trim();
    else if (pais) { const parts = ev.split(`{{${pais}}}`).map(plain); if (parts[0] && parts[1]) { nome = parts[0]; cidade = parts[1]; } else nome = parts.filter(Boolean).join(' '); }
    const w = c[2]; const wp = (w.match(/\{\{([A-Z]{3})\}\}/) || [])[1];
    const wtxt = plain(w).replace(/All info\s*here!?/i, '').replace(/^[!.\s]+$/, '').trim();
    const vencedor = wp && !/sign|tbd|qualif|ongoing|info|open/i.test(wtxt) ? { nome: wtxt, pais: wp } : null;
    const fmt = plain(c[3]);
    out.push({
      ...(dt || {}), dataTxt: plain(c[0]), nome, cidade: cidade || null, pais, link, grupo: g2, subgrupo: g3 || null,
      vencedor, status: vencedor ? null : status(wtxt),
      reg: (fmt.match(/\b([A-Z]-[A-Z])\b/) || [])[1] || null, ots: /OTS/.test(fmt), cts: /CTS/.test(fmt), bo1: /Bo1/i.test(fmt),
    });
  }
  return out;
}

const TIT = [
  [/^Teams?, results and all info from (?:the )?(.+?)!?$/i, ['Times e resultados: $1', 'Teams and results: $1']],
  [/^Sign-ups for (?:the )?(.+?) are open again!?$/i, ['Inscrições reabertas: $1', 'Sign-ups reopened: $1']],
  [/^Sign-ups for (?:the )?(.+?) are open!?$/i, ['Inscrições abertas: $1', 'Sign-ups open: $1']],
  [/^The (.+?) has been announced, and sign-ups are open!?$/i, ['Anunciado, com inscrições abertas: $1', 'Announced, sign-ups open: $1']],
  [/^The (.+?) (?:is|are) now available!?$/i, ['Já disponível: $1', 'Now available: $1']],
  [/^(.+?) (?:is|are) now available!?$/i, ['Já disponível: $1', 'Now available: $1']],
  [/^(.+?) has been announced!?$/i, ['Anunciado: $1', 'Announced: $1']],
];
export function tituloPt(t) { for (const [re, [pt]] of TIT) { const m = t.match(re); if (m) return pt.replace('$1', m[1]); } return null; }
const MESPT = { January: 'janeiro', February: 'fevereiro', March: 'março', April: 'abril', May: 'maio', June: 'junho', July: 'julho', August: 'agosto', September: 'setembro', October: 'outubro', November: 'novembro', December: 'dezembro' };
const datePt = s => s.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, m => 'de ' + MESPT[m]).replace(/(\d) de (\w+) (\d{4})/g, '$1 de $2 de $3');
const REG = { 'North America': 'América do Norte', Europe: 'Europa', 'Latin America': 'América Latina', Oceania: 'Oceania', 'Asia-Pacific': 'Ásia-Pacífico', Africa: 'África', 'South Africa': 'África do Sul' };
function nameBefore(txt, marker) {
  const i = txt.indexOf(marker); if (i < 0) return null;
  const words = txt.slice(0, i).trim().split(/\s+/); const out = [];
  for (let k = words.length - 1; k >= 0 && out.length < 3; k--) {
    const w = words[k];
    if (!/^[A-ZÀ-Ý][\w.'’À-ÿ-]*$/.test(w) || /^(Champion|Finalist|Quarterfinalist|Semifinalist|Player|MBL|PBL|Regional|National|International)$/i.test(w)) break;
    out.unshift(w);
  }
  return out.length ? out.join(' ') : null;
}
export function resumoPt(d) {
  let m;
  const team = (d.match(/using an? (.+?) team/i) || [])[1];
  const win = nameBefore(d, ' has won');
  const vs = nameBefore(d, ' in the final');
  if (win && team) return `${win} foi campeão${vs ? `, vencendo ${vs} na final,` : ''} com um time de ${team}.`;
  if ((m = d.match(/All you need to know about (?:the )?(?:\d{4} (?:season's )?)?(.+?), one of the major VGC events in (.+?), held on (.+?)!?$/i))) return `Tudo sobre o ${m[1]}, um dos principais eventos de VGC da ${REG[m[2]] || m[2]}, nos dias ${datePt(m[3])}.`;
  if ((m = d.match(/All you need to know about (?:the )?(?:\d{4} season['’]s )?(.+?), held in (.+?), on (.+?)!?$/i))) return `Tudo sobre o ${m[1]}, em ${m[2]}, nos dias ${datePt(m[3])}.`;
  if ((m = d.match(/You can now sign up to (?:the )?(.+?), our next .*?tournament, held online on (.+?)(?: as part| !|!|$)/i))) return `As inscrições para o ${m[1]} estão abertas. É online, nos dias ${datePt(m[2])}.`;
  if ((m = d.match(/^This online competition, held on (.+?), grants Championship Points/i))) return `Competição online nos dias ${datePt(m[1])}, que vale Championship Points (pontos para o Mundial).`;
  return null;
}
export function parseFeed(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const g = tag => { const m = it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`)); return m ? decode(m[1].replace(/<!\[CDATA\[|\]\]>/g, '')).trim() : ''; };
    const titulo = g('title'); const resumo = g('description').replace(/<[^>]+>/g, '').trim();
    const link = g('link').replace(/[?&]utm_[^#]*/g, '');
    return { titulo, tituloPt: tituloPt(titulo), resumo, resumoPt: resumoPt(resumo), link, data: new Date(g('pubDate')).toISOString(), cat: [...it.matchAll(/<category><!\[CDATA\[(.+?)\]\]><\/category>/g)].map(m => m[1]) };
  });
}
export function ladder(js) {
  return (js.toplist || []).slice(0, 100).map((p, i) => ({ pos: i + 1, nome: p.username, w: p.w, l: p.l, gxe: p.gxe, elo: Math.round(p.elo), glicko: Math.round(p.rpr || p.r) }));
}
