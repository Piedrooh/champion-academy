/* Champion Academy — curso de VGC (Manual de VGC)
   Lê replays do Pokémon Showdown (protocolo de batalha) e os transforma em um tutorial turno a turno. */
(function(){
'use strict';
/* idioma: localStorage 'ca-lang' = 'pt' | 'en' (o Manual usa a mesma chave) */
const LANG = (()=>{ try{ const s=localStorage.getItem('ca-lang'); if(s==='pt'||s==='en') return s; }catch(e){} return /^pt/i.test(navigator.language||'')?'pt':'en'; })();
const EN = LANG==='en';
const T = (pt,en) => EN? en : pt;
const TR = T;
document.documentElement.lang = EN? 'en':'pt-BR';
function setLang(l){ try{ localStorage.setItem('ca-lang',l); }catch(e){} location.reload(); }
const D = window.DEX, BATTLES = window.BATTLES || [];
if(EN && window.DEX_EN) for(const t of ['moves','items','abilities']) for(const [n,x] of Object.entries(D[t])){ const e=window.DEX_EN[t]&&window.DEX_EN[t][n]; if(e) x.desc=e; }
if(EN && window.BATTLES_EN) for(const b of BATTLES){ const e=window.BATTLES_EN[b.id]; if(e) Object.assign(b,e); }
const AULA = (EN && window.AULA_EN) || window.AULA || {usos:{}, licao:[]};
const APP = 'Champion Academy';
const $ = (s, el=document) => el.querySelector(s);
const h = (tag, attrs={}, ...kids) => { const e=document.createElement(tag); for(const [k,v] of Object.entries(attrs||{})){ if(k==='class') e.className=v; else if(k==='html') e.innerHTML=v; else if(k.startsWith('on')) e.addEventListener(k.slice(2),v); else if(v!==false&&v!=null) e.setAttribute(k,v===true?'':v);} for(const c of kids.flat()){ if(c==null||c===false) continue; e.append(c.nodeType?c:document.createTextNode(c)); } return e; };
const sleep = ms => new Promise(r=>setTimeout(r,ms));

const TYPE_COLORS={Normal:'#9fa19f',Fire:'#e62829',Water:'#2980ef',Electric:'#e0b000',Grass:'#3fa129',Ice:'#3dcef3',Fighting:'#ff8000',Poison:'#9141cb',Ground:'#915121',Flying:'#81b9ef',Psychic:'#ef4179',Bug:'#91a119',Rock:'#afa981',Ghost:'#704170',Dragon:'#5060e1',Dark:'#50413f',Steel:'#60a1b8',Fairy:'#ef70ef',Stellar:'#40b5a5'};
const TYPE_PT=EN? new Proxy({},{get:(o,k)=>k}) : {Normal:'Normal',Fire:'Fogo',Water:'Água',Electric:'Elétrico',Grass:'Planta',Ice:'Gelo',Fighting:'Lutador',Poison:'Veneno',Ground:'Terra',Flying:'Voador',Psychic:'Psíquico',Bug:'Inseto',Rock:'Pedra',Ghost:'Fantasma',Dragon:'Dragão',Dark:'Sombrio',Steel:'Aço',Fairy:'Fada'};
const CAT_PT=EN? {Physical:'Physical',Special:'Special',Status:'Status'} : {Physical:'Físico',Special:'Especial',Status:'Status'};
const STAT_PT=EN? {atk:'Attack',def:'Defense',spa:'Sp. Atk',spd:'Sp. Def',spe:'Speed',accuracy:'accuracy',evasion:'evasiveness'} : {atk:'Ataque',def:'Defesa',spa:'Ataque Especial',spd:'Defesa Especial',spe:'Velocidade',accuracy:'Precisão',evasion:'Evasão'};
const STAT_AB={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe',accuracy:T('Prec','Acc'),evasion:'Eva'};
const STATUS_PT=EN? {brn:'BRN',par:'PAR',slp:'SLP',psn:'PSN',tox:'TOX',frz:'FRZ'} : {brn:'QUE',par:'PAR',slp:'DOR',psn:'ENV',tox:'ENV',frz:'CON'};
const WEATHER=EN? {SunnyDay:['Harsh sunlight','weather-sunnyday.jpg'],RainDance:['Rain','weather-raindance.jpg'],Sandstorm:['Sandstorm','weather-sandstorm.png'],Snowscape:['Snow','weather-hail.png'],Hail:['Hail','weather-hail.png'],DesolateLand:['Extremely harsh sunlight','weather-sunnyday.jpg'],PrimordialSea:['Heavy rain','weather-raindance.jpg']} : {SunnyDay:['Sol forte','weather-sunnyday.jpg'],RainDance:['Chuva','weather-raindance.jpg'],Sandstorm:['Tempestade de areia','weather-sandstorm.png'],Snowscape:['Neve','weather-hail.png'],Hail:['Granizo','weather-hail.png'],DesolateLand:['Sol extremo','weather-sunnyday.jpg'],PrimordialSea:['Chuva forte','weather-raindance.jpg']};
const TERRAIN={'Grassy Terrain':['Grassy Terrain','weather-grassyterrain.png'],'Psychic Terrain':['Psychic Terrain','weather-psychicterrain.png'],'Misty Terrain':['Misty Terrain','weather-mistyterrain.png'],'Electric Terrain':['Electric Terrain','weather-electricterrain.png']};
const POSE={antes:'explica',depois:'ensina',certo:'comemora',erro:'duvida',intro:'saudacao',fim:'comemora'};

/* ---------- progresso salvo ---------- */
const PKEY='vgc-sim-progresso';
const prog = (()=>{ try{ return JSON.parse(localStorage.getItem(PKEY))||{}; }catch(e){ return {}; } })();
const saveProg = ()=>{ try{ localStorage.setItem(PKEY, JSON.stringify(prog)); }catch(e){} };
let SPEED = +(prog.speed||1);

/* ---------- dados ---------- */
const spData = s => D.species[s] || D.species[s.replace(/-\*$/,'')] || null;
const baseOf = s => { const d=spData(s); return d? d.base : s.split('-')[0]; };
const sprite = (s, kind) => { const d=spData(s); if(!d) return ''; const f = d.spr[kind]||d.spr.front; return 'sprites/'+f; };
const toId = s => String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const idName = id => id? (D.ids[toId(id)] || id) : '';

/* ---------- parser do replay ---------- */
function parseLog(log){
  const lines = log.replace(/\r/g,'').split('\n').filter(l=>l.startsWith('|'));
  const res = {players:{}, poke:{p1:[],p2:[]}, sets:{p1:{},p2:{}}, pre:[], turns:[], winner:null, rating:{}};
  let cur = res.pre;
  for(const line of lines){
    const p=line.split('|');
    if(p[1]==='player' && p[3]) { res.players[p[2]]=p[3]; if(p[5]) res.rating[p[2]]=p[5]; }
    if(p[1]==='poke') res.poke[p[2]].push(p[3].split(',')[0]);
    if(p[1]==='showteam') parseShowteam(res, p[2], p.slice(3).join('|'));
    if(p[1]==='win') res.winner=p[2];
    if(p[1]==='turn'){ const t={n:+p[2], main:[], post:[]}; res.turns.push(t); cur=t.main; continue; }
    if(p[1]==='upkeep' && res.turns.length){ cur=res.turns[res.turns.length-1].post; continue; }
    cur.push(line);
  }
  return res;
}
function parseShowteam(res, side, packed){
  for(const m of packed.split(']')){
    const f=m.split('|'); if(f.length<5) continue;
    const species = idName(f[1]||'') || f[0];
    const sp = D.species[species] ? species : (D.species[f[0]]? f[0] : species);
    res.sets[side][baseOf(sp)] = {species:sp, item:idName(f[2]), ability:idName(f[3]), moves:(f[4]||'').split(',').filter(Boolean).map(idName), nature:f[5]||'', sp:(f[6]||'').split(',').length===6? f[6].split(',').map(x=>+x||0) : null};
  }
}
const sideOf = ident => ident.slice(0,2);
const posOf = ident => ident.slice(0,3); // p1a
const nickOf = ident => ident.slice(ident.indexOf(':')+1).trim();

/* escolhas do jogador em cada turno, deduzidas do log */
function expectedChoices(turn, mySide, activeAtStart){
  const exp = {}; let anyMove=false;
  for(const pos of ['a','b']){ const k=mySide+pos; if(activeAtStart[k]) exp[k]={kind:'any'}; }
  for(const line of turn.main){
    const p=line.split('|');
    if(p[1]==='switch' && posOf(p[2]).startsWith(mySide) && !anyMove){
      const k=posOf(p[2]); exp[k]={kind:'switch', species:p[3].split(',')[0]};
    }
    if(p[1]==='-mega' && posOf(p[2]).startsWith(mySide)){ const k=posOf(p[2]); if(exp[k]) exp[k].mega=true; }
    if(p[1]==='move'){
      anyMove=true;
      const k=posOf(p[2]); if(!k.startsWith(mySide) || !exp[k] || exp[k].kind==='move' || exp[k].kind==='switch' && exp[k].done) continue;
      const fromTag = p.slice(5).find(x=>x.startsWith('[from]'));
      if(fromTag && /lockedmove/.test(fromTag)){ exp[k]={kind:'locked', move:p[3]}; continue; }
      if(fromTag) continue;
      if(exp[k].kind==='switch') continue;
      const tgt = p[4] && p[4].startsWith('p') ? posOf(p[4]) : null;
      exp[k]={kind:'move', move:p[3], target:tgt, spread:p.slice(5).some(x=>x.startsWith('[spread]')), mega:exp[k].mega};
    }
    if(p[1]==='cant'){ const k=posOf(p[2]); if(k.startsWith(mySide) && exp[k] && exp[k].kind==='any'){ exp[k]={kind:'any', cant:p[3], mega:exp[k].mega}; if(p[3]==='recharge') exp[k].kind='locked'; } }
  }
  return exp;
}

/* ---------- estado da batalha ---------- */
function newState(parsed){
  const st={sides:{}, field:{weather:null, terrain:null, trickroom:false}, sideCond:{p1:{},p2:{}}, turn:0};
  for(const s of ['p1','p2']){
    st.sides[s]={name:parsed.players[s]||s, active:{a:null,b:null}, team:parsed.poke[s].map(sp=>({species:sp, base:baseOf(sp), nick:null, hp:100, status:'', boosts:{}, vol:{}, fainted:false, seen:false, mega:false, item:null}))};
  }
  return st;
}
function findMon(st, ident, details){
  const s=sideOf(ident), nick=nickOf(ident), team=st.sides[s].team;
  let m = team.find(x=>x.nick===nick);
  if(!m && details){ const sp=details.split(',')[0]; const b=baseOf(sp); m = team.find(x=>!x.nick && (x.species===sp || x.base===b)) || team.find(x=>!x.nick && x.species.startsWith(b)); }
  if(!m){ m=team.find(x=>!x.nick && x.base===baseOf(nick)); }
  if(!m){ m={species:details?details.split(',')[0]:nick, base:baseOf(nick), nick, hp:100, status:'', boosts:{}, vol:{}, fainted:false, seen:true}; team.push(m); }
  if(!m.nick) m.nick=nick;
  return m;
}
const monAt = (st, ident) => st.sides[sideOf(ident)].active[ident[2]];
const parseHP = s => { if(!s) return null; const [a,b]=s.split(' ')[0].replace(/[a-z]+$/,'').split('/'); if(a==='0'||s.includes('fnt')) return 0; return b? Math.max(1, Math.round(100*(+a)/(+b))) : +a; };
const statusOf = s => { const x=(s||'').split(' ')[1]||''; return x==='fnt'?'':x; };

/* ---------- textos do registro ---------- */
function nm(st, ident, mySide){ const m=monAt(st,ident)||findMon(st,ident); const n=m? (m.mega? (spData(m.species)||{}).name||m.species : m.species) : nickOf(ident); const disp = displayName(m)||n; return sideOf(ident)===mySide? disp : T(disp+' adversário','the opposing '+disp); }
function prettySp(sp){ sp=sp.replace(/-Eternal$/,''); let r=sp.match(/^(.+)-Mega-([XY])$/); if(r) return `Mega ${r[1]} ${r[2]}`; r=sp.match(/^(.+)-Mega$/); if(r) return `Mega ${r[1]}`; return sp; }
function displayName(m){ if(!m) return ''; return prettySp(m.species); }
const fromOf = p => { const f=p.find(x=>x&&x.startsWith('[from]')); return f? f.slice(6).trim().replace(/^(item|ability|move): /,''): ''; };

/* ---------- UI global ---------- */
const app = $('#app');
let B = null; // batalha em andamento

const mus = k=>{ try{ if(window.Musica) window.Musica.tocar(k); }catch(e){} };
function home(){
  B=null; mus('titulo'); document.title=APP+T(' · VGC do zero',' · VGC from scratch');
  app.innerHTML='';
  const top = h('div',{class:'topbar'}, h('div',{class:'logo'}, h('img',{class:'logoimg',src:'logo.webp',alt:'Champion Academy',width:926,height:438}), h('div',{class:'sub'},T('VGC do zero no Pokémon Champions','VGC from scratch in Pokémon Champions'))), h('div',{class:'sp'}), h('a',{class:'btn ghost small',href:'./'},T('← Hub','← Hub')), langBtn(), h('a',{class:'btn manual',href:'manual/'},MANUAL()));
  const hero = h('div',{class:'hero'}, h('img',{src:'piedro/saudacao.webp',alt:'Piedro'}), h('div',{class:'txt'},
    h('h1',{html:T('Aprenda VGC <em>jogando batalhas reais</em>','Learn VGC <em>by playing real battles</em>')}),
    h('p',{},T('Comece pela Aula 0 se você nunca jogou a sério. Depois são cinco partidas de verdade, da mais simples até uma final de Mundial. Em cada turno você escolhe a jogada e o Piedro explica o porquê.','Start with Lesson 0 if you have never played seriously. Then come five real matches, from the simplest one up to a World Championship final. Every turn you choose the play and Piedro explains why.')),
    h('div',{class:'crow',style:'justify-content:flex-start'}, h('button',{class:'btn lime big',onclick:()=>lesson()}, prog.aula?T('Rever a Aula 0','Review Lesson 0'):T('Começar pela Aula 0','Start with Lesson 0')), h('a',{class:'btn dark big',href:'manual/'},MANUAL()))
  ));
  const cards = h('div',{class:'cards'});
  cards.append(h('div',{class:'card aula'},
    h('span',{class:'lvl'}, T('Aula 0, primeiros passos','Lesson 0, first steps')),
    h('h3',{},T('Como funciona uma batalha de VGC','How a VGC battle works')),
    h('p',{},T('Duplas, Team Preview, a ordem do turno, como ler um golpe, tipos e os golpes que todo time usa. Uns 5 minutos.','Doubles, Team Preview, turn order, how to read a move, types and the moves every team uses. About 5 minutes.')),
    h('div',{class:'mons'}, ...['Incineroar','Whimsicott','Charizard','Garchomp'].map(sp=>h('img',{src:sprite(sp,'icon'),alt:sp}))),
    h('div',{class:'foot'}, h('span',{class:'done'}, prog.aula? T('✓ concluída','✓ completed'):''), h('button',{class:'btn lime',onclick:()=>lesson()}, prog.aula?T('Rever','Review'):T('Começar','Start')))
  ));
  BATTLES.forEach((b,i)=>{
    const parsed = parseLog(b.log);
    const me=b.lado||'p1', foe=me==='p1'?'p2':'p1';
    const icons = s => parsed.poke[s].map(sp=>h('img',{src:sprite(sp,'icon'),alt:sp,title:sp}));
    const done = prog['b'+b.id]; const rec = prog['d'+b.id];
    cards.append(h('div',{class:'card'},
      h('span',{class:'lvl'}, i===0? 'Tutorial' : `${T('Batalha','Battle')} ${i}, ${String(b.nivel).toLowerCase()}`),
      h('h3',{},b.titulo),
      h('p',{},b.resumo),
      h('div',{class:'mons'}, icons(me), h('span',{class:'vs'},'vs'), icons(foe)),
      h('div',{class:'foot'}, h('span',{class:'done'}, done? T('✓ concluída','✓ completed'):'', rec? h('span',{class:'rec'}, T(`, recorde ${rec.s} de ${rec.t}`,`, best ${rec.s} of ${rec.t}`)):''),
        h('div',{class:'fbtns'}, (done && i>0)? h('button',{class:'btn dark desafio',title:T('Sem dicas, uma chance por jogada','No hints, one try per play'),onclick:()=>startBattle(i,true)},T('Modo desafio','Challenge mode')):null, h('button',{class:'btn lime',onclick:()=>startBattle(i)}, done?T('Jogar de novo','Play again'):T('Começar','Start'))))
    ));
  });
  const how = h('div',{class:'howto',html:EN? `<h3>How it works</h3>
    <b>1.</b> Before each battle, Piedro introduces your team, move by move.<br>
    <b>2.</b> At Team Preview you choose who leads.<br>
    <b>3.</b> Every turn, read what Piedro says, choose each Pokémon's move and target, and confirm. If it matches the replay, the turn plays out. If not, he explains the difference.<br>
    <b>4.</b> Forgot what a move does? Tap <b>My team</b> at the top of the battle.<br>
    <b>5.</b> Finished a battle? Play it again in <b>Challenge mode</b>: no hints, one try per play, and your best score is saved.` : `<h3>Como funciona</h3>
    <b>1.</b> Antes de cada batalha o Piedro apresenta o seu time, golpe por golpe.<br>
    <b>2.</b> No Team Preview você escolhe quem abre a partida.<br>
    <b>3.</b> A cada turno, leia o que o Piedro fala, escolha o golpe e o alvo de cada Pokémon e confirme. Se bater com o replay, o turno acontece. Se não, ele explica a diferença.<br>
    <b>4.</b> Esqueceu o que um golpe faz? Toque em <b>Meu time</b> no topo da batalha.<br>
    <b>5.</b> Terminou uma batalha? Jogue de novo no <b>Modo desafio</b>: sem dicas, uma chance por jogada, e o seu recorde fica salvo.`});
  const note = h('div',{class:'note',html:EN? 'Pokémon Showdown replays, with HP shown as a percentage, the way spectators see it. Sprites and backgrounds from the Pokémon Showdown client. Piedro\'s explanations are based on the VGC Manual. Fan project, not affiliated with Nintendo, The Pokémon Company or Game Freak.' : 'Replays do Pokémon Showdown, com HP em porcentagem como aparece para quem assiste. Sprites e fundos do cliente do Pokémon Showdown. Explicações do Piedro com base no Manual de VGC (os capítulos aparecem em cada turno). Projeto de fã, sem ligação com a Nintendo, a The Pokémon Company ou a Game Freak.'});
  app.append(h('div',{class:'wrap'}, top, hero, h('h2',{class:'sec'},T('Trilha','The path')), cards, how, note));
}

function langBtn(){ return h('button',{class:'btn ghost small lang',title:T('Mudar o idioma','Change language'),onclick:()=>setLang(EN?'pt':'en')}, h('span',{class:'lcode'}, EN? 'PT' : 'EN'), h('span',{class:'lname'}, EN? 'Português' : 'English')); }
const MANUAL = () => T('Manual Champions Academy VGC','VGC Manual');

/* ---------- Aula 0 ---------- */
function lousa(kind){
  const ty = t => `<span class="ty" style="background:${TYPE_COLORS[t]}">${TYPE_PT[t]}</span>`;
  const mvBtn = (mv, extra='') => { const d=D.moves[mv]||{}; return `<div class="mvdemo" style="background:${TYPE_COLORS[d.type]||'#777'}"><b>${mv}</b><small>${TYPE_PT[d.type]||''} · ${CAT_PT[d.cat]||''}${d.bp?` · ${T('poder','power')} ${d.bp}`:''}${d.pri?` · ${T('prior.','prio.')} ${d.pri>0?'+':''}${d.pri}`:''}</small>${extra}</div>`; };
  const ic = sp => `<img src="${sprite(sp,'icon')}" alt="${sp}">`;
  const fr = (sp,k) => `<img class="big" src="${sprite(sp,k)}" alt="${sp}">`;
  if(kind==='duplas') return `<div class="lz duplas"><div class="lado foe"><span class="lab">${T('Oponente','Opponent')}</span>${fr('Charizard','front')}${fr('Garchomp','front')}</div><div class="lado me"><span class="lab">${T('Você','You')}</span>${fr('Incineroar','back')}${fr('Whimsicott','back')}</div><div class="lz-cap">${T('2 contra 2 em campo · cada um leva 4 dos 6 do time','2 against 2 on the field · each player brings 4 of their 6')}</div></div>`;
  if(kind==='turno') return `<div class="lz steps"><div class="st"><span>1</span><b>${T('Os dois escolhem','Both choose')}</b><small>${T('ao mesmo tempo, sem ver o outro','at the same time, without seeing each other')}</small></div><div class="arrow">›</div><div class="st"><span>2</span><b>${T('Tudo acontece','Everything happens')}</b><small>${T('trocas primeiro, depois os golpes','switches first, then moves')}</small></div><div class="arrow">›</div><div class="st"><span>3</span><b>${T('Próximo turno','Next turn')}</b><small>${T('até alguém ficar sem Pokémon','until someone runs out of Pokémon')}</small></div></div>`;
  if(kind==='ordem') return `<div class="lz ordem"><div class="row"><span class="pill">${T('Trocas','Switches')}</span><small>${T('antes de tudo','before everything')}</small></div><div class="row"><span class="pill">+4</span>${mvBtn('Protect')}</div><div class="row"><span class="pill">+3</span>${mvBtn('Fake Out')}</div><div class="row"><span class="pill">0</span><small>${T('a maioria dos golpes: <b>mais rápido age antes</b>','most moves: <b>the faster one goes first</b>')}</small></div><div class="row"><span class="pill">−7</span>${mvBtn('Trick Room')}</div></div>`;
  if(kind==='golpe') return `<div class="lz golpe">${mvBtn('Heat Wave')}<ul>${T('<li><b>Cor</b>: tipo Fogo</li><li><b>Especial</b>: usa Ataque Especial</li><li><b>Poder 95</b>: forte</li><li><b>Alvo</b>: os dois oponentes</li>','<li><b>Color</b>: Fire type</li><li><b>Special</b>: uses Special Attack</li><li><b>Power 95</b>: strong</li><li><b>Target</b>: both opponents</li>')}</ul><div class="mini">${mvBtn('Close Combat')}${mvBtn('Tailwind')}</div><div class="lz-cap">${T('Close Combat é físico e muito forte · Tailwind é de status e não causa dano','Close Combat is physical and very strong · Tailwind is a status move and deals no damage')}</div></div>`;
  if(kind==='tipos'){ const em=T('em','on'); return `<div class="lz tipos"><div class="row">${ty('Water')} <span class="x">${em}</span> ${ty('Fire')} <b class="sup">2x</b></div><div class="row">${ty('Fire')} <span class="x">${em}</span> ${ty('Grass')} <b class="sup">2x</b></div><div class="row">${ty('Fire')} <span class="x">${em}</span> ${ty('Water')} <b class="low">½</b></div><div class="row">${ty('Ground')} <span class="x">${em}</span> ${ty('Flying')} <b class="imm">0</b></div><div class="row">${ty('Fire')} <span class="x">${T('usado por','used by')}</span> ${ic('Charizard')} <b class="sup">+50%</b></div></div>`; }
  if(kind==='comuns') return `<div class="lz comuns">${['Protect','Fake Out','Tailwind','Trick Room','Heat Wave','Rock Slide'].map(m=>mvBtn(m)).join('')}</div>`;
  if(kind==='extras') return `<div class="lz extras"><div class="cardx">${fr('Incineroar','front')}<b>${T('Habilidade','Ability')}</b><small>${T('Intimidate: ao entrar, baixa o Ataque dos dois oponentes','Intimidate: when it comes in, lowers both opponents\' Attack')}</small></div><div class="cardx">${fr('Whimsicott','front')}<b>Item</b><small>${T('Covert Cloak: ignora os efeitos extras dos golpes do oponente','Covert Cloak: ignores the extra effects of the opponent\'s moves')}</small></div><div class="cardx">${fr('Charizard-Mega-Y','front')}<b>${T('Mega Evolução','Mega Evolution')}</b><small>${T('uma por batalha, antes dos golpes do turno','once per battle, before the turn\'s moves')}</small></div></div>`;
  if(kind==='champions') return `<div class="lz champs"><div class="big"><span>50</span><small>${T('nível de todos','everyone\'s level')}</small></div><div class="big"><span>4/6</span><small>${T('leva 6, joga com 4','bring 6, play 4')}</small></div><div class="big"><span>66</span><small>${T('Stat Points (máx. 32 por atributo)','Stat Points (max. 32 per stat)')}</small></div><div class="big"><span>OTS</span><small>${T('times abertos: golpes e itens à vista','open teams: moves and items visible')}</small></div></div>`;
  return `<div class="lz vazio"><img src="piedro/lanca.webp" alt=""></div>`;
}
async function lesson(){
  B=null; mus('treino'); document.title=T('Aula 0 · ','Lesson 0 · ')+APP; app.innerHTML='';
  const head = h('div',{class:'bt-head'}, h('button',{class:'btn ghost small',onclick:()=>home()},T('← Início','← Home')), h('span',{class:'t'},T('Aula 0 · Primeiros passos','Lesson 0 · First steps')), h('span',{class:'turn',id:'turnlbl'},'1/'+AULA.licao.length), h('span',{class:'sp'}), langBtn());
  const board = h('div',{class:'lousa',id:'lousa'});
  app.append(h('div',{class:'wrap'}, head, h('div',{class:'stage'}, h('div',{}, board), h('div',{class:'side'}, piedroPanel()))));
  await say(AULA.licao.map(p=>({...p})),{endLabel:T('Ir para as batalhas','Go to the battles'),onPage:(pg,i)=>{ $('#turnlbl').textContent=`${i+1}/${AULA.licao.length} · ${pg.titulo||''}`; board.innerHTML=`<div class="lz-t">${pg.titulo||''}</div>`+lousa(pg.vis); }});
  prog.aula=1; saveProg(); home();
}

/* ---------- conheça seu time ---------- */
const usoOf = mv => AULA.usos[mv] || '';
function alvoTxt(t){ if(EN) return ({normal:'one target',any:'one target (anyone on the field)',adjacentFoe:'one opponent',allAdjacentFoes:'both opponents',allAdjacent:'everyone on the field, including your partner',self:'only the user',allySide:'your side of the field',all:'the whole field',adjacentAlly:'your partner',adjacentAllyOrSelf:'your partner or the user',foeSide:"the opponent's side"})[t]||'one target'; return ({normal:'um alvo',any:'um alvo (qualquer um em campo)',adjacentFoe:'um oponente',allAdjacentFoes:'os dois oponentes',allAdjacent:'todo mundo em campo, inclusive o parceiro',self:'só quem usa',allySide:'o seu lado do campo',all:'o campo inteiro',adjacentAlly:'o parceiro',adjacentAllyOrSelf:'o parceiro ou quem usa',foeSide:'o lado do oponente'})[t]||'um alvo'; }
function moveCard(mv){
  const d=D.moves[mv];
  if(!d) return h('div',{class:'mvc'}, h('div',{class:'mvh',style:'background:#888'}, h('b',{},mv||'?')), h('p',{},T('Golpe não revelado no replay.','Move not revealed in the replay.')));
  const forca = d.cat==='Status'? T('não causa dano','deals no damage') : d.bp>=120? T('muito forte','very strong') : d.bp>=90? T('forte','strong') : d.bp>=70? T('médio','medium') : d.bp>0? T('fraco','weak') : T('poder variável','variable power');
  const tags = [CAT_PT[d.cat] + (d.cat==='Physical'?T(' (usa Ataque)',' (uses Attack)'):d.cat==='Special'?T(' (usa Atq. Especial)',' (uses Sp. Atk)'):''), d.cat!=='Status'&&d.bp? `${T('poder','power')} ${d.bp} · ${forca}`: forca, `${T('alvo','target')}: ${alvoTxt(d.target)}`];
  if(d.pri) tags.push(`${T('prioridade','priority')} ${d.pri>0?'+':''}${d.pri}`);
  if(d.acc!==true && d.acc<100) tags.push(T(`acerta ${d.acc}%`,`${d.acc}% accuracy`));
  return h('div',{class:'mvc'},
    h('div',{class:'mvh',style:`background:${TYPE_COLORS[d.type]||'#777'}`}, h('b',{},mv), h('span',{},TYPE_PT[d.type]||d.type)),
    h('p',{class:'uso'}, usoOf(mv) || d.desc),
    h('div',{class:'tags'}, tags.map(t=>h('span',{},t))),
    usoOf(mv) && d.desc? h('p',{class:'tec'}, T('Detalhe: ','Detail: ')+d.desc) : null);
}
function teamTour(side, gate){
  return new Promise(res=>{
    const all = B.st.sides[side].team; let i=0;
    const ov = h('div',{class:'tour'}); const inn=h('div',{class:'in'}); ov.append(inn);
    const close=()=>{ ov.remove(); document.body.classList.remove('touring'); res(); };
    const draw=()=>{
      const m=all[i], d=spData(m.species)||{types:[],bs:{}}, set=B.parsed.sets[side][m.base];
      const mvs=movesOf(side,m); const ab = set&&set.ability, it = set&&set.item;
      inn.innerHTML='';
      inn.append(
        h('div',{class:'th'}, h('span',{class:'k'}, side===B.me? T('Seu time','Your team') : T('Time do oponente',"Opponent's team")), h('span',{class:'sp'}), h('button',{class:'x',onclick:close,title:T('Fechar','Close')},'×')),
        h('div',{class:'tabs'}, all.map((x,j)=>h('button',{class:j===i?'on':'',onclick:()=>{i=j;draw();}}, h('img',{src:sprite(x.species,'icon'),alt:''})))),
        h('div',{class:'mon'},
          h('img',{class:'art',src:sprite(m.species,'front'),alt:m.species}),
          h('div',{class:'id'}, h('h3',{},prettySp(m.species)), h('div',{class:'types',html:d.types.map(t=>`<span class="ty" style="background:${TYPE_COLORS[t]}">${TYPE_PT[t]||t}</span>`).join('')}),
            it? h('div',{class:'kv'}, h('b',{},'Item: '), it, h('small',{}, (D.items[it]||{}).desc||'')) : null,
            ab? h('div',{class:'kv'}, h('b',{},T('Habilidade: ','Ability: ')), ab, h('small',{}, (D.abilities[ab]||{}).desc||'')) : null)),
        h('div',{class:'mvgrid'}, (mvs.length? mvs : []).map(moveCard)),
        !mvs.length? h('p',{class:'tec'},T('Nenhum golpe revelado no replay.','No moves revealed in the replay.')) : '',
        h('div',{class:'crow'},
          h('button',{class:'btn ghost small dark',disabled:i===0,onclick:()=>{i--;draw();}},T('Anterior','Previous')),
          i<all.length-1? h('button',{class:'btn small',onclick:()=>{plim();i++;draw();}},`${T('Próximo','Next')}: ${prettySp(all[i+1].species)}`) : null,
          (!gate || i===all.length-1)? h('button',{class:'btn lime small',onclick:close}, gate? T('Ir para o Team Preview','Go to Team Preview') : T('Fechar','Close')) : null));
    };
    draw(); document.body.append(ov); document.body.classList.add('touring');
  });
}

/* ---------- batalha ---------- */
function startBattle(idx, desafio){
  const bt = BATTLES[idx]; const parsed = parseLog(bt.log);
  const me = bt.lado||'p1', foe = me==='p1'?'p2':'p1';
  B = {idx, bt, parsed, me, foe, st:newState(parsed), notes:bt.notas||{}, turnIdx:-1, logEl:null, busy:false, desafio:!!desafio, score:0, total:0};
  B.broughtMe = broughtOf(parsed, me);
  document.title = (B.desafio? T('Desafio · ','Challenge · '):'')+bt.titulo+' · '+APP;
  mus(['tutorial','arena','champions','champions2','champions','wcs'][idx]||'arena');
  buildBattleUI();
  runIntro();
}

function buildBattleUI(){
  app.innerHTML='';
  const bt=B.bt;
  const head = h('div',{class:'bt-head'},
    h('button',{class:'btn ghost small',onclick:()=>home()},T('← Batalhas','← Battles')),
    h('span',{class:'t'}, bt.titulo), h('span',{class:'turn',id:'turnlbl'},'Team Preview'), B.desafio? h('span',{class:'score',id:'scorelbl'}, scoreTxt()) : null, h('span',{class:'sp'}),
    h('div',{class:'settings'}, h('button',{class:'btn ghost small',onclick:()=>teamTour(B.me,false)},T('Meu time','My team')), h('button',{class:'btn ghost small',onclick:()=>teamTour(B.foe,false)},T('Time do oponente',"Opponent's team")), h('button',{class:'btn ghost small',id:'spdbtn',onclick:toggleSpeed}, spdLabel()))
  );
  const field = h('div',{class:'field',id:'field'},
    h('div',{class:'bg',style:`background-image:url(fx/${bt.fundo||'bg-wcop.png'})`}),
    h('div',{class:'wx',id:'wx'}), h('div',{class:'tr',id:'trfx',style:'background-image:url(fx/weather-trickroom.png)'}),
    h('div',{class:'chips',id:'chips-foe'}), h('div',{class:'chips me',id:'chips-me'}),
    h('div',{class:'teambar foe',id:'tb-foe'}), h('div',{class:'teambar me',id:'tb-me'}),
    ...['foe-b','foe-a','me-a','me-b'].map(k=>h('div',{class:'slot empty '+k+(k.startsWith('foe')?' foe':''),id:'s-'+k}, h('img',{class:'spr',alt:''}))),
    ...['foe-b','foe-a','me-a','me-b'].map(k=>h('div',{class:'hp hidden '+k,id:'h-'+k})),
    h('div',{class:'banner',id:'banner'})
  );
  const piedro = piedroPanel();
  const ctrl = h('div',{class:'ctrl hidden',id:'ctrl'});
  const log = h('div',{class:'log',id:'log'});
  B.logEl=log;
  app.append(h('div',{class:'wrap'}, head, h('div',{class:'stage'}, h('div',{}, field, log), h('div',{class:'side'}, piedro, ctrl))));
  for(const k of ['foe-b','foe-a','me-a','me-b']) $('#s-'+k).addEventListener('click',()=>slotClick(k));
  renderAll();
}
/* ---------- modo desafio ---------- */
function scoreTxt(){ return T(`Desafio · ${B.score}/${B.total}`,`Challenge · ${B.score}/${B.total}`); }
function marca(ok){ B.total++; if(ok) B.score++; const l=$('#scorelbl'); if(l){ l.textContent=scoreTxt(); l.classList.remove('pop'); void l.offsetWidth; l.classList.add('pop'); } }
const WHY = /Por que cada jogada|Why each play/;
function porque(tn){ const all=[...normPages(tn.antes,'ensina'),...normPages(tn.certo,'ensina')]; let w=all.filter(p=>WHY.test(p.t)); if(!w.length) w=normPages(tn.certo,'ensina'); return w.map(p=>({...p,pose:'ensina'})); }
function spdLabel(){ return SPEED>=2? T('Animação: rápida','Animation: fast') : SPEED<=0.6? T('Animação: lenta','Animation: slow'):T('Animação: normal','Animation: normal'); }
function toggleSpeed(){ SPEED = SPEED===1?2:SPEED===2?0.5:1; prog.speed=SPEED; saveProg(); $('#spdbtn').textContent=spdLabel(); }
const wait = ms => sleep(ms/SPEED);

const keyOf = pos => (pos.slice(0,2)===B.me?'me-':'foe-')+pos[2];
function renderAll(){ for(const s of ['p1','p2']) for(const x of ['a','b']) renderSlot(s+x); renderField(); renderTeams(); }
function renderSlot(pos){
  const k=keyOf(pos), m=B.st.sides[pos.slice(0,2)].active[pos[2]];
  const slot=$('#s-'+k), img=slot.querySelector('.spr'), hp=$('#h-'+k);
  if(!m || m.fainted){ slot.classList.add('empty'); hp.classList.add('hidden'); return; }
  slot.classList.remove('empty','faint');
  const isMe = k.startsWith('me'); const d=spData(m.species)||{spr:{}};
  const src = isMe? sprite(m.species,'back') : sprite(m.species,'front');
  if(img.getAttribute('src')!==src) img.src=src;
  img.classList.toggle('flip', isMe && !!d.spr.backFlip);
  img.alt=m.species;
  hp.classList.remove('hidden');
  const col = m.hp>50?'':m.hp>20?'y':'r';
  const boosts = Object.entries(m.boosts).filter(([,v])=>v).map(([s,v])=>`<span class="tag ${v>0?'up':'dn'}">${v>0?'+':''}${v} ${STAT_AB[s]||s}</span>`).join('');
  const vols = Object.keys(m.vol).map(v=>`<span class="tag v">${v}</span>`).join('');
  const prevI=hp.querySelector('.bar i'), prevHp=prevI?+prevI.dataset.v:m.hp;
  hp.innerHTML = `<div class="nm">${displayName(m)}${m.mega?'<span class="mg">MEGA</span>':''}</div><div class="bar"><i class="${col}" data-v="${m.hp}" style="transform:scaleX(${prevHp/100})"></i></div><div class="row"><span>${m.hp}%</span><span class="tags">${m.status?`<span class="tag ${m.status}">${STATUS_PT[m.status]||m.status}</span>`:''}${boosts}${vols}</span></div>`;
  { const ni=hp.querySelector('.bar i'); if(ni) requestAnimationFrame(()=>requestAnimationFrame(()=>{ ni.style.transform=`scaleX(${m.hp/100})`; })); }
}
function renderField(){
  const f=B.st.field; const wx=$('#wx');
  if(f.weather && WEATHER[f.weather]){ wx.style.backgroundImage=`url(fx/${WEATHER[f.weather][1]})`; wx.classList.add('on'); }
  else if(f.terrain && TERRAIN[f.terrain]){ wx.style.backgroundImage=`url(fx/${TERRAIN[f.terrain][1]})`; wx.classList.add('on'); }
  else wx.classList.remove('on');
  $('#trfx').classList.toggle('on', !!f.trickroom);
  const chips = (side)=>{ const out=[]; for(const [c,v] of Object.entries(B.st.sideCond[side])) out.push(`<span class="chip">${c}${v.turns?` · ${v.turns}`:''}</span>`); return out; };
  const gen=[]; if(f.weather) gen.push(`<span class="chip w">${(WEATHER[f.weather]||[f.weather])[0]}${f.wturns?` · ${f.wturns}`:''}</span>`);
  if(f.terrain) gen.push(`<span class="chip w">${f.terrain}</span>`);
  if(f.trickroom) gen.push(`<span class="chip w">Trick Room</span>`);
  $('#chips-foe').innerHTML = gen.concat(chips(B.foe)).join('');
  $('#chips-me').innerHTML = chips(B.me).join('');
}
function renderTeams(){
  for(const [s,id] of [[B.me,'#tb-me'],[B.foe,'#tb-foe']]){
    const el=$(id); el.innerHTML='';
    for(const m of B.st.sides[s].team){ const i=h('img',{src:sprite(m.mega?m.species:m.species,'icon'),title:m.species,class:m.fainted?'out':(!m.seen?'unk':'')}); i.addEventListener('click',()=>showSet(s,m)); el.append(i); }
  }
}

/* ---------- Piedro ---------- */
function md(t){
  const esc = s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  return t.split(/\n\n+/).map(par=>{
    const lines=par.split('\n');
    const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`(.+?)`/g,'<span class="k">$1</span>').replace(/_(.+?)_/g,'<i>$1</i>');
    if(lines.every(l=>l.startsWith('- '))) return '<ul>'+lines.map(l=>'<li>'+fmt(l.slice(2))+'</li>').join('')+'</ul>';
    return '<p>'+lines.map(fmt).join('<br>')+'</p>';
  }).join('');
}
const normPages = (pages, pose) => (pages||[]).map(p=> typeof p==='string'? {t:p, pose} : {pose, ...p});
/* "plim" ao passar cada fala: som curto gerado na hora (sem arquivo) */
let _ac=null;
function plim(){
  try{
    _ac=_ac||new (window.AudioContext||window.webkitAudioContext)();
    if(_ac.state==='suspended') _ac.resume();
    const t=_ac.currentTime, g=_ac.createGain();
    g.connect(_ac.destination);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(0.18,t+0.008);
    g.gain.exponentialRampToValueAtTime(0.0001,t+0.16);
    [[1318.5,0],[1760,0.055]].forEach(([f,d])=>{
      const o=_ac.createOscillator(); o.type='square'; o.frequency.setValueAtTime(f,t+d);
      const og=_ac.createGain(); og.gain.setValueAtTime(0,t); og.gain.setValueAtTime(d?1:1,t+d); if(!d) og.gain.setValueAtTime(0,t+0.055);
      o.connect(og); og.connect(g); o.start(t+d); o.stop(t+0.17);
    });
  }catch(e){}
}

/* corpo inteiro nos momentos especiais; nas falas do turno, só o rosto no balão */
const POSE_CORPO = new Set(['saudacao','comemora','derrota','mega','lanca']);
const POSE_MOOD = EN? {explica:'explanation',ensina:'tip',duvida:'question',foco:'reading the turn',comando:'your turn',confiante:'analysis',furia:'danger',saudacao:'welcome',comemora:'result',derrota:'result',mega:'mega evolution',lanca:'attack'} : {explica:'explicação',ensina:'dica',duvida:'pergunta',foco:'leitura do turno',comando:'sua vez',confiante:'análise',furia:'perigo',saudacao:'boas-vindas',comemora:'resultado',derrota:'resultado',mega:'mega evolução',lanca:'ataque'};
const TONE_MOOD = EN? {good:'correct',bad:'correction'} : {good:'acertou',bad:'correção'};
function piedroPanel(){
  return h('div',{class:'piedro corpo',id:'piedro'},
    h('div',{class:'pfig'}, h('img',{id:'pimg',src:'piedro/saudacao.webp',alt:'Piedro'})),
    h('div',{class:'bubble'},
      h('div',{class:'phead'}, h('div',{class:'avatar',id:'pava'}, h('img',{id:'pface',src:'rosto/explica.webp',alt:''})),
        h('div',{}, h('span',{class:'who'},'Piedro'), h('span',{class:'mood',id:'pmood'},POSE_MOOD.saudacao))),
      h('div',{class:'say',id:'say'}), h('div',{class:'nav',id:'pnav'})));
}
/* boca mexendo enquanto o Piedro fala: poses listadas em BOCA têm o quadro piedro/<pose>-b.webp (e rosto/<pose>-b.webp) */
const BOCA = new Set(['ensina','confiante','foco','explica','comando','comemora','derrota','duvida','furia','lanca','mega','saudacao']);
setTimeout(()=>BOCA.forEach(p=>{ for(const d of POSE_CORPO.has(p)?['rosto','piedro']:['rosto']){ const i=new Image(); i.src=`${d}/${p}-b.webp`; } }),1500);
let _fala=null;
function calar(){ if(_fala){ clearInterval(_fala.t); const f=_fala; _fala=null; if(f.img.isConnected) f.img.src=f.base; } }
function falar(text){
  calar(); const box=$('#piedro'); if(!box) return;
  const full=box.classList.contains('corpo'); const img=full? $('#pimg') : $('#pface'); if(!img) return;
  const base=img.getAttribute('src')||''; const m=base.match(/^(piedro|rosto)\/([a-z]+)\.webp$/); if(!m || !BOCA.has(m[2])) return;
  const alt=`${m[1]}/${m[2]}-b.webp`; let on=false, n=0; const max=Math.round(Math.min(3200, 500+String(text||'').length*28)/120);
  _fala={img, base, t:setInterval(()=>{ on=!on; img.src= on? alt : base; if(++n>=max) calar(); },120)};
}
function setPose(pose, corpo){
  calar();
  const box=$('#piedro'); if(!box) return;
  const full = corpo===undefined? POSE_CORPO.has(pose) : !!corpo;
  box.classList.toggle('corpo', full);
  const fig=$('#pimg'), face=$('#pface'), ava=$('#pava');
  if(full){ const s='piedro/'+pose+'.webp'; if(fig.getAttribute('src')!==s) fig.src=s; }
  else { const s='rosto/'+pose+'.webp'; if(face.getAttribute('src')!==s){ face.src=s; ava.classList.remove('pop'); void ava.offsetWidth; ava.classList.add('pop'); } }
  const box2=$('#piedro'); const tone = box2.classList.contains('good')?'good':box2.classList.contains('bad')?'bad':'';
  $('#pmood').textContent = TONE_MOOD[tone]||POSE_MOOD[pose]||'dica';
}
function say(pages, opts={}){
  // mostra páginas; resolve quando a última for fechada (ou imediatamente se opts.noWait)
  return new Promise(res=>{
    pages = pages.filter(p=>p&&p.t);
    if(!pages.length){ res(); return; }
    let i=0; const box=$('#piedro');
    box.classList.remove('good','bad'); if(opts.tone) box.classList.add(opts.tone);
    const show=()=>{
      const pg=pages[i];
      setPose(pg.pose||'explica', pg.corpo);
      const sy=$('#say'); sy.innerHTML=md(pg.t); sy.scrollTop=0; sy.classList.remove('in'); void sy.offsetWidth; sy.classList.add('in'); falar(sy.textContent);
      if(opts.onPage) opts.onPage(pg, i);
      if(estreito() && i>0){ const bx=$('#piedro'); if(bx && bx.getBoundingClientRect().top<0 && bx.scrollIntoView) bx.scrollIntoView({behavior:'smooth',block:'start'}); }
      const nav=$('#pnav'); nav.innerHTML='';
      const dots=h('span',{class:'pg',title:pages.length>1?`${i+1}/${pages.length}`:''});
      if(pages.length>1) for(let d=0; d<pages.length; d++) dots.append(h('i',{class:d===i?'on':''}));
      nav.append(dots);
      if(i>0) nav.append(h('button',{class:'btn ghost small',style:'background:#fff;color:var(--indigo)',onclick:()=>{plim();i--;show();}},T('Voltar','Back')));
      const last = i===pages.length-1;
      if(!(last && opts.noButtonAtEnd)) nav.append(h('button',{class:'btn small',onclick:()=>{ plim(); if(last){ nav.innerHTML=''; res(); } else { i++; show(); } }}, last? (opts.endLabel||T('Continuar','Continue')) : T('Próximo','Next')));
      if(last && opts.noButtonAtEnd) res();
      if(opts.extra && last) opts.extra(nav);
    };
    show();
  });
}

/* ---------- registro ---------- */
function logLine(text, cls=''){ if(!text) return; if(EN) text=text.replace(/^((?:<[^>]+>)*)([a-z])/,(x,a,c)=>a+c.toUpperCase()); const d=h('div',{class:cls,html:text}); B.logEl.append(d); B.logEl.scrollTop=B.logEl.scrollHeight; }
async function banner(text, ms=900){ const b=$('#banner'); b.innerHTML=text; b.classList.add('on'); await wait(ms); b.classList.remove('on'); }
function floatTxt(pos, txt, heal){ const k=keyOf(pos); const s=$('#s-'+k); const f=h('div',{class:'float'+(heal?' heal':'')},txt); const r=s.getBoundingClientRect(), fr=$('#field').getBoundingClientRect(); f.style.left=(r.left-fr.left+r.width/2-20)+'px'; f.style.top=(r.top-fr.top+r.height*0.35)+'px'; $('#field').append(f); setTimeout(()=>f.remove(),1200); }
function flash(pos, cls){ const s=$('#s-'+keyOf(pos)); s.classList.remove(cls); void s.offsetWidth; s.classList.add(cls); setTimeout(()=>s.classList.remove(cls),500); }

/* aplica uma linha do protocolo ao estado, com animação e texto */
async function apply(line){
  const st=B.st, p=line.split('|'), cmd=p[1], me=B.me;
  const N = id => nm(st,id,me), cl = id => sideOf(id)===me?'me':'foe';
  const from = fromOf(p.slice(3));
  switch(cmd){
    case 'switch': case 'drag': case 'replace': {
      const s=sideOf(p[2]), pos=p[2][2]; const m=findMon(st,p[2],p[3]);
      const sp=p[3].split(',')[0]; if(sp!==m.species){ m.species=sp; }
      m.seen=true; m.hp=parseHP(p[4])??m.hp; m.status=statusOf(p[4]); m.boosts={}; m.vol={};
      const old=st.sides[s].active[pos];
      st.sides[s].active[pos]=m;
      if(old && old!==m && !old.fainted) logLine(s===me? T(`${displayName(old)}, volte!`,`${displayName(old)}, come back!`) : T(`${st.sides[s].name} recolheu ${displayName(old)}.`,`${st.sides[s].name} withdrew ${displayName(old)}.`), s===me?'me':'foe');
      logLine(s===me? T(`Vai, <b>${displayName(m)}</b>!`,`Go! <b>${displayName(m)}</b>!`) : T(`${st.sides[s].name} enviou <b>${displayName(m)}</b>!`,`${st.sides[s].name} sent out <b>${displayName(m)}</b>!`), s===me?'me':'foe');
      renderSlot(s+pos); renderTeams(); await wait(650); break; }
    case 'detailschange': case '-formechange': { const m=monAt(st,p[2]); if(m){ m.species=p[3].split(',')[0]; renderSlot(posOf(p[2])); renderTeams(); } break; }
    case '-mega': { const m=monAt(st,p[2]); if(m){ m.mega=true; m.item=p[4]; } logLine(`<b>${N(p[2])}</b> ${T('Mega Evoluiu!','Mega Evolved!')}`, cl(p[2])); await banner(T('Mega Evolução!','Mega Evolution!'),800); renderSlot(posOf(p[2])); break; }
    case 'move': {
      const tgt = p[4]&&p[4].startsWith('p')? p[4]:null; const tags=p.slice(5); B.spread = tags.some(x=>x.startsWith('[spread]'));
      flash(posOf(p[2]),'act');
      let t=`<b>${N(p[2])}</b> ${T('usou','used')} <b>${p[3]}</b>`;
      if(tgt && posOf(tgt)!==posOf(p[2]) && !tags.some(x=>x.startsWith('[spread]'))) t+=` ${T('em','on')} ${N(tgt)}`;
      if(tags.some(x=>x.startsWith('[spread]'))) t+=T(' (golpe em área)',' (spread move)');
      logLine(t+'!', cl(p[2]));
      if(tags.some(x=>x==='[miss]')) logLine(T('Mas errou!','But it missed!'),'sys');
      await wait(700); break; }
    case '-damage': {
      const m=monAt(st,p[2])||findMon(st,p[2]); const old=m.hp; const nhp=parseHP(p[3]); m.hp=nhp; const s=statusOf(p[3]); if(s) m.status=s;
      const diff=old-nhp; flash(posOf(p[2]),'hit'); renderSlot(posOf(p[2]));
      if(diff>0) floatTxt(posOf(p[2]),`-${diff}%`);
      let why='';
      if(from){ const f=EN? from.replace('Recoil','recoil') : from.replace('Recoil','recuo'); why = /^(psn|tox)$/.test(f)?T(' (veneno)',' (poison)'): f==='brn'?T(' (queimadura)',' (burn)'): f==='Sandstorm'?T(' (tempestade de areia)',' (sandstorm)') : ` (${f})`; }
      logLine(`${N(p[2])} ${T('perdeu','lost')} ${diff}% ${T('do HP','of its HP')}${why}. <span class="sys">[${nhp}%]</span>`, 'sys');
      await wait(650); break; }
    case '-heal': { const m=monAt(st,p[2])||findMon(st,p[2]); const old=m.hp; m.hp=parseHP(p[3]); renderSlot(posOf(p[2])); if(m.hp>old) floatTxt(posOf(p[2]),`+${m.hp-old}%`,true); logLine(`${N(p[2])} ${T('recuperou HP','restored HP')}${from?` (${from})`:''}. <span class="sys">[${m.hp}%]</span>`,'sys'); await wait(500); break; }
    case '-sethp': { const m=monAt(st,p[2]); if(m){ m.hp=parseHP(p[3]); renderSlot(posOf(p[2])); } break; }
    case 'faint': { const m=monAt(st,p[2]); if(m){ m.fainted=true; m.hp=0; } const s=$('#s-'+keyOf(posOf(p[2]))); s.classList.add('faint'); logLine(`<b>${N(p[2])}</b> ${T('desmaiou!','fainted!')}`, cl(p[2])); renderTeams(); await wait(800); $('#h-'+keyOf(posOf(p[2]))).classList.add('hidden'); break; }
    case '-supereffective': logLine(B.spread? T(`É super efetivo em ${N(p[2])}!`,`It's super effective on ${N(p[2])}!`) : T('É super efetivo!',"It's super effective!"),'sys'); break;
    case '-resisted': logLine(B.spread? T(`Não é muito efetivo em ${N(p[2])}...`,`It's not very effective on ${N(p[2])}...`) : T('Não é muito efetivo...',"It's not very effective..."),'sys'); break;
    case '-crit': logLine(T('Acerto crítico!','A critical hit!'),'sys'); await banner(T('Crítico!','Critical!'),600); break;
    case '-immune': logLine(`${T('Não afeta',"It doesn't affect")} ${N(p[2])}...${from?` (${from})`:''}`,'sys'); await wait(400); break;
    case '-miss': logLine(`${N(p[3]||p[2])} ${T('desviou do ataque!','avoided the attack!')}`,'sys'); await wait(400); break;
    case '-fail': logLine(`${T('Mas falhou!','But it failed!')}${p[3]?` (${p[3].replace('move: ','')})`:''}`,'sys'); await wait(400); break;
    case '-notarget': logLine(T('Mas não havia alvo...','But there was no target...'),'sys'); break;
    case '-status': { const m=monAt(st,p[2]); if(m){ m.status=p[3]; renderSlot(posOf(p[2])); } const S=EN? {brn:'was burned',par:'was paralyzed',slp:'fell asleep',psn:'was poisoned',tox:'was badly poisoned',frz:'was frozen solid'} : {brn:'foi queimado',par:'foi paralisado',slp:'adormeceu',psn:'foi envenenado',tox:'foi gravemente envenenado',frz:'congelou'}; logLine(`${N(p[2])} ${S[p[3]]||p[3]}!${from?` (${from})`:''}`,'sys'); await wait(500); break; }
    case '-curestatus': { const m=monAt(st,p[2])||findMon(st,p[2]); if(m){ m.status=''; renderSlot(posOf(p[2])); } logLine(`${N(p[2])} ${T('se curou do status.','was cured of its status condition.')}`,'sys'); break; }
    case '-boost': case '-unboost': { const m=monAt(st,p[2]); const n=+p[4]*(cmd==='-boost'?1:-1); if(m){ m.boosts[p[3]]=Math.max(-6,Math.min(6,(m.boosts[p[3]]||0)+n)); renderSlot(posOf(p[2])); }
      logLine((EN? `${N(p[2])}'s ${STAT_PT[p[3]]||p[3]} ${n>0?'rose':'fell'}${Math.abs(n)>1?` by ${Math.abs(n)} stages`:''}` : `${STAT_PT[p[3]]||p[3]} de ${N(p[2])} ${n>0?'subiu':'caiu'}${Math.abs(n)>1?` ${Math.abs(n)} estágios`:''}`)+`!${from?` (${from})`:''}`,'sys'); await wait(350); break; }
    case '-setboost': { const m=monAt(st,p[2]); if(m){ m.boosts[p[3]]=+p[4]; renderSlot(posOf(p[2])); } logLine(T(`${STAT_PT[p[3]]||p[3]} de ${N(p[2])} foi ao máximo!`,`${N(p[2])}'s ${STAT_PT[p[3]]||p[3]} was maximized!`),'sys'); break; }
    case '-clearboost': case '-clearallboost': case '-clearnegativeboost': { const ms = cmd==='-clearallboost'? Object.values(st.sides).flatMap(s=>Object.values(s.active)).filter(Boolean) : [monAt(st,p[2])]; for(const m of ms){ if(!m) continue; if(cmd==='-clearnegativeboost'){ for(const k in m.boosts) if(m.boosts[k]<0) delete m.boosts[k]; } else m.boosts={}; } renderAll(); logLine(cmd==='-clearnegativeboost'? T(`As quedas de status de ${N(p[2])} foram desfeitas`,`${N(p[2])}'s lowered stats were restored`)+`${from?` (${from})`:''}.` : T('As mudanças de status foram zeradas.','All stat changes were eliminated.'),'sys'); break; }
    case '-weather': {
      if(p[2]==='none'){ st.field.weather=null; logLine(T('O clima voltou ao normal.','The weather returned to normal.'),'sys'); }
      else if(p.includes('[upkeep]')){ logLine(`${(WEATHER[p[2]]||[p[2]])[0]} ${T('continua.','continues.')}`,'sys'); }
      else { st.field.weather=p[2]; logLine(`${(WEATHER[p[2]]||[p[2]])[0]} ${T('começou!','started!')}${from?` (${from})`:''}`,'sys'); await banner((WEATHER[p[2]]||[p[2]])[0],700); }
      renderField(); break; }
    case '-fieldstart': { const f=p[2].replace('move: ',''); if(f==='Trick Room'){ st.field.trickroom=true; logLine(T('As dimensões foram distorcidas: <b>Trick Room</b>! Os mais lentos agem primeiro.','The dimensions were twisted: <b>Trick Room</b>! Slower Pokémon move first.'),'sys'); await banner('Trick Room',800); } else if(/Terrain/.test(f)){ st.field.terrain=f; logLine(`<b>${f}</b> ${T('cobriu o campo!','covered the field!')}${from?` (${from})`:''}`,'sys'); await banner(f,700); } else logLine(`${f} ${T('começou!','started!')}`,'sys'); renderField(); break; }
    case '-fieldend': { const f=p[2].replace('move: ',''); if(f==='Trick Room'){ st.field.trickroom=false; logLine(T('As dimensões voltaram ao normal (fim do Trick Room).','The twisted dimensions returned to normal (Trick Room ended).'),'sys'); } else if(/Terrain/.test(f)){ st.field.terrain=null; logLine(T(`O ${f} acabou.`,`The ${f} ended.`),'sys'); } renderField(); break; }
    case '-sidestart': { const s=p[2].slice(0,2), c=p[3].replace('move: ',''); st.sideCond[s][c]={}; logLine(T(`<b>${c}</b> ativado do lado de ${st.sides[s].name}!`,`<b>${c}</b> started on ${st.sides[s].name}'s side!`), s===me?'me':'foe'); renderField(); if(c==='Tailwind') await banner('Tailwind!',700); break; }
    case '-sideend': { const s=p[2].slice(0,2), c=p[3].replace('move: ',''); delete st.sideCond[s][c]; logLine(T(`${c} acabou do lado de ${st.sides[s].name}.`,`${c} ended on ${st.sides[s].name}'s side.`),'sys'); renderField(); break; }
    case '-singleturn': { const c=p[3].replace('move: ',''); const M=EN? {Protect:'protected itself!','Follow Me':'became the center of attention (Follow Me)!','Rage Powder':'became the center of attention (Rage Powder)!','Helping Hand':'is ready to help its partner (Helping Hand)!','Detect':'protected itself!'} : {Protect:'se protegeu!','Follow Me':'virou o centro das atenções (Follow Me)!','Rage Powder':'virou o centro das atenções (Rage Powder)!','Helping Hand':'está pronto para ajudar o parceiro (Helping Hand)!','Detect':'se protegeu!'}; logLine(`${N(p[2])} ${M[c]||c}`,'sys'); break; }
    case '-activate': { const c=p[3].replace(/^(move|ability|item): /,''); const M=EN? {Protect:`${N(p[2])} protected itself from the attack!`,Detect:`${N(p[2])} protected itself from the attack!`,Feint:`${N(p[2])}'s protection was broken by Feint!`,'Quick Guard':`${N(p[2])} was protected by Quick Guard!`,'Wide Guard':`${N(p[2])} was protected by Wide Guard!`,'Focus Sash':`${N(p[2])} held on with its Focus Sash!`,Confusion:`${N(p[2])} is confused!`} : {Protect:`${N(p[2])} se protegeu do ataque!`,Detect:`${N(p[2])} se protegeu do ataque!`,Feint:`A proteção de ${N(p[2])} foi quebrada pelo Feint!`,'Quick Guard':`${N(p[2])} foi protegido pelo Quick Guard!`,'Wide Guard':`${N(p[2])} foi protegido pelo Wide Guard!`,'Focus Sash':`${N(p[2])} aguentou com a Focus Sash!`,Confusion:`${N(p[2])} está confuso!`}; logLine(M[c]||`${N(p[2])}: ${c}`,'sys'); await wait(350); break; }
    case '-enditem': { const m=monAt(st,p[2])||findMon(st,p[2]); if(m) m.item=null; const it=p[3]; if(p.includes('[eat]')) logLine(T(`${N(p[2])} comeu a ${it}.`,`${N(p[2])} ate its ${it}.`),'sys'); else if(it==='Focus Sash') logLine(T(`${N(p[2])} aguentou com a <b>Focus Sash</b>!`,`${N(p[2])} held on with its <b>Focus Sash</b>!`),'sys'); else if(/Knock Off/.test(from)) logLine(T(`${N(p[2])} perdeu a ${it} (Knock Off).`,`${N(p[2])} lost its ${it} (Knock Off).`),'sys'); else logLine(T(`${N(p[2])} usou a ${it}.`,`${N(p[2])} used its ${it}.`),'sys'); await wait(350); break; }
    case '-item': { const m=monAt(st,p[2]); if(m) m.item=p[3]; logLine(`${N(p[2])} ${T('agora segura','is now holding')} ${p[3]}${from?` (${from})`:''}.`,'sys'); break; }
    case '-ability': { const ab=p[3]; logLine(T(`Habilidade <b>${ab}</b> de ${N(p[2])}!`,`${N(p[2])}'s <b>${ab}</b>!`),'sys'); await wait(350); break; }
    case 'cant': { const why=p[3]; const M=EN? {flinch:"flinched and couldn't move! (Fake Out / flinch)",slp:'is fast asleep.',par:"is paralyzed and can't move!",frz:'is frozen solid!',recharge:'must recharge.',Taunt:"can't use status moves because of Taunt."} : {flinch:'recuou e não se moveu! (Fake Out / flinch)',slp:'está dormindo.',par:'está paralisado e não conseguiu se mover!',frz:'está congelado!',recharge:'precisa recarregar.',Taunt:'não pode usar golpes de status por causa do Taunt.'}; logLine(`${N(p[2])} ${M[why]||T('não conseguiu agir (',"couldn't act (")+why+').'}`,'sys'); flash(posOf(p[2]),'hit'); await wait(500); break; }
    case '-start': { const m=monAt(st,p[2]); const c=p[3].replace(/^(move|ability|item): /,''); const S=EN? {confusion:'became confused!',Encore:'got an Encore and must repeat its move!',Taunt:'fell for the Taunt!',Substitute:'put up a Substitute!','perish3':'will faint in 3 turns (Perish Song)!'} : {confusion:'ficou confuso!',Encore:'recebeu um Encore e vai repetir o golpe!',Taunt:'caiu no Taunt!',Substitute:'criou um Substitute!','perish3':'vai desmaiar em 3 turnos (Perish Song)!'}; if(m && /Encore|Taunt|Substitute|confusion|Disable|Yawn|perish/.test(c)){ m.vol[c==='confusion'?T('confuso','confused'):c]=1; renderSlot(posOf(p[2])); } logLine(`${N(p[2])} ${S[c]||c}`,'sys'); await wait(350); break; }
    case '-end': { const m=monAt(st,p[2]); const c=p[3].replace(/^(move|ability|item): /,''); if(m){ delete m.vol[c==='confusion'?T('confuso','confused'):c]; renderSlot(posOf(p[2])); } if(!/Protosynthesis|Quark Drive/.test(c)) logLine(T(`${N(p[2])}: fim de ${c}.`,`${N(p[2])}: ${c} ended.`),'sys'); break; }
    case '-transform': logLine(`${N(p[2])} ${T('se transformou!','transformed!')}`,'sys'); break;
    case '-prepare': logLine(T(`${N(p[2])} está se preparando para ${p[3]}!`,`${N(p[2])} is getting ready to use ${p[3]}!`),'sys'); break;
    case '-hitcount': logLine(T(`Acertou ${p[3]} vez(es)!`,`Hit ${p[3]} time(s)!`),'sys'); break;
    case '-ohko': logLine(T('Nocaute em um golpe!',"It's a one-hit KO!"),'sys'); break;
    case '-center': case '-anim': case '-hint': case 't:': case 'j': case 'l': case 'c': case 'raw': case 'html': case 'uhtml': case 'inactive': case 'inactiveoff': case 'gametype': case 'gen': case 'tier': case 'rule': case 'player': case 'poke': case 'clearpoke': case 'teampreview': case 'teamsize': case 'start': case 'showteam': case 'rated': case 'timer': case '': break;
    case 'win': logLine(`<b>${p[2]}</b> ${T('venceu a batalha!','won the battle!')}`,'tn'); await banner(`${p[2]} ${T('venceu!','won!')}`,1400); break;
    case '-message': logLine(p[2],'sys'); break;
    default: break;
  }
}
const estreito = ()=> window.innerWidth<=820;
function verCampo(){ if(!estreito()) return; const f=$('#field'); if(f && f.getBoundingClientRect && f.getBoundingClientRect().top<-20 && f.scrollIntoView) f.scrollIntoView({behavior:'smooth',block:'start'}); }
async function play(lines){ verCampo(); for(const l of lines) await apply(l); renderAll(); }

/* ---------- fluxo ---------- */
const REF = () => (B && B.bt.ref) || T('No replay','In the replay');
async function runIntro(){
  const n=B.notes, bt=B.bt, P=B.parsed;
  // Team preview
  $('#turnlbl').textContent='Team Preview';
  for(const s of ['p1','p2']) for(const m of B.st.sides[s].team) m.seen=true;
  renderTeams();
  if(B.desafio){
    await say([{pose:'saudacao',t:T(`**Modo desafio.** É a mesma partida, mas agora **sem as minhas dicas**.\n\nVocê tem **uma chance** em cada jogada: se fizer o mesmo que o jogador fez, ganha 1 ponto. Se errar, eu mostro o que ele fez e por quê, e a batalha segue.\n\nPara rever golpes e sets, toque em \`Meu time\`, \`Time do oponente\` ou nos Pokémon em campo.`,`**Challenge mode.** It's the same match, but now **without my hints**.\n\nYou get **one try** on each play: if you do what the player did, you score 1 point. If you miss, I show you what they did and why, and the battle goes on.\n\nTo review moves and sets, tap \`My team\`, \`Opponent's team\` or the Pokémon on the field.`)}],{endLabel:'Team Preview'});
  } else {
  await say(normPages(n.intro,'saudacao'),{endLabel:T('Conhecer o meu time','Meet my team')});
  say([{pose:'ensina',t:T(`Antes de escolher quem abre, conheça o seu time. Passe pelos ${B.st.sides[B.me].team.length} Pokémon e leia **para que serve cada golpe**.\n\nDurante a batalha você pode rever tudo em \`Meu time\`, lá em cima.`,`Before choosing your leads, get to know your team. Go through the ${B.st.sides[B.me].team.length} Pokémon and read **what each move is for**.\n\nDuring the battle you can review everything in \`My team\`, at the top.`)}],{noButtonAtEnd:true});
  await teamTour(B.me, true);
  }
  await teamPreview();
  // começo: entradas
  B.st.sides[B.me].team.forEach(m=>m.seen=false); B.st.sides[B.foe].team.forEach(m=>m.seen=false);
  renderTeams();
  logLine(T('Começo da batalha','Battle start'),'tn');
  await play(P.pre.filter(l=>!/^\|(poke|player|clearpoke|teampreview|teamsize)\|/.test(l)));
  B.turnIdx=0; nextTurn();
}

function leadsOf(P, side){ const out=[]; for(const l of P.pre){ const p=l.split('|'); if(p[1]==='switch' && sideOf(p[2])===side) out.push(p[3].split(',')[0]); } return out; }
function broughtOf(P, side){ const set=new Set(); const all=[...P.pre, ...P.turns.flatMap(t=>[...t.main,...t.post])]; for(const l of all){ const p=l.split('|'); if((p[1]==='switch'||p[1]==='drag'||p[1]==='replace') && sideOf(p[2])===side) set.add(baseOf(p[3].split(',')[0])); } return set; }

function teamPreview(){
  return new Promise(async res=>{
    const P=B.parsed, me=B.me, foe=B.foe, n=B.notes;
    const leads = leadsOf(P, me).map(baseOf), brought=broughtOf(P,me);
    const ctrl=$('#ctrl'); ctrl.classList.remove('hidden');
    let sel=[];
    const draw=(hint)=>{
      ctrl.innerHTML='';
      const info = (side,m)=>{ const b=h('span',{class:'info',title:T('Ver golpes e status','See moves and stats'),role:'button'},'i'); b.addEventListener('click',ev=>{ ev.stopPropagation(); showSet(side,m); }); return b; };
      const mine = h('div',{class:'grid'}, B.st.sides[me].team.map(m=>{ const i=sel.indexOf(m.base); return h('button',{class:'pv'+(i>=0?' sel':'')+(hint&&leads.includes(m.base)?' hint':''),onclick:()=>{ if(i>=0) sel.splice(i,1); else if(sel.length<2) sel.push(m.base); draw(hint);} }, i>=0?h('span',{class:'n'},String(i+1)):null, info(me,m), h('img',{src:sprite(m.species,'icon')}), prettySp(m.species)); }));
      const theirs = h('div',{class:'grid'}, B.st.sides[foe].team.map(m=>h('button',{class:'pv foe',onclick:()=>showSet(foe,m)}, info(foe,m), h('img',{src:sprite(m.species,'icon')}), prettySp(m.species))));
      ctrl.append(h('h4',{},T('Team Preview · escolha os 2 que abrem a partida','Team Preview · choose the 2 that lead')),
        h('div',{class:'preview'}, h('div',{class:'col'}, h('h5',{},`${T('Seu time','Your team')} (${B.st.sides[me].name})`), mine), h('div',{class:'col'}, h('h5',{},`${T('Oponente','Opponent')} (${B.st.sides[foe].name})`), theirs)),
        h('div',{class:'sum',html: T(`Toque nos dois Pokémon que você quer colocar em campo primeiro. Toque no <b>i</b> de qualquer Pokémon (seu ou do oponente) para ver golpes, item e status.`,`Tap the two Pokémon you want to send out first. Tap the <b>i</b> on any Pokémon (yours or the opponent's) to see its moves, item and stats.`)}),
        h('div',{class:'crow'}, B.desafio? null : h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>draw(true)},T('Dica','Hint')), h('button',{class:'btn lime',disabled:sel.length!==2,onclick:check},T('Confirmar abertura','Confirm leads'))));
    };
    const check=async()=>{
      const ok = sel.length===2 && sel.every(x=>leads.includes(x));
      if(B.desafio){
        ctrl.classList.add('hidden'); marca(ok);
        const head = ok? T(`Acertou! **${leads.join('** + **')}** foi a abertura da partida. +1 ponto.`,`Correct! **${leads.join('** + **')}** was the lead in the match. +1 point.`) : T(`${REF()}, a abertura foi **${leads.join('** + **')}**.`,`${REF()}, the leads were **${leads.join('** + **')}**.`);
        const why = normPages(n.previewCerto,'ensina').filter(p=>!/^\*\*[^*]+\*\*\.?\s*$/.test(p.t));
        await say([{t:head,pose:ok?'comemora':'duvida'}, ...why],{tone:ok?'good':'bad',endLabel:T('Começar a batalha','Start the battle')});
        return res();
      }
      if(ok){
        ctrl.classList.add('hidden');
        const back=[...brought].filter(x=>!leads.includes(x));
        const extra = back.length? (EN? `\n\nOn the bench, they brought ${back.map(b=>'**'+b+'**').join(' and ')}${back.length<2?" (the fourth Pokémon never came in, so we don't know which one it was)":''}.` : `\n\nNo banco, ele trouxe ${back.map(b=>'**'+b+'**').join(' e ')}${back.length<2?' (o quarto Pokémon nunca entrou em campo, então não sabemos qual foi)':''}.`):'';
        await say(normPages(n.previewCerto? n.previewCerto.map((x,i,a)=> i===a.length-1 && typeof x==='string'? x+extra : x) : [T(`Isso! O jogador abriu com **${leads.join('** e **')}**.`,`That's it! The player led with **${leads.join('** and **')}**.`)+extra],'comemora'),{tone:'good',endLabel:T('Começar a batalha','Start the battle')});
        res();
      } else {
        const alt = sel.find(x=>!leads.includes(x) && n.previewPor && n.previewPor[x]);
        if(alt){ await say(normPages(n.previewPor[alt],'duvida'),{tone:'bad',endLabel:T('Escolher de novo','Choose again')}); sel=[]; draw(true); return; }
        await say(normPages(n.previewErro||[T(`${REF()}, a abertura foi **${leads.join('** e **')}**. Pense no que eles fazem logo no turno 1 contra o que o oponente pode trazer. Tente de novo ou toque em Dica.`,`${REF()}, the leads were **${leads.join('** and **')}**. Think about what they do on turn 1 against what the opponent might bring. Try again or tap Hint.`)],'duvida'),{tone:'bad',endLabel:T('Tentar de novo','Try again')});
        sel=[]; draw(false);
      }
    };
    if(B.desafio){ draw(false); await say([{pose:'foco',t:T('**Team Preview.** Veja os dois times e escolha os 2 que abrem a partida.','**Team Preview.** Look at both teams and choose the 2 that lead.')}],{noButtonAtEnd:true}); return; }
    draw(!!(n.previewGuiado ?? n.guiado));
    await say(normPages(n.preview,'explica'),{noButtonAtEnd:true});
  });
}

