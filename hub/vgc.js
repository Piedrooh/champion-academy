// Motor comum do Montador, do Raio-X e do Treino: tipos, velocidade, dano, papéis e montagem de times.
// Usa a calculadora da Smogon (window.calc), data/especies.json e data/meta.json.
(function(root){
const V={};
const TYPES=['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground','Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'];
V.TYPES=TYPES;
const toID=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
V.toID=toID;
let C,G,E,M,T;
V.init=(o)=>{C=o.calc;G=C.Generations.get(0);E=o.E;M=o.M;T=o.T||null;V.gen=G;V.E=E;V.M=M;V.T=T;return V;};

// ---------- espécies e sets ----------
V.spOf=n=>E.especies[toID(n)];
const MO=new Map();V.metaOf=n=>{if(MO.has(n))return MO.get(n);const r=metaOf0(n);MO.set(n,r);return r;};
const metaOf0=n=>{if(!M)return null;const sp=V.spOf(n);return M.pokemon.find(p=>toID(p.name)===toID(n)||(sp&&sp.base&&toID(p.name)===toID(sp.base)))||null;};
V.isMega=item=>!!item&&/ite( [XYZ])?$/.test(item)&&!/Eviolite/.test(item);
const MF=new Map();V.megaFor=(name,item)=>{const k=name+'|'+(item||'');if(MF.has(k))return MF.get(k);const r=megaFor0(name,item);MF.set(k,r);return r;};
function megaFor0(name,item){const base=V.spOf(name);if(!base)return name;if(!V.isMega(item))return base.n;
 const suf=(item.match(/ ([XYZ])$/)||[])[1];const stem=toID(item).slice(0,4);const bn=base.base||base.n;
 const megas=Object.values(E.especies).filter(s=>/-Mega/.test(s.n)&&(s.base===bn||toID(s.n).startsWith(stem)));if(!megas.length)return base.n;
 return (suf&&megas.find(s=>s.n.endsWith('-'+suf)))?.n||megas.find(s=>/-Mega$/.test(s.n))?.n||megas[0].n;}
V.baseName=n=>{let sp=V.spOf(n);if(!sp){const b=String(n).replace(/-Mega(-[XYZ])?$/,'');sp=V.spOf(b);if(!sp)return n;}if(/-Mega/.test(sp.n)&&sp.base)return sp.base;return sp.n;};
const mv=n=>{try{return G.moves.get(toID(n));}catch(e){return null;}};
V.move=mv;
V.isDamaging=n=>{const m=mv(n);return !!m&&m.category&&m.category!=='Status'&&(m.basePower>0||/seismictoss|nightshade|superfang|ruination/.test(m.id));};

// Pontos de status (SP, 0–32 cada, 66 no total) e natureza a partir dos golpes e do estilo.
V.spreadFor=(name,moves,style)=>{const sp=V.spOf(name);if(!sp)return{nature:'Serious',sp:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0}};
 const b=sp.b,dm=(moves||[]).map(mv).filter(m=>m&&m.category&&m.category!=='Status'&&m.basePower>0);
 const phys=dm.filter(m=>m.category==='Physical').length,spec=dm.filter(m=>m.category==='Special').length;
 const usesAtk=phys>spec||(phys===spec&&b.atk>=b.spa);const atkK=usesAtk?'atk':'spa',offK=usesAtk?'spa':'atk';
 const N=(p,m)=>({atk:{spa:'Adamant',spe:'Brave',def:'Lonely',spd:'Naughty'},spa:{atk:'Modest',spe:'Quiet',def:'Mild',spd:'Rash'},spe:{atk:'Timid',spa:'Jolly',def:'Hasty',spd:'Naive'},def:{atk:'Bold',spa:'Impish',spe:'Relaxed',spd:'Lax'},spd:{atk:'Calm',spa:'Careful',spe:'Sassy',def:'Gentle'}})[p][m];
 const tr=style==='trickroom'&&(b.spe<=80||(moves||[]).includes('Trick Room'));
 if(dm.length<=1){ // suporte
  if(tr)return{nature:N('def',offK==='atk'?'atk':'spa').replace('Bold','Relaxed')&&'Relaxed',sp:{hp:32,atk:0,def:17,spa:0,spd:17,spe:0}};
  if(b.spe>=90)return{nature:'Timid',sp:{hp:32,atk:0,def:0,spa:0,spd:2,spe:32}};
  return{nature:N('spd','atk'),sp:{hp:32,atk:0,def:17,spa:0,spd:17,spe:0}};}
 if(tr)return{nature:N(atkK,'spe'),sp:{hp:32,atk:atkK==='atk'?32:0,def:0,spa:atkK==='spa'?32:0,spd:2,spe:0}};
 if(b.spe<70){const s={hp:32,atk:0,def:0,spa:0,spd:0,spe:2};s[atkK]=32;return{nature:N(atkK,offK),sp:s};}
 const s={hp:2,atk:0,def:0,spa:0,spd:0,spe:32};s[atkK]=32;
 const fastTier=b.spe>=75&&b.spe<=110;
 return{nature:fastTier?N('spe',offK):N(atkK,offK),sp:s};};

// Builds do meta de um Pokémon (os mais usados primeiro).
V.builds=name=>{const mp=V.metaOf(name);if(!mp)return[];const out=(mp.builds||[]).map(b=>({item:b.item,ability:b.ability,moves:b.moves.slice(0,4),share:b.share||0}));
 if(!out.length)out.push({item:(mp.items[0]||[''])[0],ability:(mp.abilities[0]||[''])[0],moves:mp.moves.slice(0,4).map(m=>m[0]),share:100});return out;};
V.setFrom=(name,build,style)=>{if(!build&&/-Mega/.test(name)){const bs=V.builds(V.baseName(name));build=bs.find(x=>V.isMega(x.item));if(!build){const mp=V.metaOf(V.baseName(name));const it=mp&&(mp.items||[]).map(i=>i[0]).find(V.isMega);if(it)build={...(bs[0]||{ability:'',moves:[]}),item:it};}}
 const b=build||V.builds(name)[0]||{item:'',ability:(V.spOf(name)||{a:['']}).a[0],moves:[]};const base=V.baseName(name);
 const sp=V.spreadFor(V.megaFor(base,b.item),b.moves,style);return{name:base,item:b.item||'',ability:b.ability||'',nature:sp.nature,sp:sp.sp,moves:[...b.moves]};};

// ---------- calculadora ----------
V.mon=(set,o={})=>{const sp=V.spOf(V.megaFor(set.name,set.item));if(!sp)return null;
 try{const p=new C.Pokemon(G,sp.n,{level:50,nature:set.nature||'Serious',evs:set.sp||{},item:set.item||undefined,ability:(sp.n!==set.name&&/-Mega/.test(sp.n))?sp.a[0]:(set.ability||undefined),boosts:o.boosts,status:o.status||''});
  if(o.hp&&o.hp<100)p.originalCurHP=Math.max(1,Math.floor(p.rawStats.hp*o.hp/100));return p;}catch(e){return null;}};
V.speed=set=>{const p=V.mon(set);return p?p.stats.spe:0;};
V.field=(o={})=>new C.Field({gameType:'Doubles',weather:o.weather||undefined,terrain:o.terrain||undefined,attackerSide:new C.Side({isHelpingHand:!!o.hh,isTailwind:!!o.tw}),defenderSide:new C.Side({isReflect:!!o.reflect,isLightScreen:!!o.screen})});
const rolls=r=>{const d=r.damage;if(typeof d==='number')return Array(16).fill(d);if(Array.isArray(d[0]))return d[0].map((_,i)=>d.reduce((a,x)=>a+x[i],0));return d;};
V.rolls=rolls;
V.calcMove=(att,def,move,o={})=>{const A=att.species?att:V.mon(att,o.a||{}),D=def.species?def:V.mon(def,o.d||{});if(!A||!D)return null;
 try{const m=new C.Move(G,move,{isCrit:!!o.crit});if(m.category==='Status'||(!m.bp&&!/seismictoss|nightshade|superfang/.test(toID(move))))return null;
  const r=C.calculate(G,A,D,m,V.field(o.field||{}));const rs=rolls(r);const hp=D.curHP();const max=D.maxHP();
  const lo=rs[0],hi=rs[rs.length-1];const ko1=rs.filter(x=>x>=hp).length/rs.length;let ko2=0;for(const a of rs)for(const b of rs)if(a+b>=hp)ko2++;ko2/=rs.length*rs.length;
  return{move,lo,hi,pLo:lo/max*100,pHi:hi/max*100,ko1,ko2,desc:(()=>{try{return r.desc();}catch(e){return '';}})(),type:m.type};}catch(e){return null;}};
V.best=(att,def,o={})=>{const A=V.mon(att,o.a||{}),D=V.mon(def,o.d||{});if(!A||!D)return null;let best=null;
 for(const n of att.moves||[]){if(!n)continue;const r=V.calcMove(A,D,n,o);if(r&&(!best||r.pHi+r.pLo>best.pHi+best.pLo))best=r;}
 // Focus Sash a vida cheia
 if(best&&def.item==='Focus Sash'&&!(o.d&&o.d.hp<100)&&best.ko1>0){best.sash=true;best.ko1=0;}
 return best;};

// ---------- tipos ----------
const ABIL_IMM={Levitate:'Ground','Flash Fire':'Fire','Well-Baked Body':'Fire','Water Absorb':'Water','Storm Drain':'Water','Dry Skin':'Water','Volt Absorb':'Electric','Lightning Rod':'Electric','Motor Drive':'Electric','Sap Sipper':'Grass','Earth Eater':'Ground'};
V.eff=(atkType,defTypes,ability)=>{if(ability&&ABIL_IMM[ability]===atkType)return 0;let m=1;const t=G.types.get(toID(atkType));for(const d of defTypes)m*=t.effectiveness[d]??1;
 if(ability==='Thick Fat'&&(atkType==='Fire'||atkType==='Ice'))m*=.5;if(ability==='Purifying Salt'&&atkType==='Ghost')m*=.5;if(ability==='Heatproof'&&atkType==='Fire')m*=.5;
 if(ability==='Fluffy'&&atkType==='Fire')m*=2;if(ability==='Dry Skin'&&atkType==='Fire')m*=1.25;return m;};
V.typesOf=set=>{const sp=V.spOf(V.megaFor(set.name,set.item));return sp?sp.t:[];};
V.abilityOf=set=>{const sp=V.spOf(V.megaFor(set.name,set.item));return (sp&&/-Mega/.test(sp.n))?sp.a[0]:set.ability;};

// ---------- papéis ----------
const R={fakeout:['Fake Out'],tailwind:['Tailwind'],trickroom:['Trick Room'],speedctrl:['Icy Wind','Electroweb','Thunder Wave','Scary Face','Bleakwind Storm','Rock Tomb','String Shot','Nuzzle'],redirect:['Follow Me','Rage Powder','Spotlight'],
 protect:['Protect','Detect','Spiky Shield',"King's Shield",'Baneful Bunker','Silk Trap','Burning Bulwark','Obstruct'],wideguard:['Wide Guard'],helping:['Helping Hand'],
 pivot:['U-turn','Volt Switch','Parting Shot','Flip Turn','Teleport'],priority:['Sucker Punch','Extreme Speed','Grassy Glide','Aqua Jet','Bullet Punch','Ice Shard','Shadow Sneak','Quick Attack','Vacuum Wave','Mach Punch','First Impression','Jet Punch','Upper Hand'],
 screens:['Reflect','Light Screen','Aurora Veil'],disrupt:['Taunt','Encore','Spore','Sleep Powder','Will-O-Wisp','Snarl','Haze','Clear Smog','Yawn','Hypnosis']};
V.ROLES=R;
const RO=new WeakMap();V.roles=set=>{if(RO.has(set))return RO.get(set);const o=roles0(set);RO.set(set,o);return o;};
const roles0=set=>{const ms=new Set(set.moves||[]);const ab=V.abilityOf(set);const o={};for(const k in R)o[k]=R[k].some(m=>ms.has(m));
 o.intimidate=ab==='Intimidate';o.prankster=ab==='Prankster';
 o.weather={Drought:'sun','Orichalcum Pulse':'sun',Drizzle:'rain','Sand Stream':'sand','Snow Warning':'snow'}[ab]||'';
 o.spread=(set.moves||[]).some(n=>{const m=mv(n);return m&&m.basePower>0&&/allAdjacent/.test(m.target||'');});
 o.mega=V.isMega(set.item);return o;};

// ---------- montador ----------
const STYLE_FIT={
 tailwind:s=>{const r=V.roles(s);return (r.tailwind?3:0)+(V.spOf(V.megaFor(s.name,s.item)).b.spe>=85?1:0)-(r.trickroom?2:0);},
 trickroom:s=>{const r=V.roles(s);const spe=V.spOf(V.megaFor(s.name,s.item)).b.spe;return (r.trickroom?4:0)+(spe<=60?2:spe<=75?.5:-2)+(r.redirect?1:0)-(r.tailwind?2:0);},
 sun:s=>{const r=V.roles(s);const ab=V.abilityOf(s);return (r.weather==='sun'?5:0)+(ab==='Chlorophyll'||ab==='Solar Power'||ab==='Protosynthesis'?2:0)+((s.moves||[]).some(n=>{const m=mv(n);return m&&m.type==='Fire'&&m.basePower>0;})?1:0)+(s.moves||[]).filter(n=>/Solar Beam|Solar Blade|Weather Ball|Heat Wave|Eruption/.test(n)).length-(r.weather&&r.weather!=='sun'?4:0);},
 rain:s=>{const r=V.roles(s);const ab=V.abilityOf(s);return (r.weather==='rain'?5:0)+(ab==='Swift Swim'||ab==='Rain Dish'?2:0)+((s.moves||[]).some(n=>{const m=mv(n);return m&&m.type==='Water'&&m.basePower>0;})?1:0)+((s.moves||[]).includes('Thunder')||(s.moves||[]).includes('Hurricane')?1:0)-(r.weather&&r.weather!=='rain'?4:0);},
 sand:s=>{const r=V.roles(s);const ab=V.abilityOf(s);const t=V.typesOf(s);return (r.weather==='sand'?5:0)+(ab==='Sand Rush'||ab==='Sand Force'||ab==='Sand Veil'?2:0)+(t.some(x=>x==='Rock'||x==='Ground'||x==='Steel')?.8:0)-(r.weather&&r.weather!=='sand'?4:0);},
 auto:()=>0};
V.STYLES=['auto','tailwind','trickroom','sun','rain','sand'];
function weakCount(team,type){let w=0,r=0;for(const s of team){const e=V.eff(type,V.typesOf(s),V.abilityOf(s));if(e>1)w++;else if(e<1)r++;}return{w,r};}
function mateScore(a,b){const ma=V.metaOf(a.name),mb=V.metaOf(b.name);let s=0;
 const f=(m,n)=>{if(!m)return 0;const x=(m.mates||[]).find(q=>toID(V.baseName(q[0]))===toID(V.baseName(n)));return x?x[1]:0;};
 s+=f(ma,b.name)+f(mb,a.name);return s/100;}
function coreBonus(team){if(!M||!M.cores)return 0;let s=0;const ids=new Set(team.map(x=>toID(V.baseName(x.name))));
 for(const k of ['2','3']){for(const c of M.cores[k]||[]){if(c.core.every(n=>ids.has(toID(V.baseName(n)))))s+=parseFloat(c.usage)/(k==='3'?6:10);}}return s;}
V.teamScore=(team,style)=>{let s=0;
 for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++)s+=mateScore(team[i],team[j])*1.6;
 s+=coreBonus(team);
 for(const x of team){const mp=V.metaOf(x.name);if(mp)s+=Math.log10(1+mp.usage)*0.8+(mp.win-50)/25;s+=(STYLE_FIT[style]||STYLE_FIT.auto)(x)*(style==='auto'?0.7:1.3);}
 for(const ty of TYPES){const {w,r}=weakCount(team,ty);if(w>=3&&r===0)s-=1.4*(w-2);else if(w>=3&&r===1)s-=.6;if(w-r>=3)s-=.8;}
 const R0=team.map(V.roles),has=k=>R0.filter(r=>r[k]).length;
 if(team.length>=4){if(!has('fakeout'))s-=1;if(has('fakeout')>2)s-=.6*(has('fakeout')-2);
  if(style==='trickroom'?!has('trickroom'):!(has('tailwind')||has('trickroom')||has('speedctrl')))s-=1.2;
  if(!has('intimidate')&&!has('redirect'))s-=.3;if(has('weather')>1){const ws=new Set(R0.map(r=>r.weather).filter(Boolean));if(ws.size>1)s-=3;}
  if(has('trickroom')&&has('tailwind')&&style!=='auto')s-=.5;
  const ph=team.filter(x=>(x.moves||[]).some(n=>{const m=mv(n);return m&&m.category==='Physical'&&m.basePower>0;})).length,spc=team.filter(x=>(x.moves||[]).some(n=>{const m=mv(n);return m&&m.category==='Special'&&m.basePower>0;})).length;
  if(ph===0||spc===0)s-=.8;}
 return s;};
