// Plano contra um time rival: quais 4 levar, o lead, o turno 1 e os cuidados. Usa o motor hub/vgc.js.
(function(){
const SETTER=['Trick Room','Tailwind'];
const val=h=>!h?0:Math.min(100,(h.pLo+h.pHi)/2)/100+(h.ko1>=.5?.6:0)+(h.ko2>=.5?.15:0);

// Lê o time do rival: texto do Showdown ou só os nomes (vírgula, barra ou uma linha por Pokémon).
function lerRival(V,txt){txt=String(txt||'').trim();if(!txt)return[];
 if(/Ability:|@|\n\s*-\s/.test(txt)){const t=V.parsePaste(txt);if(t.length)return t.map(s=>{s.moves=s.moves.length?s.moves:V.setFrom(s.name).moves;if(!Object.values(s.sp).some(Boolean)){const f=V.setFrom(s.name,{item:s.item,ability:s.ability,moves:s.moves});s.sp=f.sp;s.nature=f.nature;}return s;});}
 const out=[];for(let n of txt.split(/[,\/\n;]+/)){n=n.trim().replace(/\s*@.*$/,'');if(!n)continue;
  const sp=V.spOf(n)||V.spOf(n.replace(/\s+/g,'-'));if(!sp)continue;
  const s=V.setFrom(sp.n);if(V.spOf(V.megaFor(s.name,s.item)))out.push(s);if(out.length>=6)break;}
 return out;}
function deTime(V,t){return (t.sets||[]).map(s=>{const set=V.setFrom(s.species,{item:s.item,ability:s.ability,moves:s.moves},'auto');if(s.nature)set.nature=s.nature;return set;}).filter(s=>V.spOf(V.megaFor(s.name,s.item)));}

function analisar(V,mine,riv,G){
 mine=mine.filter(s=>V.spOf(V.megaFor(s.name,s.item))).slice(0,6);riv=riv.slice(0,6);
 if(mine.length<4||!riv.length)return null;
 const off=mine.map(a=>riv.map(b=>V.best(a,b)));
 const def=riv.map(a=>mine.map(b=>V.best(a,b)));
 const spM=mine.map(V.speed),spR=riv.map(V.speed);
 const rM=mine.map(V.roles),rR=riv.map(V.roles);
 const rTR=riv.filter((_,j)=>rR[j].trickroom),rTW=riv.filter((_,j)=>rR[j].tailwind),rWX=riv.filter((_,j)=>rR[j].weather);
 const physR=riv.filter(s=>(s.moves||[]).filter(n=>{const m=V.move(n);return m&&m.category==='Physical'&&m.basePower>0;}).length>=2).length;
 const spreadR=riv.filter((_,j)=>rR[j].spread).length;
 // valor de cada um do seu time contra este rival
 const ind=mine.map((s,i)=>{const o=riv.reduce((a,_,j)=>a+val(off[i][j]),0)/riv.length;const d=riv.reduce((a,_,j)=>a+val(def[j][i]),0)/riv.length;
  const ko=riv.filter((_,j)=>off[i][j]&&off[i][j].ko1>=.5).length,taken=riv.filter((_,j)=>def[j][i]&&def[j][i].ko1>=.5).length;
  let b=0;const r=rM[i];if(r.fakeout)b+=.35;if(r.intimidate&&physR>=3)b+=.35;if(r.wideguard&&spreadR>=2)b+=.35;
  if(rTR.length&&((s.moves||[]).includes('Taunt')||(s.moves||[]).includes('Imprison')))b+=.3;
  if(r.tailwind||r.trickroom)b+=.25;if(r.redirect)b+=.15;
  return{o,d,ko,taken,b,sc:o*1.2-d*.9+b+ko*.08-taken*.06};});
 // melhor combinação de 4 (um Mega só)
 let best=null;const idx=mine.map((_,i)=>i);
 for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)for(let c=b+1;c<6;c++)for(let d=c+1;d<6;d++){const k=[a,b,c,d].filter(x=>x<mine.length);if(k.length<4)continue;
  if(k.filter(i=>V.isMega(mine[i].item)).length>1)continue;
  let sc=k.reduce((x,i)=>x+ind[i].sc,0);
  sc+=riv.reduce((x,_,j)=>x+Math.max(...k.map(i=>val(off[i][j]))),0)*.45/riv.length*4;
  riv.forEach((_,j)=>{const n=k.filter(i=>def[j][i]&&def[j][i].ko1>=.5).length;if(n>=3)sc-=.6;});
  if(!k.some(i=>rM[i].fakeout))sc-=.15;
  if(!best||sc>best.sc)best={k,sc};}
 if(!best)return null;
 const leva=best.k,banco=idx.filter(i=>!leva.includes(i)&&i<mine.length);
 // leads prováveis do rival (Pikalytics: quanto ele é levado e quanto começa)
 const leadP=s=>{const g=G&&G.pokemon&&(G.pokemon[V.baseName(s.name)]||G.pokemon[s.name]);if(g&&g.lead!=null)return (g.bring||50)/100*(g.lead/100);const r=V.roles(s);return (r.fakeout?.5:0)+(r.tailwind||r.trickroom?.45:0)+(r.weather?.4:0)+.1;};
 const rl=riv.map((s,j)=>({j,p:leadP(s)})).sort((a,b)=>b.p-a.p);const rLead=rl.slice(0,2).map(x=>x.j);
 const temDado=riv.some(s=>{const g=G&&G.pokemon&&(G.pokemon[V.baseName(s.name)]||G.pokemon[s.name]);return g&&g.lead!=null;});
 // melhor dupla de lead entre os 4
 let lp=null;for(let x=0;x<4;x++)for(let y=x+1;y<4;y++){const a=leva[x],b=leva[y];let s=0;
  if(rM[a].fakeout||rM[b].fakeout)s+=1;if(rM[a].tailwind||rM[b].tailwind||rM[a].trickroom||rM[b].trickroom)s+=.6;
  if((rM[a].redirect&&(rM[b].tailwind||rM[b].trickroom))||(rM[b].redirect&&(rM[a].tailwind||rM[a].trickroom)))s+=.4;
  for(const j of rLead){s+=Math.max(val(off[a][j]),val(off[b][j]))*1.1;if(def[j][a]&&def[j][a].ko1>=.5)s-=.35;if(def[j][b]&&def[j][b].ko1>=.5)s-=.35;}
  if(rTR.length&&(rM[a].fakeout||rM[b].fakeout))s+=.3;
  const dm=i=>(mine[i].moves||[]).filter(n=>V.isDamaging(n)).length;if(dm(a)<=1&&dm(b)<=1)s-=1;
  if(!lp||s>lp.s)lp={s,l:[a,b]};}
 const lead=lp.l,atras=leva.filter(i=>!lead.includes(i)).sort((a,b)=>ind[b].sc-ind[a].sc);
 return{mine,riv,off,def,spM,spR,rM,rR,ind,leva,banco,lead,atras,rLead,temDado,rTR,rTW,rWX,physR,spreadR};}

function texto(V,p,L){const N=s=>V.megaFor(s.name,s.item);const M=i=>N(p.mine[i]),R=j=>N(p.riv[j]);const pc=h=>`${h.pLo.toFixed(0)}–${h.pHi.toFixed(0)}%`;
 const out={rival:[],t1:[],depois:[],banco:[],cuidado:[]};
 // o que o rival quer fazer
 if(p.rTR.length)out.rival.push(L(`O rival tem Trick Room com ${p.rTR.map(N).join(' e ')}: se ele armar, os lentos dele agem primeiro por 5 turnos.`,`The foe has Trick Room on ${p.rTR.map(N).join(' and ')}: if it goes up, its slow Pokémon move first for 5 turns.`));
 if(p.rTW.length)out.rival.push(L(`O rival tem Tailwind com ${p.rTW.map(N).join(' e ')}: ele vai tentar ficar mais rápido que você.`,`The foe has Tailwind on ${p.rTW.map(N).join(' and ')}: it will try to outspeed you.`));
 p.rWX.forEach(s=>{const w=V.roles(s).weather;out.rival.push(L(`${N(s)} liga ${({sun:'o sol',rain:'a chuva',sand:'a tempestade de areia',snow:'a neve'})[w]||'o clima'} ao entrar.`,`${N(s)} sets ${w} on entry.`));});
 const intim=p.riv.filter((_,j)=>p.rR[j].intimidate);if(intim.length)out.rival.push(L(`${intim.map(N).join(' e ')} ${intim.length>1?'têm':'tem'} Intimidate: seus golpes físicos batem menos depois que ${intim.length>1?'eles entram':'ele entra'}.`,`${intim.map(N).join(' and ')} ${intim.length>1?'have':'has'} Intimidate: your physical moves hit softer after it comes in.`));
 if(p.spreadR>=3)out.rival.push(L('O rival tem vários golpes que acertam os dois lados ao mesmo tempo.','The foe has several moves that hit both of your Pokémon.'));
 if(!out.rival.length)out.rival.push(L('O rival não depende de clima nem de campo: é um time de bater e trocar.','The foe does not rely on weather or field effects: it hits and switches.'));
 // turno 1
 const [a,b]=p.lead,rl=p.rLead;
 out.leadRival=p.temDado?L(`O rival costuma começar com ${rl.map(R).join(' e ')} (pelo Pikalytics).`,`The foe usually leads with ${rl.map(R).join(' and ')} (per Pikalytics).`):L(`O rival deve começar com ${rl.map(R).join(' e ')}.`,`The foe will likely lead with ${rl.map(R).join(' and ')}.`);
 const fo=[a,b].find(i=>p.rM[i].fakeout);
 const perigo=j=>Math.max(...[a,b].map(i=>val(p.def[j][i])));
 let alvoFO=null;if(fo!=null){alvoFO=rl.find(j=>p.rR[j].trickroom||p.rR[j].tailwind);if(alvoFO==null)alvoFO=rl.slice().sort((x,y)=>perigo(y)-perigo(x))[0];
  const bloq=j=>V.typesOf(p.riv[j]).includes('Ghost')||['Armor Tail','Queenly Majesty','Dazzling','Inner Focus'].includes(V.abilityOf(p.riv[j]));
  if(bloq(alvoFO)){const o=rl.find(j=>j!==alvoFO&&!bloq(j));if(o!=null){const ab=V.abilityOf(p.riv[alvoFO]);if(!V.typesOf(p.riv[alvoFO]).includes('Ghost'))out.t1.push(L(`Fake Out não pega no ${R(alvoFO)} por causa do ${ab}.`,`Fake Out does not work on ${R(alvoFO)} because of ${ab}.`));alvoFO=o;}else alvoFO=null;}
  if(alvoFO!=null){const why=p.rR[alvoFO].trickroom?L(' para ele não armar o Trick Room',' so it cannot set Trick Room'):p.rR[alvoFO].tailwind?L(' para ele não armar o Tailwind',' so it cannot set Tailwind'):L(', que é o que mais ameaça vocês',', the biggest threat to you');
  out.t1.push(L(`${M(fo)} usa Fake Out no ${R(alvoFO)}${why}.`,`${M(fo)} uses Fake Out on ${R(alvoFO)}${why}.`));}}
 let setterAlvo=false;
 for(const i of [a,b]){if(i===fo&&(p.mine[i].moves||[]).filter(n=>V.isDamaging(n)).length<=2&&!(p.rM[i].tailwind||p.rM[i].trickroom)){continue;}
  const r=p.rM[i];
  if(r.tailwind&&i!==fo){out.t1.push(L(`${M(i)} arma o Tailwind${r.prankster?' (com Prankster, sai antes de todo mundo)':''}.`,`${M(i)} sets Tailwind${r.prankster?' (with Prankster it goes first)':''}.`));continue;}
  if(r.trickroom&&i!==fo){out.t1.push(L(`${M(i)} arma o Trick Room.`,`${M(i)} sets Trick Room.`));continue;}
  if(i===fo)continue;
  const alvos=rl.filter(j=>j!==alvoFO||rl.length<2);let j=(alvos.length?alvos:rl).slice().sort((x,y)=>val(p.off[i][y])-val(p.off[i][x]))[0];
  let foco=false;if(alvoFO!=null&&j!==alvoFO&&p.off[i][alvoFO]&&p.off[i][alvoFO].ko1>=.5&&(!p.off[i][j]||p.off[i][j].ko1<.5)){j=alvoFO;foco=true;}
  const set=alvos.find(k=>p.rR[k].trickroom||p.rR[k].tailwind);if(fo==null&&set!=null&&p.off[i][set]&&p.off[i][set].pHi>=50&&!setterAlvo){j=set;setterAlvo=true;}
  const h=p.off[i][j];
  if(r.redirect&&(!h||val(h)<.45)){const mv=(p.mine[i].moves||[]).find(m=>V.ROLES.redirect.includes(m));out.t1.push(L(`${M(i)} usa ${mv} para puxar os ataques e proteger o parceiro.`,`${M(i)} uses ${mv} to draw attacks away from its partner.`));continue;}
  const dis=(p.mine[i].moves||[]).find(m=>V.ROLES.disrupt.includes(m));
  if(dis&&(!h||val(h)<.35)){const k=rl.slice().sort((x,y)=>perigo(y)-perigo(x))[0];out.t1.push(L(`${M(i)} usa ${dis} no ${R(k)}.`,`${M(i)} uses ${dis} on ${R(k)}.`));continue;}
  if(h&&j===set&&setterAlvo&&fo==null){out.t1.push(L(`${M(i)} usa ${h.move} no ${R(j)} (${pc(h)}) para tentar derrubar quem arma o ${p.rR[j].trickroom?'Trick Room':'Tailwind'}.`,`${M(i)} uses ${h.move} on ${R(j)} (${pc(h)}) to try to remove the ${p.rR[j].trickroom?'Trick Room':'Tailwind'} setter.`));continue;}
  if(h){const sp=V.move(h.move);const ambos=sp&&/allAdjacent/.test(sp.target||'');
   if(foco){out.t1.push(L(`${M(i)} usa ${h.move} no mesmo ${R(j)}: tira ${pc(h)}. Com o Fake Out ele não age e já cai no turno 1.`,`${M(i)} uses ${h.move} on the same ${R(j)}: ${pc(h)}. Fake Out stops it and it goes down on turn 1.`));continue;}
   out.t1.push(ambos?L(`${M(i)} usa ${h.move}, que acerta os dois rivais (no ${R(j)} tira ${pc(h)}).`,`${M(i)} uses ${h.move}, hitting both foes (${pc(h)} on ${R(j)}).`):L(`${M(i)} usa ${h.move} no ${R(j)}: tira ${pc(h)}${h.ko1>=1?', nocaute garantido':h.ko1>=.5?', com chance de nocaute':''}${h.ko1>=.5&&p.rR[j].trickroom?', antes de ele armar o Trick Room':''}.`,`${M(i)} uses ${h.move} on ${R(j)}: ${pc(h)}${h.ko1>=1?', a guaranteed KO':h.ko1>=.5?', likely KO':''}.`));}}
 // proteção
 for(const i of [a,b]){const am=rl.filter(j=>p.def[j][i]&&p.def[j][i].ko1>=.5&&(p.spR[j]>p.spM[i]||V.ROLES.priority.includes(p.def[j][i].move)));
  if(am.length&&(p.mine[i].moves||[]).some(n=>V.ROLES.protect.includes(n))){const j=am[0];out.t1.push(L(`Cuidado: ${R(j)} é mais rápido e derruba ${M(i)} com ${p.def[j][i].move}. Se o Fake Out não for nele, use Protect com ${M(i)}.`,`Careful: ${R(j)} is faster and can KO ${M(i)} with ${p.def[j][i].move}. If Fake Out is not on it, Protect with ${M(i)}.`));break;}}
 if(!out.t1.length)out.t1.push(L('Ataque logo no turno 1 e use Protect em quem o rival mirar.','Attack on turn 1 and Protect whoever the foe targets.'));
 // depois
 p.atras.forEach(i=>{const j=p.riv.map((_,k)=>k).sort((x,y)=>val(p.off[i][y])-val(p.off[i][x]))[0];const h=p.off[i][j];
  if(h)out.depois.push(L(`${M(i)} fica atrás e entra contra ${R(j)}: ${h.move} tira ${pc(h)}.`,`${M(i)} waits in the back and comes in against ${R(j)}: ${h.move} does ${pc(h)}.`));});
 if(p.rTR.length&&!p.lead.some(i=>p.rM[i].fakeout))out.depois.push(L(`Se o Trick Room subir, use Protect e espere os 5 turnos, ou derrube quem armou.`,`If Trick Room goes up, Protect and wait out the 5 turns, or take out the setter.`));
 const mg=p.leva.find(i=>V.isMega(p.mine[i].item));if(mg!=null)out.depois.push(L(`A Mega Evolução nessa partida é ${M(mg)}.`,`Your Mega Evolution this game is ${M(mg)}.`));
 // banco
 p.banco.forEach(i=>{const kos=p.riv.map((_,j)=>j).filter(j=>p.def[j][i]&&p.def[j][i].ko1>=.5);
  const why=kos.length>=2?L(`${kos.slice(0,2).map(R).join(' e ')} derrubam com um golpe`,`${kos.slice(0,2).map(R).join(' and ')} KO it in one hit`):p.ind[i].o<.35?L('bate pouco nesse time','does little damage to this team'):V.isMega(p.mine[i].item)&&p.leva.some(k=>V.isMega(p.mine[k].item))?L('só um Mega por batalha','only one Mega per battle'):L('os outros quatro rendem mais aqui','the other four do more here');
  out.banco.push(L(`${M(i)}: ${why}.`,`${M(i)}: ${why}.`));});
 // cuidado
 p.riv.forEach((s,j)=>{const ko=p.leva.filter(i=>p.def[j][i]&&p.def[j][i].ko1>=.5);if(ko.length<2)return;
  const ans=p.leva.map(i=>({i,h:p.off[i][j]})).filter(x=>x.h).sort((x,y)=>val(y.h)-val(x.h))[0];
  const RR=p.mine.some(m=>N(m)===R(j))?L(`O ${R(j)} do rival`,`The foe's ${R(j)}`):R(j);
  out.cuidado.push({j,txt:L(`${RR} derruba ${ko.map(M).join(' e ')} com um golpe.${ans?` Quem responde: ${M(ans.i)} com ${ans.h.move} (${pc(ans.h)}).`:''}`,`${RR} OHKOs ${ko.map(M).join(' and ')}.${ans?` Your answer: ${M(ans.i)} with ${ans.h.move} (${pc(ans.h)}).`:''}`)});});
 return out;}
window.RIVAL={lerRival,deTime,analisar,texto,val};
})();