async function nextTurn(){
  const P=B.parsed;
  if(B.turnIdx>=P.turns.length){ return finish(); }
  const T=P.turns[B.turnIdx]; B.st.turn=T.n;
  $('#turnlbl').textContent=TR('Turno ','Turn ')+T.n;
  logLine(TR('Turno ','Turn ')+T.n,'tn');
  const tn = (B.notes.turnos||{})[T.n] || {};
  const active={}; for(const x of ['a','b']){ const m=B.st.sides[B.me].active[x]; if(m && !m.fainted) active[B.me+x]=m; }
  const exp = Object.assign(expectedChoices(T, B.me, active), tn.esperado||{});
  const auto = Object.entries(exp).every(([,e])=>e.kind==='locked');
  // falas antes do turno
  const before = normPages(tn.antes,'explica');
  if(!Object.keys(active).length || auto){ await say(before); }
  else if(B.desafio){ say([{pose:'foco',t:TR(`**Turno ${T.n}.** Sua jogada. Leia o campo e o registro, e escolha o que cada Pokémon faz.`,`**Turn ${T.n}.** Your play. Read the field and the log, and choose what each Pokémon does.`)}],{noButtonAtEnd:true}); await decide(T, exp, active, tn); }
  else { say(before.length?before:[{t:TR(`Turno ${T.n}. Escolha as ações e confirme.`,`Turn ${T.n}. Choose your actions and confirm.`),pose:'foco'}],{noButtonAtEnd:true}); await decide(T, exp, active, tn); }
  // resolução
  $('#ctrl').classList.add('hidden');
  await play(T.main);
  const cut = T.post.findIndex(l=>/^\|(switch|drag|replace)\|/.test(l));
  const pre = cut<0? T.post : T.post.slice(0,cut), rest = cut<0? [] : T.post.slice(cut);
  await play(pre);
  await say(normPages(tn.depois,'ensina'),{endLabel: B.turnIdx+1<P.turns.length? (rest.length?TR('Continuar','Continue'):TR('Próximo turno','Next turn')):TR('Ver o fim','See the ending')});
  if(rest.length){ await playPost({post:rest}, tn); }
  B.turnIdx++; nextTurn();
}