function rng(seed){let x=seed>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
// Escolhe a build respeitando o item único por time e um Mega só.
function pickBuild(name,team,style){const used=new Set(team.map(t=>t.item).filter(Boolean));const hasMega=team.some(t=>V.isMega(t.item));
 const bs=V.builds(name);for(const b of bs){if(used.has(b.item))continue;if(hasMega&&V.isMega(b.item))continue;return V.setFrom(name,b,style);}
 const mp=V.metaOf(name);if(!mp)return null;const it=(mp.items||[]).map(i=>i[0]).find(i=>!used.has(i)&&!(hasMega&&V.isMega(i)));if(!it)return null;
 const b0=bs[0]||{};return V.setFrom(name,{item:it,ability:b0.ability||(mp.abilities[0]||[''])[0],moves:b0.moves||mp.moves.slice(0,4).map(m=>m[0])},style);}
V.pickBuild=pickBuild;
V.makeTeams=({seeds=[],style='auto',n=3,seed=Date.now(),pool=40}={})=>{if(!M)return[];const rnd=rng(seed);const cand=M.pokemon.slice(0,pool).map(p=>p.name);const out=[];const seen=new Map();
 for(let k=0;k<n;k++){let team=[];for(const s of seeds){const st=pickBuild(s,team,style)||V.setFrom(s,null,style);if(st)team.push(st);}
  while(team.length<6){let best=null;
   for(const c of cand){if(team.some(t=>toID(V.baseName(t.name))===toID(V.baseName(c))))continue;const st=pickBuild(c,team,style);if(!st)continue;
    let sc=V.teamScore([...team,st],style)-V.teamScore(team,style);sc+=(rnd()-.5)*2;sc-=(seen.get(c)||0)*1.5;
    if(!best||sc>best.sc)best={st,sc};}
   if(!best)break;team.push(best.st);}
  team.forEach(t=>seen.set(t.name,(seen.get(t.name)||0)+1));
  const key=team.map(t=>t.name).sort().join('|');if(out.some(o=>o.key===key)){k--;if(out.length+k>n*4)break;continue;}
  out.push({key,style,members:team,score:V.teamScore(team,style),reasons:V.reasons(team,style),like:V.similarTeams(team)});}
 return out.sort((a,b)=>b.score-a.score);};
V.similarTeams=team=>{if(!T)return[];const ids=new Set(team.map(t=>toID(V.baseName(t.name))));const all=[...(T.times||[]).map(t=>({...t,kind:'torneio'})),...(T.composicoes||[]).map(t=>({...t,kind:'showdown'}))];
 return all.map(t=>({t,n:t.pokemon.filter(p=>ids.has(toID(V.baseName(p)))).length})).filter(x=>x.n>=3).sort((a,b)=>b.n-a.n).slice(0,3);};
// Motivos curtos, em PT e EN, de cada escolha.
V.reasons=(team,style)=>{const out={};const R0=team.map(V.roles);
 team.forEach((x,i)=>{const r=[];const mp=V.metaOf(x.name);const ro=R0[i];
  let bestMate=null;team.forEach((y,j)=>{if(i===j)return;const m=V.metaOf(y.name);const q=m&&(m.mates||[]).find(z=>toID(V.baseName(z[0]))===toID(x.name));if(q&&(!bestMate||q[1]>bestMate.p))bestMate={n:y.name,p:q[1]};});
  if(bestMate)r.push([`Aparece com ${bestMate.n} em ${bestMate.p.toFixed(0)}% dos times`,`Shows up with ${bestMate.n} on ${bestMate.p.toFixed(0)}% of teams`]);
  if(ro.fakeout&&R0.findIndex(q=>q.fakeout)===i)r.push(['Traz Fake Out para segurar um rival no turno 1','Brings Fake Out to stop a foe on turn 1']);
  if(ro.tailwind)r.push(['Liga o Tailwind e dobra a velocidade do time','Sets Tailwind and doubles your speed']);
  if(ro.trickroom)r.push(['Liga o Trick Room: os mais lentos agem primeiro','Sets Trick Room: slower Pokémon move first']);
  if(ro.redirect)r.push(['Puxa os ataques para si com redirecionamento','Pulls attacks onto itself']);
  if(ro.intimidate)r.push(['Intimidate baixa o Ataque dos dois rivais ao entrar','Intimidate lowers both foes\u2019 Attack on entry']);
  if(ro.weather)r.push([{sun:'Liga o sol',rain:'Liga a chuva',sand:'Liga a tempestade de areia',snow:'Liga a neve'}[ro.weather]+' ao entrar',{sun:'Sets sun',rain:'Sets rain',sand:'Sets sand',snow:'Sets snow'}[ro.weather]+' on entry']);
  if(ro.mega)r.push(['É o Mega do time (só um por batalha)','Is the team\u2019s Mega (one per battle)']);
  const others=team.filter((_,j)=>j!==i);const covers=TYPES.filter(ty=>{const w=weakCount(others,ty);return w.w>=2&&V.eff(ty,V.typesOf(x),V.abilityOf(x))<1;});
  if(covers.length)r.push([`Aguenta golpes de ${covers.slice(0,3).map(t=>V.typePT(t)).join(', ')}, que pegam o resto do time`,`Takes ${covers.slice(0,3).join(', ')} hits that threaten the rest`]);
  if(mp&&mp.rank<=10&&r.length<2)r.push([`Top ${mp.rank} do meta, com ${mp.usage.toFixed(0)}% de uso`,`Top ${mp.rank} in the meta, ${mp.usage.toFixed(0)}% usage`]);
  out[x.name]=r.slice(0,3);});return out;};
const TPT={Normal:'Normal',Fire:'Fogo',Water:'Água',Electric:'Elétrico',Grass:'Planta',Ice:'Gelo',Fighting:'Lutador',Poison:'Veneno',Ground:'Terra',Flying:'Voador',Psychic:'Psíquico',Bug:'Inseto',Rock:'Pedra',Ghost:'Fantasma',Dragon:'Dragão',Dark:'Sombrio',Steel:'Aço',Fairy:'Fada'};
V.typePT=t=>TPT[t]||t;

// ---------- Raio-X ----------
V.metaSets=(n=20)=>M?M.pokemon.slice(0,n).map(p=>{const b=V.builds(p.name)[0];const s=V.setFrom(p.name,b,'auto');s.rank=p.rank;s.usage=p.usage;return s;}):[];
V.analyze=(team,o={})=>{team=team.filter(s=>s&&V.spOf(V.megaFor(s.name,s.item)));const top=o.top||20;const meta=V.metaSets(top);
 // defesa
 const defense=TYPES.map(ty=>{const per=team.map(s=>V.eff(ty,V.typesOf(s),V.abilityOf(s)));const w=per.filter(x=>x>1).length,r=per.filter(x=>x<1).length;return{type:ty,per,w,r};});
 // velocidade
 const mine=team.map(s=>({name:s.name,mega:V.megaFor(s.name,s.item),spe:V.speed(s),mine:true}));
 const metaSpe=meta.map(s=>{if((s.moves||[]).includes('Trick Room')){const t=V.setFrom(s.name,{item:s.item,ability:s.ability,moves:s.moves},'trickroom');return{name:s.name,mega:V.megaFor(s.name,s.item),spe:V.speed(t),plus:null,tr:true,rank:s.rank};}const neutral=V.speed({...s,nature:'Serious',sp:{...s.sp,spe:32}});const plus=V.speed({...s,nature:'Jolly',sp:{...s.sp,spe:32}});return{name:s.name,mega:V.megaFor(s.name,s.item),spe:neutral,plus,rank:s.rank};});
 // ameaças: o meta batendo em você
 const threats=meta.map(m=>{const hits=team.map(s=>V.best(m,s));const ohko=hits.filter(h=>h&&h.ko1>=.5).length,twohko=hits.filter(h=>h&&h.ko2>=.5).length;return{m,hits,ohko,twohko};}).sort((a,b)=>b.ohko-a.ohko||b.twohko-a.twohko);
 // você batendo no meta (meta com 32 PS)
 const answers=meta.map(m=>{const def={...m,sp:{hp:32,atk:0,def:0,spa:0,spd:0,spe:0},nature:'Serious'};const hits=team.map(s=>V.best(s,def));const best=hits.reduce((a,h,i)=>h&&(!a||h.pHi>a.h.pHi)?{h,i}:a,null);return{m,hits,best};});
 const R0=team.map(V.roles);const count=k=>R0.filter(r=>r[k]).length;
 const roles={fakeout:count('fakeout'),speed:count('tailwind')+count('trickroom')+count('speedctrl'),tailwind:count('tailwind'),trickroom:count('trickroom'),intimidate:count('intimidate'),redirect:count('redirect'),protect:count('protect'),spread:count('spread'),priority:count('priority'),wideguard:count('wideguard'),megas:team.filter(s=>V.isMega(s.item)).length};
 const items=team.map(s=>s.item).filter(Boolean);const dupItems=[...new Set(items.filter((x,i)=>items.indexOf(x)!==i))];
 // alertas, do mais grave ao mais leve
 const alerts=[];
 const bad=defense.filter(d=>d.w>=3&&d.r<=1).sort((a,b)=>(b.w-b.r)-(a.w-a.r));
 bad.slice(0,2).forEach(d=>alerts.push({lvl:2,pt:`${d.w} dos seus Pokémon tomam dano dobrado de ${V.typePT(d.type)} e ${d.r?'só 1 resiste':'ninguém resiste'}.`,en:`${d.w} of your Pokémon are weak to ${d.type} and ${d.r?'only 1 resists':'none resist'}.`}));
 threats.filter(t=>t.ohko>=2).slice(0,2).forEach(t=>alerts.push({lvl:2,pt:`${t.m.name} (top ${t.m.rank}) derruba ${t.ohko} dos seus com um golpe só.`,en:`${t.m.name} (top ${t.m.rank}) can OHKO ${t.ohko} of yours.`}));
 const walls=answers.filter(a=>!a.best||a.best.h.pHi<50);walls.slice(0,2).forEach(a=>alerts.push({lvl:1,pt:`Ninguém do seu time tira metade da vida do ${a.m.name}.`,en:`No one on your team takes half of ${a.m.name}\u2019s HP.`}));
 if(!roles.speed)alerts.push({lvl:2,pt:'O time não tem controle de velocidade (Tailwind, Trick Room, Icy Wind…).',en:'The team has no speed control (Tailwind, Trick Room, Icy Wind…).'});
 if(!roles.fakeout)alerts.push({lvl:1,pt:'Ninguém usa Fake Out: fica mais difícil proteger o parceiro no turno 1.',en:'No Fake Out: harder to protect your partner on turn 1.'});
 if(roles.protect<3)alerts.push({lvl:1,pt:`Só ${roles.protect} usam Protect. Em duplas, quase todo mundo leva.`,en:`Only ${roles.protect} run Protect. In doubles, most Pokémon do.`});
 if(roles.megas>1)alerts.push({lvl:2,pt:`O time tem ${roles.megas} Megas, mas só um pode evoluir por batalha.`,en:`The team has ${roles.megas} Megas, but only one can evolve per battle.`});
 if(dupItems.length)alerts.push({lvl:2,pt:`Item repetido: ${dupItems.join(', ')}. Cada item só pode aparecer uma vez.`,en:`Repeated item: ${dupItems.join(', ')}. Each item can only be used once.`});
 alerts.sort((a,b)=>b.lvl-a.lvl);
 return{team,defense,mine,metaSpe,threats,answers,walls,roles,alerts};};

// ---------- texto do Showdown ----------
const STK={HP:'hp',Atk:'atk',Def:'def',SpA:'spa',SpD:'spd',Spe:'spe'};
V.parsePaste=txt=>{const out=[];for(const blk of String(txt).replace(/\r/g,'').split(/\n\s*\n/)){const L=blk.split('\n').map(l=>l.trim()).filter(Boolean);if(!L.length)continue;
 let m=L[0].match(/^(.*?)(?:\s*\(([^)]+)\))?(?:\s*\((M|F)\))?(?:\s*@\s*(.+))?$/);if(!m)continue;let nick=m[1].trim(),sp=m[2]&&m[2].length>1?m[2].trim():nick;if(!V.spOf(sp)&&V.spOf(nick))sp=nick;
 const s={name:V.baseName(sp),nick:nick!==sp?nick:'',item:(m[4]||'').trim(),ability:'',nature:'Serious',sp:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},moves:[]};
 for(const l of L.slice(1)){let q;if(q=l.match(/^Ability:\s*(.+)/))s.ability=q[1];else if(q=l.match(/^(\w+) Nature/))s.nature=q[1];else if(q=l.match(/^EVs:\s*(.+)/)){for(const p of q[1].split('/')){const z=p.trim().match(/(\d+)\s+(\w+)/);if(z&&STK[z[2]])s.sp[STK[z[2]]]=Math.min(32,+z[1]>32?Math.round(+z[1]/8):+z[1]);}}
  else if(q=l.match(/^-\s*(.+)/))s.moves.push(q[1].replace(/\s*\[.*\]$/,'').trim());}
 if(V.spOf(s.name))out.push(s);}return out.slice(0,6);};
V.toPaste=team=>team.map(s=>{const ev=['hp','atk','def','spa','spd','spe'].filter(k=>s.sp&&s.sp[k]).map(k=>`${s.sp[k]} ${{hp:'HP',atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'}[k]}`).join(' / ');
 return `${s.nick?s.nick+' ('+s.name+')':s.name}${s.item?' @ '+s.item:''}\nAbility: ${s.ability}\nLevel: 50\n${ev?'EVs: '+ev+'\n':''}${s.nature} Nature\n${(s.moves||[]).filter(Boolean).map(m=>'- '+m).join('\n')}`;}).join('\n\n');

root.VGC=V;if(typeof module!=='undefined')module.exports=V;
})(typeof window!=='undefined'?window:globalThis);
