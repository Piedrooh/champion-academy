/* Champion Academy — curso de VGC (Manual de VGC)
   Lê replays do Pokémon Showdown (protocolo de batalha) e os transforma em um tutorial turno a turno. */
(function(){
'use strict';
const D = window.DEX, BATTLES = window.BATTLES || [];
const AULA = window.AULA || {usos:{}, licao:[]};
const APP = 'Champion Academy';
const $ = (s, el=document) => el.querySelector(s);
const h = (tag, attrs={}, ...kids) => { const e=document.createElement(tag); for(const [k,v] of Object.entries(attrs||{})){ if(k==='class') e.className=v; else if(k==='html') e.innerHTML=v; else if(k.startsWith('on')) e.addEventListener(k.slice(2),v); else if(v!==false&&v!=null) e.setAttribute(k,v===true?'':v);} for(const c of kids.flat()){ if(c==null||c===false) continue; e.append(c.nodeType?c:document.createTextNode(c)); } return e; };
const sleep = ms => new Promise(r=>setTimeout(r,ms));

const TYPE_COLORS={Normal:'#9fa19f',Fire:'#e62829',Water:'#2980ef',Electric:'#e0b000',Grass:'#3fa129',Ice:'#3dcef3',Fighting:'#ff8000',Poison:'#9141cb',Ground:'#915121',Flying:'#81b9ef',Psychic:'#ef4179',Bug:'#91a119',Rock:'#afa981',Ghost:'#704170',Dragon:'#5060e1',Dark:'#50413f',Steel:'#60a1b8',Fairy:'#ef70ef',Stellar:'#40b5a5'};
const TYPE_PT={Normal:'Normal',Fire:'Fogo',Water:'Água',Electric:'Elétrico',Grass:'Planta',Ice:'Gelo',Fighting:'Lutador',Poison:'Veneno',Ground:'Terra',Flying:'Voador',Psychic:'Psíquico',Bug:'Inseto',Rock:'Pedra',Ghost:'Fantasma',Dragon:'Dragão',Dark:'Sombrio',Steel:'Aço',Fairy:'Fada'};
const CAT_PT={Physical:'Físico',Special:'Especial',Status:'Status'};
const STAT_PT={atk:'Ataque',def:'Defesa',spa:'Ataque Especial',spd:'Defesa Especial',spe:'Velocidade',accuracy:'Precisão',evasion:'Evasão'};
const STAT_AB={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe',accuracy:'Prec',evasion:'Eva'};
const STATUS_PT={brn:'QUE',par:'PAR',slp:'DOR',psn:'ENV',tox:'ENV',frz:'CON'};
const WEATHER={SunnyDay:['Sol forte','weather-sunnyday.jpg'],RainDance:['Chuva','weather-raindance.jpg'],Sandstorm:['Tempestade de areia','weather-sandstorm.png'],Snowscape:['Neve','weather-hail.png'],Hail:['Granizo','weather-hail.png'],DesolateLand:['Sol extremo','weather-sunnyday.jpg'],PrimordialSea:['Chuva forte','weather-raindance.jpg']};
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
function nm(st, ident, mySide){ const m=monAt(st,ident)||findMon(st,ident); const n=m? (m.mega? (spData(m.species)||{}).name||m.species : m.species) : nickOf(ident); const disp = displayName(m)||n; return sideOf(ident)===mySide? disp : disp+' adversário'; }
function prettySp(sp){ sp=sp.replace(/-Eternal$/,''); let r=sp.match(/^(.+)-Mega-([XY])$/); if(r) return `Mega ${r[1]} ${r[2]}`; r=sp.match(/^(.+)-Mega$/); if(r) return `Mega ${r[1]}`; return sp; }
function displayName(m){ if(!m) return ''; return prettySp(m.species); }
const fromOf = p => { const f=p.find(x=>x&&x.startsWith('[from]')); return f? f.slice(6).trim().replace(/^(item|ability|move): /,''): ''; };

/* ---------- UI global ---------- */
const app = $('#app');
let B = null; // batalha em andamento

const mus = k=>{ try{ if(window.Musica) window.Musica.tocar(k); }catch(e){} };
function home(){
  B=null; mus('titulo'); document.title=APP+' · VGC do zero';
  app.innerHTML='';
  const top = h('div',{class:'topbar'}, h('div',{class:'logo'}, h('span',{class:'ball'}), h('div',{}, h('div',{class:'brand',html:'Champion <span>Academy</span>'}), h('div',{class:'sub'},'VGC do zero no Pokémon Champions'))), h('div',{class:'sp'}), h('a',{class:'btn manual',href:'manual/'},'Manual Champions Academy VGC'));
  const hero = h('div',{class:'hero'}, h('img',{src:'piedro/saudacao.webp',alt:'Piedro'}), h('div',{class:'txt'},
    h('div',{class:'kick'},'Temporada Reg M-D · Duplas'),
    h('h1',{html:'Aprenda VGC <em>jogando batalhas reais</em>'}),
    h('p',{},'Comece pela Aula 0 se você nunca jogou a sério. Depois são cinco partidas de verdade, da mais simples até uma final de Mundial. Em cada turno você escolhe a jogada e o Piedro explica o porquê.'),
    h('div',{class:'crow',style:'justify-content:flex-start'}, h('button',{class:'btn lime big',onclick:()=>lesson()}, prog.aula?'Rever a Aula 0':'Começar pela Aula 0'), h('a',{class:'btn dark big',href:'manual/'},'Manual Champions Academy VGC'))
  ));
  const cards = h('div',{class:'cards'});
  cards.append(h('div',{class:'card aula'},
    h('span',{class:'lvl'}, 'Aula 0 · primeiros passos'),
    h('h3',{},'Como funciona uma batalha de VGC'),
    h('p',{},'Duplas, Team Preview, a ordem do turno, como ler um golpe, tipos e os golpes que todo time usa. Uns 5 minutos.'),
    h('div',{class:'mons'}, ...['Incineroar','Whimsicott','Charizard','Garchomp'].map(sp=>h('img',{src:sprite(sp,'icon'),alt:sp}))),
    h('div',{class:'foot'}, h('span',{class:'done'}, prog.aula? '✓ concluída':''), h('button',{class:'btn lime',onclick:()=>lesson()}, prog.aula?'Rever':'Começar'))
  ));
  BATTLES.forEach((b,i)=>{
    const parsed = parseLog(b.log);
    const me=b.lado||'p1', foe=me==='p1'?'p2':'p1';
    const icons = s => parsed.poke[s].map(sp=>h('img',{src:sprite(sp,'icon'),alt:sp,title:sp}));
    const done = prog['b'+b.id];
    cards.append(h('div',{class:'card'},
      h('span',{class:'lvl'}, i===0? 'Tutorial' : `Batalha ${i} · ${b.nivel}`),
      h('h3',{},b.titulo),
      h('p',{},b.resumo),
      h('div',{class:'mons'}, icons(me), h('span',{class:'vs'},'vs'), icons(foe)),
      h('div',{class:'foot'}, h('span',{class:'done'}, done? '✓ concluída':''), h('button',{class:'btn lime',onclick:()=>startBattle(i)}, done?'Jogar de novo':'Começar'))
    ));
  });
  const how = h('div',{class:'howto',html:`<h3>Como funciona</h3>
    <b>1.</b> Antes de cada batalha o Piedro apresenta o seu time, golpe por golpe.<br>
    <b>2.</b> No Team Preview você escolhe quem abre a partida.<br>
    <b>3.</b> A cada turno, leia o que o Piedro fala, escolha o golpe e o alvo de cada Pokémon e confirme. Se bater com o replay, o turno acontece. Se não, ele explica a diferença.<br>
    <b>4.</b> Esqueceu o que um golpe faz? Toque em <b>Meu time</b> no topo da batalha.`});
  const note = h('div',{class:'note',html:'Replays do Pokémon Showdown, com HP em porcentagem como aparece para quem assiste. Sprites e fundos do cliente do Pokémon Showdown. Explicações do Piedro com base no Manual de VGC (os capítulos aparecem em cada turno). Projeto de fã, sem ligação com a Nintendo, a The Pokémon Company ou a Game Freak.'});
  app.append(h('div',{class:'wrap'}, top, hero, h('h2',{class:'sec'},'Trilha'), cards, how, note));
}

/* ---------- Aula 0 ---------- */
function lousa(kind){
  const ty = t => `<span class="ty" style="background:${TYPE_COLORS[t]}">${TYPE_PT[t]}</span>`;
  const mvBtn = (mv, extra='') => { const d=D.moves[mv]||{}; return `<div class="mvdemo" style="background:${TYPE_COLORS[d.type]||'#777'}"><b>${mv}</b><small>${TYPE_PT[d.type]||''} · ${CAT_PT[d.cat]||''}${d.bp?` · poder ${d.bp}`:''}${d.pri?` · prior. ${d.pri>0?'+':''}${d.pri}`:''}</small>${extra}</div>`; };
  const ic = sp => `<img src="${sprite(sp,'icon')}" alt="${sp}">`;
  const fr = (sp,k) => `<img class="big" src="${sprite(sp,k)}" alt="${sp}">`;
  if(kind==='duplas') return `<div class="lz duplas"><div class="lado foe"><span class="lab">Oponente</span>${fr('Charizard','front')}${fr('Garchomp','front')}</div><div class="lado me"><span class="lab">Você</span>${fr('Incineroar','back')}${fr('Whimsicott','back')}</div><div class="lz-cap">2 contra 2 em campo · cada um leva 4 dos 6 do time</div></div>`;
  if(kind==='turno') return `<div class="lz steps"><div class="st"><span>1</span><b>Os dois escolhem</b><small>ao mesmo tempo, sem ver o outro</small></div><div class="arrow">›</div><div class="st"><span>2</span><b>Tudo acontece</b><small>trocas primeiro, depois os golpes</small></div><div class="arrow">›</div><div class="st"><span>3</span><b>Próximo turno</b><small>até alguém ficar sem Pokémon</small></div></div>`;
  if(kind==='ordem') return `<div class="lz ordem"><div class="row"><span class="pill">Trocas</span><small>antes de tudo</small></div><div class="row"><span class="pill">+4</span>${mvBtn('Protect')}</div><div class="row"><span class="pill">+3</span>${mvBtn('Fake Out')}</div><div class="row"><span class="pill">0</span><small>a maioria dos golpes: <b>mais rápido age antes</b></small></div><div class="row"><span class="pill">−7</span>${mvBtn('Trick Room')}</div></div>`;
  if(kind==='golpe') return `<div class="lz golpe">${mvBtn('Heat Wave')}<ul><li><b>Cor</b>: tipo Fogo</li><li><b>Especial</b>: usa Ataque Especial</li><li><b>Poder 95</b>: forte</li><li><b>Alvo</b>: os dois oponentes</li></ul><div class="mini">${mvBtn('Close Combat')}${mvBtn('Tailwind')}</div><div class="lz-cap">Close Combat é físico e muito forte · Tailwind é de status e não causa dano</div></div>`;
  if(kind==='tipos') return `<div class="lz tipos"><div class="row">${ty('Water')} <span class="x">em</span> ${ty('Fire')} <b class="sup">2x</b></div><div class="row">${ty('Fire')} <span class="x">em</span> ${ty('Grass')} <b class="sup">2x</b></div><div class="row">${ty('Fire')} <span class="x">em</span> ${ty('Water')} <b class="low">½</b></div><div class="row">${ty('Ground')} <span class="x">em</span> ${ty('Flying')} <b class="imm">0</b></div><div class="row">${ty('Fire')} <span class="x">usado por</span> ${ic('Charizard')} <b class="sup">+50%</b></div></div>`;
  if(kind==='comuns') return `<div class="lz comuns">${['Protect','Fake Out','Tailwind','Trick Room','Heat Wave','Rock Slide'].map(m=>mvBtn(m)).join('')}</div>`;
  if(kind==='extras') return `<div class="lz extras"><div class="cardx">${fr('Incineroar','front')}<b>Habilidade</b><small>Intimidate: ao entrar, baixa o Ataque dos dois oponentes</small></div><div class="cardx">${fr('Whimsicott','front')}<b>Item</b><small>Covert Cloak: ignora os efeitos extras dos golpes do oponente</small></div><div class="cardx">${fr('Charizard-Mega-Y','front')}<b>Mega Evolução</b><small>uma por batalha, antes dos golpes do turno</small></div></div>`;
  if(kind==='champions') return `<div class="lz champs"><div class="big"><span>50</span><small>nível de todos</small></div><div class="big"><span>4/6</span><small>leva 6, joga com 4</small></div><div class="big"><span>66</span><small>Stat Points (máx. 32 por atributo)</small></div><div class="big"><span>OTS</span><small>times abertos: golpes e itens à vista</small></div></div>`;
  return `<div class="lz vazio"><img src="piedro/lanca.webp" alt=""></div>`;
}
async function lesson(){
  B=null; mus('treino'); document.title='Aula 0 · '+APP; app.innerHTML='';
  const head = h('div',{class:'bt-head'}, h('button',{class:'btn ghost small',onclick:()=>home()},'← Início'), h('span',{class:'t'},'Aula 0 · Primeiros passos'), h('span',{class:'turn',id:'turnlbl'},'1/'+AULA.licao.length), h('span',{class:'sp'}));
  const board = h('div',{class:'lousa',id:'lousa'});
  app.append(h('div',{class:'wrap'}, head, h('div',{class:'stage'}, h('div',{}, board), h('div',{class:'side'}, piedroPanel()))));
  await say(AULA.licao.map(p=>({...p})),{endLabel:'Ir para as batalhas',onPage:(pg,i)=>{ $('#turnlbl').textContent=`${i+1}/${AULA.licao.length} · ${pg.titulo||''}`; board.innerHTML=`<div class="lz-t">${pg.titulo||''}</div>`+lousa(pg.vis); }});
  prog.aula=1; saveProg(); home();
}

/* ---------- conheça seu time ---------- */
const usoOf = mv => AULA.usos[mv] || '';
function alvoTxt(t){ return ({normal:'um alvo',any:'um alvo (qualquer um em campo)',adjacentFoe:'um oponente',allAdjacentFoes:'os dois oponentes',allAdjacent:'todo mundo em campo, inclusive o parceiro',self:'só quem usa',allySide:'o seu lado do campo',all:'o campo inteiro',adjacentAlly:'o parceiro',adjacentAllyOrSelf:'o parceiro ou quem usa',foeSide:'o lado do oponente'})[t]||'um alvo'; }
function moveCard(mv){
  const d=D.moves[mv];
  if(!d) return h('div',{class:'mvc'}, h('div',{class:'mvh',style:'background:#888'}, h('b',{},mv||'?')), h('p',{},'Golpe não revelado no replay.'));
  const forca = d.cat==='Status'? 'não causa dano' : d.bp>=120? 'muito forte' : d.bp>=90? 'forte' : d.bp>=70? 'médio' : d.bp>0? 'fraco' : 'poder variável';
  const tags = [CAT_PT[d.cat] + (d.cat==='Physical'?' (usa Ataque)':d.cat==='Special'?' (usa Atq. Especial)':''), d.cat!=='Status'&&d.bp? `poder ${d.bp} · ${forca}`: forca, `alvo: ${alvoTxt(d.target)}`];
  if(d.pri) tags.push(`prioridade ${d.pri>0?'+':''}${d.pri}`);
  if(d.acc!==true && d.acc<100) tags.push(`acerta ${d.acc}%`);
  return h('div',{class:'mvc'},
    h('div',{class:'mvh',style:`background:${TYPE_COLORS[d.type]||'#777'}`}, h('b',{},mv), h('span',{},TYPE_PT[d.type]||d.type)),
    h('p',{class:'uso'}, usoOf(mv) || d.desc),
    h('div',{class:'tags'}, tags.map(t=>h('span',{},t))),
    usoOf(mv) && d.desc? h('p',{class:'tec'}, 'Detalhe: '+d.desc) : null);
}
function teamTour(side, gate){
  return new Promise(res=>{
    const all = B.st.sides[side].team; let i=0;
    const ov = h('div',{class:'tour'}); const inn=h('div',{class:'in'}); ov.append(inn);
    const close=()=>{ ov.remove(); res(); };
    const draw=()=>{
      const m=all[i], d=spData(m.species)||{types:[],bs:{}}, set=B.parsed.sets[side][m.base];
      const mvs=movesOf(side,m); const ab = set&&set.ability, it = set&&set.item;
      inn.innerHTML='';
      inn.append(
        h('div',{class:'th'}, h('span',{class:'k'}, side===B.me? 'Seu time' : 'Time do oponente'), h('span',{class:'sp'}), h('button',{class:'x',onclick:close,title:'Fechar'},'×')),
        h('div',{class:'tabs'}, all.map((x,j)=>h('button',{class:j===i?'on':'',onclick:()=>{i=j;draw();}}, h('img',{src:sprite(x.species,'icon'),alt:''})))),
        h('div',{class:'mon'},
          h('img',{class:'art',src:sprite(m.species,'front'),alt:m.species}),
          h('div',{class:'id'}, h('h3',{},prettySp(m.species)), h('div',{class:'types',html:d.types.map(t=>`<span class="ty" style="background:${TYPE_COLORS[t]}">${TYPE_PT[t]||t}</span>`).join('')}),
            it? h('div',{class:'kv'}, h('b',{},'Item: '), it, h('small',{}, (D.items[it]||{}).desc||'')) : null,
            ab? h('div',{class:'kv'}, h('b',{},'Habilidade: '), ab, h('small',{}, (D.abilities[ab]||{}).desc||'')) : null)),
        h('div',{class:'mvgrid'}, (mvs.length? mvs : []).map(moveCard)),
        !mvs.length? h('p',{class:'tec'},'Nenhum golpe revelado no replay.') : '',
        h('div',{class:'crow'},
          h('button',{class:'btn ghost small dark',disabled:i===0,onclick:()=>{i--;draw();}},'Anterior'),
          i<all.length-1? h('button',{class:'btn small',onclick:()=>{plim();i++;draw();}},`Próximo: ${prettySp(all[i+1].species)}`) : null,
          (!gate || i===all.length-1)? h('button',{class:'btn lime small',onclick:close}, gate? 'Ir para o Team Preview' : 'Fechar') : null));
    };
    draw(); document.body.append(ov);
  });
}

/* ---------- batalha ---------- */
function startBattle(idx){
  const bt = BATTLES[idx]; const parsed = parseLog(bt.log);
  const me = bt.lado||'p1', foe = me==='p1'?'p2':'p1';
  B = {idx, bt, parsed, me, foe, st:newState(parsed), notes:bt.notas||{}, turnIdx:-1, logEl:null, busy:false};
  B.broughtMe = broughtOf(parsed, me);
  document.title = bt.titulo+' · '+APP;
  mus(['tutorial','arena','champions','champions2','champions','wcs'][idx]||'arena');
  buildBattleUI();
  runIntro();
}

function buildBattleUI(){
  app.innerHTML='';
  const bt=B.bt;
  const head = h('div',{class:'bt-head'},
    h('button',{class:'btn ghost small',onclick:()=>home()},'← Batalhas'),
    h('span',{class:'t'}, bt.titulo), h('span',{class:'turn',id:'turnlbl'},'Team Preview'), h('span',{class:'sp'}),
    h('div',{class:'settings'}, h('button',{class:'btn ghost small',onclick:()=>teamTour(B.me,false)},'Meu time'), h('button',{class:'btn ghost small',onclick:()=>teamTour(B.foe,false)},'Time do oponente'), h('button',{class:'btn ghost small',id:'spdbtn',onclick:toggleSpeed}, spdLabel()))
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
function spdLabel(){ return SPEED>=2? 'Animação: rápida' : SPEED<=0.6? 'Animação: lenta':'Animação: normal'; }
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
  hp.innerHTML = `<div class="nm">${displayName(m)}${m.mega?'<span class="mg">MEGA</span>':''}</div><div class="bar"><i class="${col}" style="width:${m.hp}%"></i></div><div class="row"><span>${m.hp}%</span><span class="tags">${m.status?`<span class="tag ${m.status}">${STATUS_PT[m.status]||m.status}</span>`:''}${boosts}${vols}</span></div>`;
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
const POSE_MOOD = {explica:'explicação',ensina:'dica',duvida:'pergunta',foco:'leitura do turno',comando:'sua vez',confiante:'análise',furia:'perigo',saudacao:'boas-vindas',comemora:'resultado',derrota:'resultado',mega:'mega evolução',lanca:'ataque'};
const TONE_MOOD = {good:'acertou',bad:'correção'};
function piedroPanel(){
  return h('div',{class:'piedro corpo',id:'piedro'},
    h('div',{class:'pfig'}, h('img',{id:'pimg',src:'piedro/saudacao.webp',alt:'Piedro'})),
    h('div',{class:'bubble'},
      h('div',{class:'phead'}, h('div',{class:'avatar',id:'pava'}, h('img',{id:'pface',src:'rosto/explica.webp',alt:''})),
        h('div',{}, h('span',{class:'who'},'Piedro'), h('span',{class:'mood',id:'pmood'},'boas-vindas'))),
      h('div',{class:'say',id:'say'}), h('div',{class:'nav',id:'pnav'})));
}
function setPose(pose, corpo){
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
      const sy=$('#say'); sy.innerHTML=md(pg.t); sy.scrollTop=0; sy.classList.remove('in'); void sy.offsetWidth; sy.classList.add('in');
      if(opts.onPage) opts.onPage(pg, i);
      if(estreito() && i>0){ const bx=$('#piedro'); if(bx && bx.getBoundingClientRect().top<0 && bx.scrollIntoView) bx.scrollIntoView({behavior:'smooth',block:'start'}); }
      const nav=$('#pnav'); nav.innerHTML='';
      const dots=h('span',{class:'pg',title:pages.length>1?`${i+1}/${pages.length}`:''});
      if(pages.length>1) for(let d=0; d<pages.length; d++) dots.append(h('i',{class:d===i?'on':''}));
      nav.append(dots);
      if(i>0) nav.append(h('button',{class:'btn ghost small',style:'background:#fff;color:var(--indigo)',onclick:()=>{plim();i--;show();}},'Voltar'));
      const last = i===pages.length-1;
      if(!(last && opts.noButtonAtEnd)) nav.append(h('button',{class:'btn small',onclick:()=>{ plim(); if(last){ nav.innerHTML=''; res(); } else { i++; show(); } }}, last? (opts.endLabel||'Continuar') : 'Próximo'));
      if(last && opts.noButtonAtEnd) res();
      if(opts.extra && last) opts.extra(nav);
    };
    show();
  });
}

/* ---------- registro ---------- */
function logLine(text, cls=''){ if(!text) return; const d=h('div',{class:cls,html:text}); B.logEl.append(d); B.logEl.scrollTop=B.logEl.scrollHeight; }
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
      if(old && old!==m && !old.fainted) logLine(s===me? `${displayName(old)}, volte!` : `${st.sides[s].name} recolheu ${displayName(old)}.`, s===me?'me':'foe');
      logLine(s===me? `Vai, <b>${displayName(m)}</b>!` : `${st.sides[s].name} enviou <b>${displayName(m)}</b>!`, s===me?'me':'foe');
      renderSlot(s+pos); renderTeams(); await wait(650); break; }
    case 'detailschange': case '-formechange': { const m=monAt(st,p[2]); if(m){ m.species=p[3].split(',')[0]; renderSlot(posOf(p[2])); renderTeams(); } break; }
    case '-mega': { const m=monAt(st,p[2]); if(m){ m.mega=true; m.item=p[4]; } logLine(`<b>${N(p[2])}</b> Mega Evoluiu!`, cl(p[2])); await banner('Mega Evolução!',800); renderSlot(posOf(p[2])); break; }
    case 'move': {
      const tgt = p[4]&&p[4].startsWith('p')? p[4]:null; const tags=p.slice(5); B.spread = tags.some(x=>x.startsWith('[spread]'));
      flash(posOf(p[2]),'act');
      let t=`<b>${N(p[2])}</b> usou <b>${p[3]}</b>`;
      if(tgt && posOf(tgt)!==posOf(p[2]) && !tags.some(x=>x.startsWith('[spread]'))) t+=` em ${N(tgt)}`;
      if(tags.some(x=>x.startsWith('[spread]'))) t+=' (golpe em área)';
      logLine(t+'!', cl(p[2]));
      if(tags.some(x=>x==='[miss]')) logLine('Mas errou!','sys');
      await wait(700); break; }
    case '-damage': {
      const m=monAt(st,p[2])||findMon(st,p[2]); const old=m.hp; const nhp=parseHP(p[3]); m.hp=nhp; const s=statusOf(p[3]); if(s) m.status=s;
      const diff=old-nhp; flash(posOf(p[2]),'hit'); renderSlot(posOf(p[2]));
      if(diff>0) floatTxt(posOf(p[2]),`-${diff}%`);
      let why='';
      if(from){ const f=from.replace('Recoil','recuo'); why = /^(psn|tox)$/.test(f)?' (veneno)': f==='brn'?' (queimadura)': f==='Sandstorm'?' (tempestade de areia)' : ` (${f})`; }
      logLine(`${N(p[2])} perdeu ${diff}% do HP${why}. <span class="sys">[${nhp}%]</span>`, 'sys');
      await wait(650); break; }
    case '-heal': { const m=monAt(st,p[2])||findMon(st,p[2]); const old=m.hp; m.hp=parseHP(p[3]); renderSlot(posOf(p[2])); if(m.hp>old) floatTxt(posOf(p[2]),`+${m.hp-old}%`,true); logLine(`${N(p[2])} recuperou HP${from?` (${from})`:''}. <span class="sys">[${m.hp}%]</span>`,'sys'); await wait(500); break; }
    case '-sethp': { const m=monAt(st,p[2]); if(m){ m.hp=parseHP(p[3]); renderSlot(posOf(p[2])); } break; }
    case 'faint': { const m=monAt(st,p[2]); if(m){ m.fainted=true; m.hp=0; } const s=$('#s-'+keyOf(posOf(p[2]))); s.classList.add('faint'); logLine(`<b>${N(p[2])}</b> desmaiou!`, cl(p[2])); renderTeams(); await wait(800); $('#h-'+keyOf(posOf(p[2]))).classList.add('hidden'); break; }
    case '-supereffective': logLine(B.spread? `É super efetivo em ${N(p[2])}!` : 'É super efetivo!','sys'); break;
    case '-resisted': logLine(B.spread? `Não é muito efetivo em ${N(p[2])}...` : 'Não é muito efetivo...','sys'); break;
    case '-crit': logLine('Acerto crítico!','sys'); await banner('Crítico!',600); break;
    case '-immune': logLine(`Não afeta ${N(p[2])}...${from?` (${from})`:''}`,'sys'); await wait(400); break;
    case '-miss': logLine(`${N(p[3]||p[2])} desviou do ataque!`,'sys'); await wait(400); break;
    case '-fail': logLine(`Mas falhou!${p[3]?` (${p[3].replace('move: ','')})`:''}`,'sys'); await wait(400); break;
    case '-notarget': logLine('Mas não havia alvo...','sys'); break;
    case '-status': { const m=monAt(st,p[2]); if(m){ m.status=p[3]; renderSlot(posOf(p[2])); } const S={brn:'foi queimado',par:'foi paralisado',slp:'adormeceu',psn:'foi envenenado',tox:'foi gravemente envenenado',frz:'congelou'}; logLine(`${N(p[2])} ${S[p[3]]||p[3]}!${from?` (${from})`:''}`,'sys'); await wait(500); break; }
    case '-curestatus': { const m=monAt(st,p[2])||findMon(st,p[2]); if(m){ m.status=''; renderSlot(posOf(p[2])); } logLine(`${N(p[2])} se curou do status.`,'sys'); break; }
    case '-boost': case '-unboost': { const m=monAt(st,p[2]); const n=+p[4]*(cmd==='-boost'?1:-1); if(m){ m.boosts[p[3]]=Math.max(-6,Math.min(6,(m.boosts[p[3]]||0)+n)); renderSlot(posOf(p[2])); }
      logLine(`${STAT_PT[p[3]]||p[3]} de ${N(p[2])} ${n>0?'subiu':'caiu'}${Math.abs(n)>1?` ${Math.abs(n)} estágios`:''}!${from?` (${from})`:''}`,'sys'); await wait(350); break; }
    case '-setboost': { const m=monAt(st,p[2]); if(m){ m.boosts[p[3]]=+p[4]; renderSlot(posOf(p[2])); } logLine(`${STAT_PT[p[3]]||p[3]} de ${N(p[2])} foi ao máximo!`,'sys'); break; }
    case '-clearboost': case '-clearallboost': case '-clearnegativeboost': { const ms = cmd==='-clearallboost'? Object.values(st.sides).flatMap(s=>Object.values(s.active)).filter(Boolean) : [monAt(st,p[2])]; for(const m of ms){ if(!m) continue; if(cmd==='-clearnegativeboost'){ for(const k in m.boosts) if(m.boosts[k]<0) delete m.boosts[k]; } else m.boosts={}; } renderAll(); logLine(cmd==='-clearnegativeboost'? `As quedas de status de ${N(p[2])} foram desfeitas${from?` (${from})`:''}.` : 'As mudanças de status foram zeradas.','sys'); break; }
    case '-weather': {
      if(p[2]==='none'){ st.field.weather=null; logLine('O clima voltou ao normal.','sys'); }
      else if(p.includes('[upkeep]')){ logLine(`${(WEATHER[p[2]]||[p[2]])[0]} continua.`,'sys'); }
      else { st.field.weather=p[2]; logLine(`${(WEATHER[p[2]]||[p[2]])[0]} começou!${from?` (${from})`:''}`,'sys'); await banner((WEATHER[p[2]]||[p[2]])[0],700); }
      renderField(); break; }
    case '-fieldstart': { const f=p[2].replace('move: ',''); if(f==='Trick Room'){ st.field.trickroom=true; logLine('As dimensões foram distorcidas: <b>Trick Room</b>! Os mais lentos agem primeiro.','sys'); await banner('Trick Room',800); } else if(/Terrain/.test(f)){ st.field.terrain=f; logLine(`<b>${f}</b> cobriu o campo!${from?` (${from})`:''}`,'sys'); await banner(f,700); } else logLine(`${f} começou!`,'sys'); renderField(); break; }
    case '-fieldend': { const f=p[2].replace('move: ',''); if(f==='Trick Room'){ st.field.trickroom=false; logLine('As dimensões voltaram ao normal (fim do Trick Room).','sys'); } else if(/Terrain/.test(f)){ st.field.terrain=null; logLine(`O ${f} acabou.`,'sys'); } renderField(); break; }
    case '-sidestart': { const s=p[2].slice(0,2), c=p[3].replace('move: ',''); st.sideCond[s][c]={}; logLine(`<b>${c}</b> ativado do lado de ${st.sides[s].name}!`, s===me?'me':'foe'); renderField(); if(c==='Tailwind') await banner('Tailwind!',700); break; }
    case '-sideend': { const s=p[2].slice(0,2), c=p[3].replace('move: ',''); delete st.sideCond[s][c]; logLine(`${c} acabou do lado de ${st.sides[s].name}.`,'sys'); renderField(); break; }
    case '-singleturn': { const c=p[3].replace('move: ',''); const T={Protect:'se protegeu!','Follow Me':'virou o centro das atenções (Follow Me)!','Rage Powder':'virou o centro das atenções (Rage Powder)!','Helping Hand':'está pronto para ajudar o parceiro (Helping Hand)!','Detect':'se protegeu!'}; logLine(`${N(p[2])} ${T[c]||c}`,'sys'); break; }
    case '-activate': { const c=p[3].replace(/^(move|ability|item): /,''); const T={Protect:`${N(p[2])} se protegeu do ataque!`,Detect:`${N(p[2])} se protegeu do ataque!`,Feint:`A proteção de ${N(p[2])} foi quebrada pelo Feint!`,'Quick Guard':`${N(p[2])} foi protegido pelo Quick Guard!`,'Wide Guard':`${N(p[2])} foi protegido pelo Wide Guard!`,'Focus Sash':`${N(p[2])} aguentou com a Focus Sash!`,Confusion:`${N(p[2])} está confuso!`}; logLine(T[c]||`${N(p[2])}: ${c}`,'sys'); await wait(350); break; }
    case '-enditem': { const m=monAt(st,p[2])||findMon(st,p[2]); if(m) m.item=null; const it=p[3]; if(p.includes('[eat]')) logLine(`${N(p[2])} comeu a ${it}.`,'sys'); else if(it==='Focus Sash') logLine(`${N(p[2])} aguentou com a <b>Focus Sash</b>!`,'sys'); else if(/Knock Off/.test(from)) logLine(`${N(p[2])} perdeu a ${it} (Knock Off).`,'sys'); else logLine(`${N(p[2])} usou a ${it}.`,'sys'); await wait(350); break; }
    case '-item': { const m=monAt(st,p[2]); if(m) m.item=p[3]; logLine(`${N(p[2])} agora segura ${p[3]}${from?` (${from})`:''}.`,'sys'); break; }
    case '-ability': { const ab=p[3]; logLine(`Habilidade <b>${ab}</b> de ${N(p[2])}!`,'sys'); await wait(350); break; }
    case 'cant': { const why=p[3]; const T={flinch:'recuou e não se moveu! (Fake Out / flinch)',slp:'está dormindo.',par:'está paralisado e não conseguiu se mover!',frz:'está congelado!',recharge:'precisa recarregar.',Taunt:'não pode usar golpes de status por causa do Taunt.'}; logLine(`${N(p[2])} ${T[why]||'não conseguiu agir ('+why+').'}`,'sys'); flash(posOf(p[2]),'hit'); await wait(500); break; }
    case '-start': { const m=monAt(st,p[2]); const c=p[3].replace(/^(move|ability|item): /,''); const S={confusion:'ficou confuso!',Encore:'recebeu um Encore e vai repetir o golpe!',Taunt:'caiu no Taunt!',Substitute:'criou um Substitute!','perish3':'vai desmaiar em 3 turnos (Perish Song)!'}; if(m && /Encore|Taunt|Substitute|confusion|Disable|Yawn|perish/.test(c)){ m.vol[c==='confusion'?'confuso':c]=1; renderSlot(posOf(p[2])); } logLine(`${N(p[2])} ${S[c]||c}`,'sys'); await wait(350); break; }
    case '-end': { const m=monAt(st,p[2]); const c=p[3].replace(/^(move|ability|item): /,''); if(m){ delete m.vol[c==='confusion'?'confuso':c]; renderSlot(posOf(p[2])); } if(!/Protosynthesis|Quark Drive/.test(c)) logLine(`${N(p[2])}: fim de ${c}.`,'sys'); break; }
    case '-transform': logLine(`${N(p[2])} se transformou!`,'sys'); break;
    case '-prepare': logLine(`${N(p[2])} está se preparando para ${p[3]}!`,'sys'); break;
    case '-hitcount': logLine(`Acertou ${p[3]} vez(es)!`,'sys'); break;
    case '-ohko': logLine('Nocaute em um golpe!','sys'); break;
    case '-center': case '-anim': case '-hint': case 't:': case 'j': case 'l': case 'c': case 'raw': case 'html': case 'uhtml': case 'inactive': case 'inactiveoff': case 'gametype': case 'gen': case 'tier': case 'rule': case 'player': case 'poke': case 'clearpoke': case 'teampreview': case 'teamsize': case 'start': case 'showteam': case 'rated': case 'timer': case '': break;
    case 'win': logLine(`<b>${p[2]}</b> venceu a batalha!`,'tn'); await banner(`${p[2]} venceu!`,1400); break;
    case '-message': logLine(p[2],'sys'); break;
    default: break;
  }
}
const estreito = ()=> window.innerWidth<=820;
function verCampo(){ if(!estreito()) return; const f=$('#field'); if(f && f.getBoundingClientRect && f.getBoundingClientRect().top<-20 && f.scrollIntoView) f.scrollIntoView({behavior:'smooth',block:'start'}); }
async function play(lines){ verCampo(); for(const l of lines) await apply(l); renderAll(); }