async function playPost(T, tn){
  // fim do turno: clima, itens, e trocas depois de nocautes (o jogador escolhe quem entra)
  for(const line of T.post){
    const p=line.split('|');
    if((p[1]==='switch') && sideOf(p[2])===B.me){
      const side=B.st.sides[B.me]; const bench=side.team.filter(m=>!m.fainted && !Object.values(side.active).some(a=>a===m && !a.fainted));
      const target=baseOf(p[3].split(',')[0]);
      const opts=bench.filter(m=>B.broughtMe.has(m.base));
      if(opts.length>1) await chooseReplacement(opts, target, p[2][2], tn);
    }
    await apply(line);
  }
  renderAll();
}
function chooseReplacement(opts, target, pos, tn){
  return new Promise(async res=>{
    const ctrl=$('#ctrl'); ctrl.classList.remove('hidden');
    const draw=(hint)=>{ ctrl.innerHTML='';
      ctrl.append(h('h4',{},T('Quem entra no lugar?','Who comes in?')), h('div',{class:'sw'}, opts.map(m=>h('button',{class:hint&&m.base===target?'hint':'',onclick:()=>pick(m)}, h('img',{src:sprite(m.species,'icon')}), displayName(m)))), B.desafio? null : h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>draw(true)},T('Dica','Hint'))));
    };
    const pick=async(m)=>{
      if(B.desafio){
        const ok=m.base===target; ctrl.classList.add('hidden'); marca(ok);
        const why=normPages(tn.trocaCerta,'ensina');
        await say([{t: ok? T(`Acertou! Entra **${displayName(m)}**. +1 ponto.`,`Correct! **${displayName(m)}** comes in. +1 point.`) : T(`${REF()}, entrou **${target}**.`,`${REF()}, **${target}** came in.`), pose: ok?'comemora':'duvida'}, ...why],{tone:ok?'good':'bad'});
        return res();
      }
      if(m.base===target){ ctrl.classList.add('hidden'); await say(normPages(tn.trocaCerta||[T(`Isso, entra **${displayName(m)}**.`,`Right, **${displayName(m)}** comes in.`)],'comemora'),{tone:'good'}); res(); }
      else { await say(normPages(tn.trocaErro||[T(`${REF()}, entrou **${target}**. Pense em quem aguenta melhor o que o oponente tem em campo agora.`,`${REF()}, **${target}** came in. Think about who handles what the opponent has on the field right now.`)],'duvida'),{tone:'bad',endLabel:T('Tentar de novo','Try again')}); draw(false); }
    };
    draw(false);
    say(normPages(tn.troca||[{t:T('Um Pokémon seu caiu. Escolha quem entra no lugar dele.','One of your Pokémon fainted. Choose who replaces it.'),pose:'foco'}]),{noButtonAtEnd:true});
  });
}

/* ---------- decisão do turno (estilo Showdown) ---------- */
function movesOf(side, m){
  const set = B.parsed.sets[side][m.base];
  if(set && set.moves.length) return set.moves.slice(0,4);
  const used=[]; const all=[...B.parsed.pre, ...B.parsed.turns.flatMap(t=>[...t.main,...t.post])];
  // nomes que esse Pokémon usou no replay inteiro
  for(const l of all){ const p=l.split('|'); if(p[1]==='move' && sideOf(p[2])===side && nickOf(p[2])===m.nick && !p.slice(5).some(x=>x.startsWith('[from]')) && !used.includes(p[3])) used.push(p[3]); }
  return used.slice(0,4);
}
function canMega(side, m){
  if(m.mega) return false; const sideMons=B.st.sides[side].team; if(sideMons.some(x=>x.mega)) return false;
  const set=B.parsed.sets[side][m.base]; const item=(set&&set.item)||'';
  if(/ite( [XY])?$/.test(item) && !/Eviolite/.test(item)) return true;
  // pelo log: esse Pokémon mega evolui em algum momento
  const all=B.parsed.turns.flatMap(t=>t.main); return all.some(l=>{ const p=l.split('|'); return p[1]==='-mega' && sideOf(p[2])===side && nickOf(p[2])===m.nick; });
}
function needsTarget(mv){ const d=D.moves[mv]; if(!d) return 'foe'; if(['normal','any','adjacentFoe'].includes(d.target)) return d.target==='adjacentFoe'?'foe':'any'; if(['adjacentAlly','adjacentAllyOrSelf'].includes(d.target)) return 'ally'; return null; }