/* ---------- fluxo ---------- */
const REF = () => (B && B.bt.ref) || 'No replay';
async function runIntro(){
  const n=B.notes, bt=B.bt, P=B.parsed;
  // Team preview
  $('#turnlbl').textContent='Team Preview';
  for(const s of ['p1','p2']) for(const m of B.st.sides[s].team) m.seen=true;
  renderTeams();
  await say(normPages(n.intro,'saudacao'),{endLabel:'Conhecer o meu time'});
  say([{pose:'ensina',t:`Antes de escolher quem abre, conheça o seu time. Passe pelos ${B.st.sides[B.me].team.length} Pokémon e leia **para que serve cada golpe**.\n\nDurante a batalha você pode rever tudo em \`Meu time\`, lá em cima.`}],{noButtonAtEnd:true});
  await teamTour(B.me, true);
  await teamPreview();
  // começo: entradas
  B.st.sides[B.me].team.forEach(m=>m.seen=false); B.st.sides[B.foe].team.forEach(m=>m.seen=false);
  renderTeams();
  logLine('Começo da batalha','tn');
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
      const info = (side,m)=>{ const b=h('span',{class:'info',title:'Ver golpes e status',role:'button'},'i'); b.addEventListener('click',ev=>{ ev.stopPropagation(); showSet(side,m); }); return b; };
      const mine = h('div',{class:'grid'}, B.st.sides[me].team.map(m=>{ const i=sel.indexOf(m.base); return h('button',{class:'pv'+(i>=0?' sel':'')+(hint&&leads.includes(m.base)?' hint':''),onclick:()=>{ if(i>=0) sel.splice(i,1); else if(sel.length<2) sel.push(m.base); draw(hint);} }, i>=0?h('span',{class:'n'},String(i+1)):null, info(me,m), h('img',{src:sprite(m.species,'icon')}), prettySp(m.species)); }));
      const theirs = h('div',{class:'grid'}, B.st.sides[foe].team.map(m=>h('button',{class:'pv foe',onclick:()=>showSet(foe,m)}, info(foe,m), h('img',{src:sprite(m.species,'icon')}), prettySp(m.species))));
      ctrl.append(h('h4',{},'Team Preview · escolha os 2 que abrem a partida'),
        h('div',{class:'preview'}, h('div',{class:'col'}, h('h5',{},`Seu time (${B.st.sides[me].name})`), mine), h('div',{class:'col'}, h('h5',{},`Oponente (${B.st.sides[foe].name})`), theirs)),
        h('div',{class:'sum',html: `Toque nos dois Pokémon que você quer colocar em campo primeiro. Toque no <b>i</b> de qualquer Pokémon (seu ou do oponente) para ver golpes, item e status.`}),
        h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>draw(true)},'Dica'), h('button',{class:'btn lime',disabled:sel.length!==2,onclick:check},'Confirmar abertura')));
    };
    const check=async()=>{
      const ok = sel.length===2 && sel.every(x=>leads.includes(x));
      if(ok){
        ctrl.classList.add('hidden');
        const back=[...brought].filter(x=>!leads.includes(x));
        const extra = back.length? `\n\nNo banco, ele trouxe ${back.map(b=>'**'+b+'**').join(' e ')}${back.length<2?' (o quarto Pokémon nunca entrou em campo, então não sabemos qual foi)':''}.`:'';
        await say(normPages(n.previewCerto? n.previewCerto.map((x,i,a)=> i===a.length-1 && typeof x==='string'? x+extra : x) : [`Isso! O jogador abriu com **${leads.join('** e **')}**.${extra}`],'comemora'),{tone:'good',endLabel:'Começar a batalha'});
        res();
      } else {
        const alt = sel.find(x=>!leads.includes(x) && n.previewPor && n.previewPor[x]);
        if(alt){ await say(normPages(n.previewPor[alt],'duvida'),{tone:'bad',endLabel:'Escolher de novo'}); sel=[]; draw(true); return; }
        await say(normPages(n.previewErro||[`${REF()}, a abertura foi **${leads.join('** e **')}**. Pense no que eles fazem logo no turno 1 contra o que o oponente pode trazer. Tente de novo ou toque em Dica.`],'duvida'),{tone:'bad',endLabel:'Tentar de novo'});
        sel=[]; draw(false);
      }
    };
    draw(!!(n.previewGuiado ?? n.guiado));
    await say(normPages(n.preview,'explica'),{noButtonAtEnd:true});
  });
}