function decide(T, exp, active, tn){
  return new Promise(res=>{
    const ctrl=$('#ctrl'); ctrl.classList.remove('hidden');
    const order=Object.keys(active).filter(k=>exp[k] && exp[k].kind!=='locked');
    const choice={}; let step=0, hint=!B.desafio && (!!B.notes.guiado || !!tn.guiado), tries=0;
    const side=B.st.sides[B.me];
    const bench = () => side.team.filter(m=>!m.fainted && !Object.values(side.active).includes(m) && B.broughtMe.has(m.base));
    const draw=()=>{
      ctrl.innerHTML=''; clearPick();
      if(step>=order.length) return drawSummary();
      const k=order[step], m=active[k], e=exp[k]; const c=choice[k]||(choice[k]={});
      const mvs=movesOf(B.me,m);
      ctrl.append(h('h4',{}, h('img',{src:sprite(m.species,'icon')}), TR(`Turno ${T.n} · o que ${displayName(m)} vai fazer?`,`Turn ${T.n} · what will ${displayName(m)} do?`)));
      if(c.move && !c.target && needsTarget(c.move)) return drawTarget(k,m,c);
      const grid=h('div',{class:'moves'});
      for(let i=0;i<4;i++){
        const mv=mvs[i]; const d=mv&&D.moves[mv];
        if(!mv){ grid.append(h('button',{class:'mv',disabled:true,style:'background:#bbb'},'—',h('small',{},TR('golpe não revelado','move not revealed')))); continue; }
        const col=d?TYPE_COLORS[d.type]:'#777';
        const info = d? `${TYPE_PT[d.type]||d.type} · ${CAT_PT[d.cat]}${d.bp?` · ${d.bp}`:''}${d.pri?` · ${TR('prior.','prio.')} ${d.pri>0?'+':''}${d.pri}`:''}` : '';
        const b=h('button',{class:'mv'+(c.move===mv?' sel':'')+(hint&&e.kind==='move'&&e.move===mv?' hint':''),style:`background:${col}`,title:d?d.desc:'',onclick:()=>{ c.kind='move'; c.move=mv; c.target=null; c.species=null; if(!needsTarget(mv)){ step++; } draw(); }}, mv, h('small',{},info));
        grid.append(b);
      }
      if(canMega(B.me,m)) ctrl.append(h('button',{class:'mega'+(c.mega?' on':'')+(hint&&e.mega&&!c.mega?' hint':''),onclick:()=>{ c.mega=!c.mega; for(const kk of order) if(kk!==k && choice[kk]) choice[kk].mega=false; draw(); }}, c.mega?'✓ '+TR('Mega Evoluir','Mega Evolve'):TR('Mega Evoluir','Mega Evolve')));
      ctrl.append(grid);
      const openHelp = prog.mvhelp!=null? !!prog.mvhelp : B.idx<=1;
      const help = h('details',{class:'mvhelp',open:openHelp}, h('summary',{},TR('O que cada golpe faz','What each move does')), h('div',{}, mvs.filter(Boolean).map(mv=>{ const d=D.moves[mv]; return h('div',{class:'hl'}, h('b',{style:`color:${d?TYPE_COLORS[d.type]:'#555'}`},mv), ' ', usoOf(mv)||(d&&d.desc)||''); })));
      help.addEventListener('toggle',()=>{ prog.mvhelp=help.open?1:0; saveProg(); });
      ctrl.append(help);
      const bn=bench();
      ctrl.append(h('div',{class:'sw'}, h('span',{class:'lab'},TR('Trocar:','Switch:')), bn.length? bn.map(x=>h('button',{class:(hint&&e.kind==='switch'&&baseOf(e.species)===x.base?'hint':'')+(c.species===x.species?' sel':''),disabled:Object.values(choice).some(cc=>cc!==c&&cc.kind==='switch'&&cc.species===x.species),onclick:()=>{ c.kind='switch'; c.species=x.species; c.move=null; c.target=null; step++; draw(); }}, h('img',{src:sprite(x.species,'icon')}), displayName(x))) : h('span',{class:'lab'},TR('ninguém no banco','no one on the bench'))));
      ctrl.append(h('div',{class:'crow'}, step>0? h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ step--; const kk=order[step]; choice[kk]={}; draw(); }},TR('Voltar','Back')):null, B.desafio? null : h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ hint=true; draw(); }},TR('Dica','Hint'))));
    };
    const drawTarget=(k,m,c)=>{
      const e=exp[k]; const kind=needsTarget(c.move);
      ctrl.append(h('div',{class:'sum',html:TR(`<b>${c.move}</b> em quem? Toque no alvo aqui ou direto no campo.`,`<b>${c.move}</b> on whom? Tap the target here or directly on the field.`)}));
      const tg=h('div',{class:'tg'});
      const opts=[]; for(const x of ['a','b']){ const fm=B.st.sides[B.foe].active[x]; if(fm && !fm.fainted) opts.push([B.foe+x,fm,true]); }
      if(kind!=='foe'){ for(const x of ['a','b']){ const am=side.active[x]; if(am && !am.fainted && B.me+x!==k) opts.push([B.me+x,am,false]); } }
      for(const [pos,tm,isFoe] of opts){
        const b=h('button',{class:(isFoe?'foe':'')+(hint&&e.target===pos?' hint':''),onclick:()=>{ c.target=pos; step++; draw(); }}, h('img',{src:sprite(tm.species,'icon')}), (isFoe?'':TR('Aliado: ','Ally: '))+displayName(tm));
        tg.append(b);
        const slot=$('#s-'+keyOf(pos)); slot.classList.add('pick'); if(hint&&e.target===pos) slot.classList.add('glow');
        slot._pick=()=>{ c.target=pos; step++; draw(); };
      }
      ctrl.append(tg, h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ c.move=null; draw(); }},TR('Voltar','Back')), B.desafio? null : h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ hint=true; draw(); }},TR('Dica','Hint'))));
    };
    const desc=(k)=>{ const c=choice[k]; const m=active[k]; if(!c||!c.kind) return ''; if(c.kind==='switch') return `<b>${displayName(m)}</b> ${TR('troca para','switches to')} <b>${c.species}</b>`; const t=c.target? ` ${TR('em','on')} ${c.target.slice(0,2)===B.foe?'':TR('aliado ','ally ')}${displayName(B.st.sides[c.target.slice(0,2)].active[c.target[2]])}`:''; return `<b>${displayName(m)}</b>${c.mega?TR(' Mega Evolui e',' Mega Evolves and'):''} ${TR('usa','uses')} <b>${c.move}</b>${t}`; };
    const drawSummary=()=>{
      ctrl.append(h('h4',{},TR(`Turno ${T.n} · confira a sua jogada`,`Turn ${T.n} · check your play`)), h('div',{class:'sum',html: order.map(desc).join('<br>')}),
        h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ for(const k of order) choice[k]={}; step=0; draw(); }},TR('Refazer','Redo')), h('button',{class:'btn lime',onclick:grade},TR('Confirmar','Confirm'))));
    };
    const grade=async()=>{
      const wrong=[];
      for(const k of order){
        const e=exp[k], c=choice[k]; let ok=true;
        if(e.kind==='any'){ ok = !e.mega || !!c.mega; }
        else if(e.kind==='switch'){ ok = c.kind==='switch' && baseOf(c.species)===baseOf(e.species); }
        else if(e.kind==='move'){ ok = c.kind==='move' && c.move===e.move && (!!c.mega===!!e.mega || e.megaLivre); if(ok && e.alvoObrigatorio && e.target && c.target!==e.target) ok=false; }
        if(!ok) wrong.push(k);
      }
      if(B.desafio){
        ctrl.classList.add('hidden');
        const vale = order.some(k=>exp[k].kind!=='any' || exp[k].mega);
        const ok = !wrong.length;
        if(vale) marca(ok);
        const tname = pos => { const tm=B.st.sides[pos.slice(0,2)].active[pos[2]]; return tm? (pos.slice(0,2)===B.foe? '':TR('aliado ','ally '))+displayName(tm) : ''; };
        const jogou = k => { const e=exp[k], m=active[k];
          if(e.kind==='switch') return TR(`**${displayName(m)}** trocou por **${e.species}**`,`**${displayName(m)}** switched to **${e.species}**`);
          if(e.kind==='move') return `**${displayName(m)}**${e.mega?TR(' Mega Evoluiu e',' Mega Evolved and'):''} ${TR('usou','used')} **${e.move}**${e.target&&!e.spread&&needsTarget(e.move)?` ${TR('em','on')} **${tname(e.target)}**`:''}`;
          return TR(`**${displayName(m)}** Mega Evoluiu`,`**${displayName(m)}** Mega Evolved`); };
        let head;
        if(!vale) head = TR('Neste turno qualquer escolha dava no mesmo, então ele não vale ponto.','Any choice led to the same result this turn, so it scores no point.');
        else if(ok) head = TR('Acertou! +1 ponto.','Correct! +1 point.');
        else head = `${REF()}: ${wrong.map(jogou).join(TR(' e ',' and '))}.`;
        await say([{t:head,pose:ok?'comemora':'duvida'}, ...porque(tn)],{tone:ok?'good':'bad',endLabel:TR('Ver o turno','See the turn')});
        return res(choice);
      }
      if(!wrong.length){
        tries=0; ctrl.classList.add('hidden');
        const tgtNote = order.map(k=>{ const e=exp[k],c=choice[k]; if(e.kind==='move'&&e.target&&c.target&&e.target!==c.target&&!e.spread){ const tm=B.st.sides[e.target.slice(0,2)].active[e.target[2]]; return TR(`${REF()}: ${displayName(active[k])} mirou em **${displayName(tm)}**.`,`${REF()}: ${displayName(active[k])} targeted **${displayName(tm)}**.`); } return ''; }).filter(Boolean).join(' ');
        const pages = normPages(tn.certo||[TR(`Isso! Foi exatamente o que o jogador fez.`,`That's it! That's exactly what the player did.`)],'comemora');
        if(tgtNote){ pages[pages.length-1]={...pages[pages.length-1], t:pages[pages.length-1].t+'\n\n'+tgtNote}; }
        await say(pages,{tone:'good',endLabel:TR('Ver o turno','See the turn')});
        res(choice);
      } else {
        tries++;
        const pages=[];
        for(const k of wrong){
          const e=exp[k], c=choice[k], m=active[k];
          const key1=`${m.base}:${c.kind==='switch'?'troca':c.move}`, key2=c.kind==='switch'?'troca':c.move;
          const er=tn.erro||{};
          let txt = er[key1]||er[key2]||er[m.base]||er.default;
          if(!txt){
            if(e.kind==='switch') txt=TR(`${REF()}: **${displayName(m)}** saiu de campo e entrou **${e.species}**.`,`${REF()}: **${displayName(m)}** left the field and **${e.species}** came in.`);
            else if(e.kind==='move') txt=`${REF()}: **${displayName(m)}**${e.mega?TR(' Mega Evoluiu e',' Mega Evolved and'):''} ${TR('usou','used')} **${e.move}**.`;
            else txt=TR(`${REF()}: **${displayName(m)}** Mega Evoluiu neste turno.`,`${REF()}: **${displayName(m)}** Mega Evolved this turn.`);
            txt += tries>1? TR(' Toque em `Dica` para ver os botões certos piscando.',' Tap `Hint` to see the right buttons flash.') : TR(' Releia o que eu disse antes do turno e tente de novo.',' Reread what I said before the turn and try again.');
          }
          if(e.kind==='move' && !!c.mega!==!!e.mega && c.move===e.move) txt = e.mega? TR(`O golpe está certo, mas faltou tocar em \`Mega Evoluir\`. A Mega Evolução acontece antes dos golpes, e o Pokémon já age com os status novos.`,`The move is right, but you didn't tap \`Mega Evolve\`. Mega Evolution happens before the moves, and the Pokémon already acts with its new stats.`) : TR(`O golpe está certo, mas o jogador não Mega Evoluiu esse Pokémon agora.`,`The move is right, but the player didn't Mega Evolve this Pokémon now.`);
          pages.push({t:txt,pose:'duvida'});
        }
        const again = await new Promise(r2=>{ say(pages,{tone:'bad',endLabel:TR('Tentar de novo','Try again'),extra:(nav)=>{ nav.prepend(h('button',{class:'btn ghost small',style:'background:#fff;color:var(--indigo)',onclick:()=>{ r2('hint'); }},TR('Mostrar a jogada','Show the play'))); }}).then(()=>r2('again')); });
        for(const k of order) choice[k]={}; step=0; if(again==='hint') hint=true;
        say(normPages(tn.antes,'explica').length? normPages(tn.antes,'explica'):[{t:TR('Escolha de novo.','Choose again.'),pose:'foco'}],{noButtonAtEnd:true});
        draw();
      }
    };
    draw();
  });
}
function clearPick(){ for(const k of ['foe-a','foe-b','me-a','me-b']){ const s=$('#s-'+k); s.classList.remove('pick','glow'); s._pick=null; } }
function slotClick(k){
  const s=$('#s-'+k); if(s._pick){ s._pick(); return; }
  const pos=(k.startsWith('me')?B.me:B.foe)+k.slice(-1); const m=B.st.sides[pos.slice(0,2)].active[pos[2]]; if(m) showSet(pos.slice(0,2),m);
}

/* ---------- ficha do Pokémon ---------- */
function showSet(side, m){
  const d=spData(m.species)||{types:[],bs:{}}; const set=B? B.parsed.sets[side][m.base] : null;
  const mvs = B? movesOf(side,m) : [];
  const spe=d.bs.spe; const spMin=spe+20, spMax=Math.floor((spe+52)*1.1);
  const rows=[];
  rows.push([T('Tipos','Types'), d.types.map(t=>`<span class="ty" style="background:${TYPE_COLORS[t]}">${TYPE_PT[t]||t}</span>`).join('')]);
  const dsc=(t,n)=>{ const x=D[t][n]; return x&&x.desc? `<br><small>${x.desc}</small>`:''; };
  const NAT=EN? {Adamant:'Adamant (+Atk, -SpA)',Modest:'Modest (+SpA, -Atk)',Jolly:'Jolly (+Spe, -SpA)',Timid:'Timid (+Spe, -Atk)',Careful:'Careful (+SpD, -SpA)',Bold:'Bold (+Def, -Atk)',Calm:'Calm (+SpD, -Atk)',Impish:'Impish (+Def, -SpA)',Brave:'Brave (+Atk, -Spe)',Quiet:'Quiet (+SpA, -Spe)',Relaxed:'Relaxed (+Def, -Spe)',Sassy:'Sassy (+SpD, -Spe)'} : {Adamant:'Adamant (+Ataque, -Atq. Especial)',Modest:'Modest (+Atq. Especial, -Ataque)',Jolly:'Jolly (+Velocidade, -Atq. Especial)',Timid:'Timid (+Velocidade, -Ataque)',Careful:'Careful (+Def. Especial, -Atq. Especial)',Bold:'Bold (+Defesa, -Ataque)',Calm:'Calm (+Def. Especial, -Ataque)',Impish:'Impish (+Defesa, -Atq. Especial)',Brave:'Brave (+Ataque, -Velocidade)',Quiet:'Quiet (+Atq. Especial, -Velocidade)',Relaxed:'Relaxed (+Defesa, -Velocidade)',Sassy:'Sassy (+Def. Especial, -Velocidade)'};
  if(set){ rows.push(['Item', (set.item||'—')+dsc('items',set.item)]); const ab = (m.mega && d.abilities && d.abilities[0]) || set.ability; rows.push([T('Habilidade','Ability'), (ab||'—')+dsc('abilities',ab)]); if(set.nature) rows.push([T('Natureza','Nature'),NAT[set.nature]||set.nature]); }
  else if(m.item) rows.push(['Item', m.item]);
  rows.push([T('Golpes','Moves'), '<div class="mvl">'+(mvs.length? mvs.map(mv=>{ const md=D.moves[mv]; return `<div><span class="ty" style="background:${md?TYPE_COLORS[md.type]:'#888'}">${md?TYPE_PT[md.type]||md.type:'?'}</span> <b>${mv}</b>${md&&md.bp?` · ${md.bp} ${T('de poder','power')}`:''}${md&&md.pri?` · ${T('prioridade','priority')} ${md.pri>0?'+':''}${md.pri}`:''}${usoOf(mv)?`<br>${usoOf(mv)}`:''}<br><small>${md?md.desc:''}</small></div>`; }).join('') : T('<i>nenhum revelado ainda</i>','<i>none revealed yet</i>'))+'</div>']);
  rows.push([T('Status base','Base stats'), d.bs.hp!=null? `HP ${d.bs.hp} · Atk ${d.bs.atk} · Def ${d.bs.def} · SpA ${d.bs.spa} · SpD ${d.bs.spd} · Spe ${d.bs.spe}`:'']);
  if(set && set.sp && d.bs.hp!=null){
    const K=['hp','atk','def','spa','spd','spe'], NM={Adamant:['atk','spa'],Modest:['spa','atk'],Jolly:['spe','spa'],Timid:['spe','atk'],Careful:['spd','spa'],Bold:['def','atk'],Calm:['spd','atk'],Impish:['def','spa'],Brave:['atk','spe'],Quiet:['spa','spe'],Relaxed:['def','spe'],Sassy:['spd','spe'],Hasty:['spe','def'],Naive:['spe','spd'],Lonely:['atk','def'],Mild:['spa','def'],Rash:['spa','spd'],Naughty:['atk','spd'],Lax:['def','spd'],Gentle:['spd','def']}[set.nature]||[];
    const st=K.map((k,i)=>{ const b=d.bs[k]; if(k==='hp') return b+75+set.sp[i]; let v=b+20+set.sp[i]; if(NM[0]===k) v=Math.floor(v*1.1); if(NM[1]===k) v=Math.floor(v*0.9); return v; });
    const lab=['HP','Atk','Def','SpA','SpD','Spe'];
    rows.push([T('Status no nível 50','Stats at level 50'), st.map((v,i)=>`${lab[i]} <b>${v}</b>${set.sp[i]?` <small>(${set.sp[i]} SP)</small>`:''}`).join(' · ')]);
  }
  if(spe!=null) rows.push([T('Velocidade','Speed'), T(`de ${spMin} (0 SP, neutra) até ${spMax} (32 SP e natureza +Spe), no nível 50`,`from ${spMin} (0 SP, neutral) to ${spMax} (32 SP and a +Spe nature), at level 50`)]);
  const box=h('div',{class:'setbox',onclick:(ev)=>{ if(ev.target===box) box.remove(); }}, h('div',{class:'in'},
    h('h3',{}, h('img',{src:sprite(m.species,'icon')}), prettySp(m.species)),
    h('div',{style:'font-size:12px;color:var(--muted)'}, side===(B&&B.me)?T('Seu Pokémon','Your Pokémon'):T('Pokémon do oponente',"Opponent's Pokémon"), set?T(' · set aberto (open team sheet)',' · open team sheet'):T(' · só o que foi revelado no replay',' · only what was revealed in the replay')),
    h('table',{html: rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}),
    h('div',{class:'crow'}, h('button',{class:'btn small',onclick:()=>box.remove()},T('Fechar','Close')))));
  document.body.append(box);
}