async function nextTurn(){
  const P=B.parsed;
  if(B.turnIdx>=P.turns.length){ return finish(); }
  const T=P.turns[B.turnIdx]; B.st.turn=T.n;
  $('#turnlbl').textContent='Turno '+T.n;
  logLine('Turno '+T.n,'tn');
  const tn = (B.notes.turnos||{})[T.n] || {};
  const active={}; for(const x of ['a','b']){ const m=B.st.sides[B.me].active[x]; if(m && !m.fainted) active[B.me+x]=m; }
  const exp = Object.assign(expectedChoices(T, B.me, active), tn.esperado||{});
  const auto = Object.entries(exp).every(([,e])=>e.kind==='locked');
  // falas antes do turno
  const before = normPages(tn.antes,'explica');
  if(!Object.keys(active).length || auto){ await say(before); }
  else { say(before.length?before:[{t:`Turno ${T.n}. Escolha as ações e confirme.`,pose:'foco'}],{noButtonAtEnd:true}); await decide(T, exp, active, tn); }
  // resolução
  $('#ctrl').classList.add('hidden');
  await play(T.main);
  const cut = T.post.findIndex(l=>/^\|(switch|drag|replace)\|/.test(l));
  const pre = cut<0? T.post : T.post.slice(0,cut), rest = cut<0? [] : T.post.slice(cut);
  await play(pre);
  await say(normPages(tn.depois,'ensina'),{endLabel: B.turnIdx+1<P.turns.length? (rest.length?'Continuar':'Próximo turno'):'Ver o fim'});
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
      ctrl.append(h('h4',{},'Quem entra no lugar?'), h('div',{class:'sw'}, opts.map(m=>h('button',{class:hint&&m.base===target?'hint':'',onclick:()=>pick(m)}, h('img',{src:sprite(m.species,'icon')}), displayName(m)))), h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>draw(true)},'Dica')));
    };
    const pick=async(m)=>{
      if(m.base===target){ ctrl.classList.add('hidden'); await say(normPages(tn.trocaCerta||[`Isso, entra **${displayName(m)}**.`],'comemora'),{tone:'good'}); res(); }
      else { await say(normPages(tn.trocaErro||[`${REF()}, entrou **${target}**. Pense em quem aguenta melhor o que o oponente tem em campo agora.`],'duvida'),{tone:'bad',endLabel:'Tentar de novo'}); draw(false); }
    };
    draw(false);
    say(normPages(tn.troca||[{t:'Um Pokémon seu caiu. Escolha quem entra no lugar dele.',pose:'foco'}]),{noButtonAtEnd:true});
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
    const choice={}; let step=0, hint=!!B.notes.guiado || !!tn.guiado, tries=0;
    const side=B.st.sides[B.me];
    const bench = () => side.team.filter(m=>!m.fainted && !Object.values(side.active).includes(m) && B.broughtMe.has(m.base));
    const draw=()=>{
      ctrl.innerHTML=''; clearPick();
      if(step>=order.length) return drawSummary();
      const k=order[step], m=active[k], e=exp[k]; const c=choice[k]||(choice[k]={});
      const mvs=movesOf(B.me,m);
      ctrl.append(h('h4',{}, h('img',{src:sprite(m.species,'icon')}), `Turno ${T.n} · o que ${displayName(m)} vai fazer?`));
      if(c.move && !c.target && needsTarget(c.move)) return drawTarget(k,m,c);
      const grid=h('div',{class:'moves'});
      for(let i=0;i<4;i++){
        const mv=mvs[i]; const d=mv&&D.moves[mv];
        if(!mv){ grid.append(h('button',{class:'mv',disabled:true,style:'background:#bbb'},'—',h('small',{},'golpe não revelado'))); continue; }
        const col=d?TYPE_COLORS[d.type]:'#777';
        const info = d? `${TYPE_PT[d.type]||d.type} · ${CAT_PT[d.cat]}${d.bp?` · ${d.bp}`:''}${d.pri?` · prior. ${d.pri>0?'+':''}${d.pri}`:''}` : '';
        const b=h('button',{class:'mv'+(c.move===mv?' sel':'')+(hint&&e.kind==='move'&&e.move===mv?' hint':''),style:`background:${col}`,title:d?d.desc:'',onclick:()=>{ c.kind='move'; c.move=mv; c.target=null; c.species=null; if(!needsTarget(mv)){ step++; } draw(); }}, mv, h('small',{},info));
        grid.append(b);
      }
      if(canMega(B.me,m)) ctrl.append(h('button',{class:'mega'+(c.mega?' on':'')+(hint&&e.mega&&!c.mega?' hint':''),onclick:()=>{ c.mega=!c.mega; for(const kk of order) if(kk!==k && choice[kk]) choice[kk].mega=false; draw(); }}, c.mega?'✓ Mega Evoluir':'Mega Evoluir'));
      ctrl.append(grid);
      const openHelp = prog.mvhelp!=null? !!prog.mvhelp : B.idx<=1;
      const help = h('details',{class:'mvhelp',open:openHelp}, h('summary',{},'O que cada golpe faz'), h('div',{}, mvs.filter(Boolean).map(mv=>{ const d=D.moves[mv]; return h('div',{class:'hl'}, h('b',{style:`color:${d?TYPE_COLORS[d.type]:'#555'}`},mv), ' ', usoOf(mv)||(d&&d.desc)||''); })));
      help.addEventListener('toggle',()=>{ prog.mvhelp=help.open?1:0; saveProg(); });
      ctrl.append(help);
      const bn=bench();
      ctrl.append(h('div',{class:'sw'}, h('span',{class:'lab'},'Trocar:'), bn.length? bn.map(x=>h('button',{class:(hint&&e.kind==='switch'&&baseOf(e.species)===x.base?'hint':'')+(c.species===x.species?' sel':''),disabled:Object.values(choice).some(cc=>cc!==c&&cc.kind==='switch'&&cc.species===x.species),onclick:()=>{ c.kind='switch'; c.species=x.species; c.move=null; c.target=null; step++; draw(); }}, h('img',{src:sprite(x.species,'icon')}), displayName(x))) : h('span',{class:'lab'},'ninguém no banco')));
      ctrl.append(h('div',{class:'crow'}, step>0? h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ step--; const kk=order[step]; choice[kk]={}; draw(); }},'Voltar'):null, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ hint=true; draw(); }},'Dica')));
    };
    const drawTarget=(k,m,c)=>{
      const e=exp[k]; const kind=needsTarget(c.move);
      ctrl.append(h('div',{class:'sum',html:`<b>${c.move}</b> em quem? Toque no alvo aqui ou direto no campo.`}));
      const tg=h('div',{class:'tg'});
      const opts=[]; for(const x of ['a','b']){ const fm=B.st.sides[B.foe].active[x]; if(fm && !fm.fainted) opts.push([B.foe+x,fm,true]); }
      if(kind!=='foe'){ for(const x of ['a','b']){ const am=side.active[x]; if(am && !am.fainted && B.me+x!==k) opts.push([B.me+x,am,false]); } }
      for(const [pos,tm,isFoe] of opts){
        const b=h('button',{class:(isFoe?'foe':'')+(hint&&e.target===pos?' hint':''),onclick:()=>{ c.target=pos; step++; draw(); }}, h('img',{src:sprite(tm.species,'icon')}), (isFoe?'':'Aliado: ')+displayName(tm));
        tg.append(b);
        const slot=$('#s-'+keyOf(pos)); slot.classList.add('pick'); if(hint&&e.target===pos) slot.classList.add('glow');
        slot._pick=()=>{ c.target=pos; step++; draw(); };
      }
      ctrl.append(tg, h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ c.move=null; draw(); }},'Voltar'), h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ hint=true; draw(); }},'Dica')));
    };
    const desc=(k)=>{ const c=choice[k]; const m=active[k]; if(!c||!c.kind) return ''; if(c.kind==='switch') return `<b>${displayName(m)}</b> troca para <b>${c.species}</b>`; const t=c.target? ` em ${c.target.slice(0,2)===B.foe?'':'aliado '}${displayName(B.st.sides[c.target.slice(0,2)].active[c.target[2]])}`:''; return `<b>${displayName(m)}</b>${c.mega?' Mega Evolui e':''} usa <b>${c.move}</b>${t}`; };
    const drawSummary=()=>{
      ctrl.append(h('h4',{},`Turno ${T.n} · confira a sua jogada`), h('div',{class:'sum',html: order.map(desc).join('<br>')}),
        h('div',{class:'crow'}, h('button',{class:'btn ghost small',style:'background:var(--lav);color:var(--indigo)',onclick:()=>{ for(const k of order) choice[k]={}; step=0; draw(); }},'Refazer'), h('button',{class:'btn lime',onclick:grade},'Confirmar')));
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
      if(!wrong.length){
        tries=0; ctrl.classList.add('hidden');
        const tgtNote = order.map(k=>{ const e=exp[k],c=choice[k]; if(e.kind==='move'&&e.target&&c.target&&e.target!==c.target&&!e.spread){ const tm=B.st.sides[e.target.slice(0,2)].active[e.target[2]]; return `${REF()}: ${displayName(active[k])} mirou em **${displayName(tm)}**.`; } return ''; }).filter(Boolean).join(' ');
        const pages = normPages(tn.certo||[`Isso! Foi exatamente o que o jogador fez.`],'comemora');
        if(tgtNote){ pages[pages.length-1]={...pages[pages.length-1], t:pages[pages.length-1].t+'\n\n'+tgtNote}; }
        await say(pages,{tone:'good',endLabel:'Ver o turno'});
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
            if(e.kind==='switch') txt=`${REF()}: **${displayName(m)}** saiu de campo e entrou **${e.species}**.`;
            else if(e.kind==='move') txt=`${REF()}: **${displayName(m)}**${e.mega?' Mega Evoluiu e':''} usou **${e.move}**.`;
            else txt=`${REF()}: **${displayName(m)}** Mega Evoluiu neste turno.`;
            txt += tries>1? ' Toque em `Dica` para ver os botões certos piscando.' : ' Releia o que eu disse antes do turno e tente de novo.';
          }
          if(e.kind==='move' && !!c.mega!==!!e.mega && c.move===e.move) txt = e.mega? `O golpe está certo, mas faltou tocar em \`Mega Evoluir\`. A Mega Evolução acontece antes dos golpes, e o Pokémon já age com os status novos.` : `O golpe está certo, mas o jogador não Mega Evoluiu esse Pokémon agora.`;
          pages.push({t:txt,pose:'duvida'});
        }
        const again = await new Promise(r2=>{ say(pages,{tone:'bad',endLabel:'Tentar de novo',extra:(nav)=>{ nav.prepend(h('button',{class:'btn ghost small',style:'background:#fff;color:var(--indigo)',onclick:()=>{ r2('hint'); }},'Mostrar a jogada')); }}).then(()=>r2('again')); });
        for(const k of order) choice[k]={}; step=0; if(again==='hint') hint=true;
        say(normPages(tn.antes,'explica').length? normPages(tn.antes,'explica'):[{t:'Escolha de novo.',pose:'foco'}],{noButtonAtEnd:true});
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
  rows.push(['Tipos', d.types.map(t=>`<span class="ty" style="background:${TYPE_COLORS[t]}">${TYPE_PT[t]||t}</span>`).join('')]);
  const dsc=(t,n)=>{ const x=D[t][n]; return x&&x.desc? `<br><small>${x.desc}</small>`:''; };
  const NAT={Adamant:'Adamant (+Ataque, -Atq. Especial)',Modest:'Modest (+Atq. Especial, -Ataque)',Jolly:'Jolly (+Velocidade, -Atq. Especial)',Timid:'Timid (+Velocidade, -Ataque)',Careful:'Careful (+Def. Especial, -Atq. Especial)',Bold:'Bold (+Defesa, -Ataque)',Calm:'Calm (+Def. Especial, -Ataque)',Impish:'Impish (+Defesa, -Atq. Especial)',Brave:'Brave (+Ataque, -Velocidade)',Quiet:'Quiet (+Atq. Especial, -Velocidade)',Relaxed:'Relaxed (+Defesa, -Velocidade)',Sassy:'Sassy (+Def. Especial, -Velocidade)'};
  if(set){ rows.push(['Item', (set.item||'—')+dsc('items',set.item)]); const ab = (m.mega && d.abilities && d.abilities[0]) || set.ability; rows.push(['Habilidade', (ab||'—')+dsc('abilities',ab)]); if(set.nature) rows.push(['Natureza',NAT[set.nature]||set.nature]); }
  else if(m.item) rows.push(['Item', m.item]);
  rows.push(['Golpes', '<div class="mvl">'+(mvs.length? mvs.map(mv=>{ const md=D.moves[mv]; return `<div><span class="ty" style="background:${md?TYPE_COLORS[md.type]:'#888'}">${md?TYPE_PT[md.type]||md.type:'?'}</span> <b>${mv}</b>${md&&md.bp?` · ${md.bp} de poder`:''}${md&&md.pri?` · prioridade ${md.pri>0?'+':''}${md.pri}`:''}${usoOf(mv)?`<br>${usoOf(mv)}`:''}<br><small>${md?md.desc:''}</small></div>`; }).join('') : '<i>nenhum revelado ainda</i>')+'</div>']);
  rows.push(['Status base', d.bs.hp!=null? `HP ${d.bs.hp} · Atk ${d.bs.atk} · Def ${d.bs.def} · SpA ${d.bs.spa} · SpD ${d.bs.spd} · Spe ${d.bs.spe}`:'']);
  if(set && set.sp && d.bs.hp!=null){
    const K=['hp','atk','def','spa','spd','spe'], NM={Adamant:['atk','spa'],Modest:['spa','atk'],Jolly:['spe','spa'],Timid:['spe','atk'],Careful:['spd','spa'],Bold:['def','atk'],Calm:['spd','atk'],Impish:['def','spa'],Brave:['atk','spe'],Quiet:['spa','spe'],Relaxed:['def','spe'],Sassy:['spd','spe'],Hasty:['spe','def'],Naive:['spe','spd'],Lonely:['atk','def'],Mild:['spa','def'],Rash:['spa','spd'],Naughty:['atk','spd'],Lax:['def','spd'],Gentle:['spd','def']}[set.nature]||[];
    const st=K.map((k,i)=>{ const b=d.bs[k]; if(k==='hp') return b+75+set.sp[i]; let v=b+20+set.sp[i]; if(NM[0]===k) v=Math.floor(v*1.1); if(NM[1]===k) v=Math.floor(v*0.9); return v; });
    const lab=['HP','Atk','Def','SpA','SpD','Spe'];
    rows.push(['Status no nível 50', st.map((v,i)=>`${lab[i]} <b>${v}</b>${set.sp[i]?` <small>(${set.sp[i]} SP)</small>`:''}`).join(' · ')]);
  }
  if(spe!=null) rows.push(['Velocidade', `de ${spMin} (0 SP, neutra) até ${spMax} (32 SP e natureza +Spe), no nível 50`]);
  const box=h('div',{class:'setbox',onclick:(ev)=>{ if(ev.target===box) box.remove(); }}, h('div',{class:'in'},
    h('h3',{}, h('img',{src:sprite(m.species,'icon')}), prettySp(m.species)),
    h('div',{style:'font-size:12px;color:var(--muted)'}, side===(B&&B.me)?'Seu Pokémon':'Pokémon do oponente', set?' · set aberto (open team sheet)':' · só o que foi revelado no replay'),
    h('table',{html: rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}),
    h('div',{class:'crow'}, h('button',{class:'btn small',onclick:()=>box.remove()},'Fechar'))));
  document.body.append(box);
}

async function finish(){
  $('#turnlbl').textContent='Fim'; mus('resultado');
  prog['b'+B.bt.id]=1; saveProg();
  await say(normPages(B.notes.fim||[`Fim da batalha! ${B.parsed.winner||''} venceu.`],'comemora'),{endLabel:'Voltar para as batalhas'});
  home();
}

window.addEventListener('load',()=>{ home(); });
window.__sim={parseLog,expectedChoices};
})();