async function finish(){
  $('#turnlbl').textContent=T('Fim','End'); mus('resultado');
  if(B.desafio){
    const id=B.bt.id, s=B.score, t=B.total, old=prog['d'+id];
    const recorde = !old || s/t > old.s/old.t;
    if(recorde){ prog['d'+id]={s,t}; saveProg(); }
    const pct = t? s/t : 0;
    const nota = pct===1? T('**Perfeito!** Você jogou igual ao jogador do começo ao fim.','**Perfect!** You played exactly like the player from start to finish.') : pct>=0.75? T('Muito bom. Você leu quase todos os turnos.','Very good. You read almost every turn.') : pct>=0.5? T('Bom. Vale rever os turnos que você errou e tentar de novo.','Good. Review the turns you missed and try again.') : T('Essa é difícil. Jogue de novo com as dicas e depois volte ao desafio.','This one is tough. Play it again with hints, then come back to the challenge.');
    await say([{pose:pct>=0.5?'comemora':'ensina',t:T(`**Desafio concluído:** você acertou **${s} de ${t}** jogadas.\n\n${nota}${recorde&&old?'\n\nNovo recorde!':''}${!recorde?`\n\nSeu recorde nesta batalha continua ${old.s}/${old.t}.`:''}`,`**Challenge complete:** you got **${s} out of ${t}** plays right.\n\n${nota}${recorde&&old?'\n\nNew best score!':''}${!recorde?`\n\nYour best on this battle is still ${old.s}/${old.t}.`:''}`)}],{tone:pct>=0.5?'good':'',endLabel:T('Voltar para as batalhas','Back to the battles')});
    return home();
  }
  prog['b'+B.bt.id]=1; saveProg();
  await say(normPages(B.notes.fim||[T(`Fim da batalha! ${B.parsed.winner||''} venceu.`,`Battle over! ${B.parsed.winner||''} won.`)],'comemora'),{endLabel:T('Voltar para as batalhas','Back to the battles')});
  home();
}

window.addEventListener('load',()=>{ if(location.hash==='#aula0'){ history.replaceState(null,'',location.pathname+location.search); lesson(); } else home(); });
window.__sim={parseLog,expectedChoices};
})();
// Guarda o site no aparelho para funcionar sem internet (sw.js)
if('serviceWorker' in navigator)addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(r=>{const w=navigator.serviceWorker.controller||r.active;if(w)w.postMessage({tipo:'encher'});}).catch(()=>{});});
