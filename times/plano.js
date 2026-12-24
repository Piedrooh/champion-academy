// "Como jogar" de um time pronto: lead, turno 1, plano e cuidados. Usa o motor hub/vgc.js.
(function(){
const LATE_ABIL=['Supreme Overlord'],LATE_MOVE=['Last Respects','Rage Fist'];
const ABUSER={sun:['Chlorophyll','Solar Power','Protosynthesis'],rain:['Swift Swim','Rain Dish'],sand:['Sand Rush','Sand Force'],snow:['Slush Rush']};
function teamSets(V,t){return (t.sets||[]).map(s=>{const set=V.setFrom(s.species,{item:s.item,ability:s.ability,moves:s.moves},'auto');if(s.nature)set.nature=s.nature;return set;}).filter(s=>V.spOf(V.megaFor(s.name,s.item)));}
function estilo(V,t,sets){const r=sets.map(V.roles);const e=t.estilos||[];
 if(e.includes('trick-room')||r.some(x=>x.trickroom))return 'trickroom';
 const w=r.find(x=>x.weather);if(w)return w.weather;
 if(e.includes('tailwind')||r.some(x=>x.tailwind))return 'tailwind';
 if(e.includes('perish-trap'))return 'perish';
 return 'balanced';}
function dmgCount(V,s){return (s.moves||[]).filter(n=>{const m=V.move(n);return m&&m.basePower>0;}).length;}
function abuses(V,s,st){const ab=V.abilityOf(s);if(ABUSER[st]&&ABUSER[st].includes(ab))return true;
 if(st==='sun')return (s.moves||[]).some(n=>/Solar Beam|Solar Blade|Weather Ball|Heat Wave|Eruption|Flamethrower|Fire Blast|Overheat/.test(n));
 if(st==='rain')return (s.moves||[]).some(n=>/Water Spout|Hydro Pump|Muddy Water|Weather Ball|Thunder|Hurricane|Wave Crash|Liquidation|Electro Shot/.test(n));
 if(st==='trickroom')return (V.spOf(V.megaFor(s.name,s.item))||{b:{spe:99}}).b.spe<=60&&dmgCount(V,s)>=2;
 if(st==='tailwind')return dmgCount(V,s)>=3;return false;}
function leadScore(V,a,b,st){const ra=V.roles(a),rb=V.roles(b);let s=0;
 const fo=(ra.fakeout?1:0)+(rb.fakeout?1:0);s+=fo?3+(fo>1?.5:0):0;
 const setter=x=>(st==='tailwind'&&x.tailwind)||(st==='trickroom'&&x.trickroom)||(['sun','rain','sand','snow'].includes(st)&&x.weather===st);
 if(setter(ra)||setter(rb))s+=4;
 if((ra.redirect&&setter(rb))||(rb.redirect&&setter(ra)))s+=2;
 if(ra.intimidate||rb.intimidate)s+=1;
 if((ra.prankster&&ra.tailwind)||(rb.prankster&&rb.tailwind))s+=1;
 if(['sun','rain','sand','snow'].includes(st)&&((setter(ra)&&abuses(V,b,st))||(setter(rb)&&abuses(V,a,st))))s+=2;
 if(st==='tailwind'&&(abuses(V,a,st)||abuses(V,b,st))&&(setter(ra)||setter(rb)))s+=1;
 if(dmgCount(V,a)<=1&&dmgCount(V,b)<=1)s-=2;
 if(ra.spread||rb.spread)s+=.5;
 return s;}
function backScore(V,s,st,lead){const r=V.roles(s);let x=dmgCount(V,s);
 if(LATE_ABIL.includes(V.abilityOf(s))||(s.moves||[]).some(m=>LATE_MOVE.includes(m)))x+=2;
 if(r.priority)x+=1;if(r.intimidate)x+=1;
 const lr=lead.map(V.roles);if((r.tailwind&&!lr.some(q=>q.tailwind)&&st==='tailwind')||(r.trickroom&&st==='trickroom'))x+=1.5;
 if(abuses(V,s,st))x+=1.5;if(V.isMega(s.item)&&!lead.some(l=>V.isMega(l.item)))x+=1;
 return x;}
function plan(V,t){const sets=teamSets(V,t);if(sets.length<4)return null;const st=estilo(V,t,sets);
 let best=null;for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){const sc=leadScore(V,sets[i],sets[j],st);if(!best||sc>best.sc)best={sc,lead:[sets[i],sets[j]]};}
 const rest=sets.filter(s=>!best.lead.includes(s)).map(s=>({s,sc:backScore(V,s,st,best.lead)})).sort((a,b)=>b.sc-a.sc);
 let back=rest.slice(0,2).map(x=>x.s),bench=rest.slice(2).map(x=>x.s);
 const megas=()=>[...best.lead,...back].filter(s=>V.isMega(s.item)).length;
 while(megas()>1){const i=back.findIndex(s=>V.isMega(s.item)&&!best.lead.includes(s));const j=bench.findIndex(s=>!V.isMega(s.item));if(i<0||j<0)break;const out=back[i];back[i]=bench[j];bench.splice(j,1,out);}
 const an=V.analyze(sets,{top:20});
 const threats=an.threats.filter(x=>x.ohko>=2).slice(0,3).map(x=>{const a=an.answers.find(y=>y.m.name===x.m.name);return{m:x.m,ohko:x.ohko,ans:a&&a.best?{s:sets[a.best.i],h:a.best.h}:null};});
 return{sets,st,lead:best.lead,back,bench,threats,alerts:an.alerts.filter(a=>a.lvl>=2).slice(0,2),an};}
// texto
function texto(V,p,L){const N=s=>V.megaFor(s.name,s.item),r=s=>V.roles(s);
 const [a,b]=p.lead;const ra=r(a),rb=r(b);
 const ST={tailwind:L('Este é um time de Tailwind: o plano é ficar mais rápido que o rival nos primeiros turnos e bater forte antes dele.','A Tailwind team: the plan is to outspeed the foe in the first turns and hit hard before it does.'),
  trickroom:L('Este é um time de Trick Room: por 5 turnos os lentos agem primeiro, e é aí que esse time ganha.','A Trick Room team: for 5 turns the slowest move first, and that is where this team wins.'),
  sun:L('Este é um time de sol: com o sol, Fogo fica mais forte e quem tem Chlorophyll fica muito rápido.','A sun team: in sun, Fire gets stronger and Chlorophyll users get very fast.'),
  rain:L('Este é um time de chuva: com chuva, Água fica mais forte e quem tem Swift Swim fica muito rápido.','A rain team: in rain, Water gets stronger and Swift Swim users get very fast.'),
  sand:L('Este é um time de areia: a tempestade de areia ajuda os Pokémon de Pedra, Terra e Aço.','A sand team: the sandstorm helps Rock, Ground and Steel types.'),
  snow:L('Este é um time de neve: a neve libera Aurora Veil e Blizzard sem errar.','A snow team: snow enables Aurora Veil and perfect-accuracy Blizzard.'),
  perish:L('Este é um time de Perish Trap: prende os rivais em campo e derruba todos com Perish Song.','A Perish Trap team: trap the foes and take them out with Perish Song.'),
  balanced:L('Este é um time equilibrado: não depende de clima ou de campo, e se adapta ao rival.','A balanced team: it does not rely on weather or field effects and adapts to the foe.')}[p.st];
 const t1=[];
 const fo=ra.fakeout?a:rb.fakeout?b:null;
 const setter=[a,b].find(s=>(p.st==='tailwind'&&r(s).tailwind)||(p.st==='trickroom'&&r(s).trickroom));
 const red=[a,b].find(s=>r(s).redirect);
 const wx=[a,b].find(s=>r(s).weather&&r(s).weather===p.st);
 if(wx)t1.push(L(`${N(wx)} entra e já ativa o ${({sun:'sol',rain:'chuva',sand:'areia',snow:'neve'})[p.st]}.`,`${N(wx)} sets ${p.st} as it comes in.`));
 if(fo)t1.push(L(`${N(fo)} usa Fake Out no rival mais perigoso, para ele perder a vez.`,`${N(fo)} uses Fake Out on the most dangerous foe so it loses its turn.`));
 if(red&&red!==fo)t1.push(L(`${N(red)} usa ${(red.moves||[]).find(m=>V.ROLES.redirect.includes(m))} para puxar os ataques e proteger o parceiro.`,`${N(red)} uses ${(red.moves||[]).find(m=>V.ROLES.redirect.includes(m))} to draw attacks away from its partner.`));
 if(setter&&setter!==fo)t1.push(p.st==='tailwind'?L(`${N(setter)} arma o Tailwind${r(setter).prankster?' (com Prankster, sai antes de todo mundo)':''}.`,`${N(setter)} sets Tailwind${r(setter).prankster?' (with Prankster it goes first)':''}.`):L(`${N(setter)} arma o Trick Room.`,`${N(setter)} sets Trick Room.`));
 else if(setter&&setter===fo)t1.push(p.st==='tailwind'?L(`No turno seguinte, ${N(setter)} arma o Tailwind.`,`Next turn, ${N(setter)} sets Tailwind.`):L(`No turno seguinte, ${N(setter)} arma o Trick Room.`,`Next turn, ${N(setter)} sets Trick Room.`));
 const att=[a,b].filter(s=>s!==fo&&s!==setter&&s!==red&&dmgCount(V,s)>=2);
 att.forEach(s=>{const sp=(s.moves||[]).find(n=>{const m=V.move(n);return m&&m.basePower>0&&/allAdjacent/.test(m.target||'');});t1.push(sp?L(`${N(s)} ataca os dois rivais com ${sp}.`,`${N(s)} hits both foes with ${sp}.`):L(`${N(s)} já começa atacando o alvo que mais ameaça vocês.`,`${N(s)} attacks the biggest threat right away.`));});
 if(!t1.length)t1.push(L('Ataque logo no turno 1 e use Protect em quem o rival for mirar.','Attack on turn 1 and Protect whichever Pokémon the foe targets.'));
 const mid=[];
 if(p.st==='tailwind')mid.push(L(`Com o Tailwind ativo (4 turnos contando o primeiro), traga ${p.back.map(N).join(' e ')} e bata forte. Quando o vento acabar, use Protect para esperar ou arme de novo.`,`With Tailwind up (4 turns including the first), bring in ${p.back.map(N).join(' and ')} and hit hard. When it ends, Protect to stall or set it again.`));
 else if(p.st==='trickroom')mid.push(L(`Sob Trick Room (5 turnos), traga ${p.back.map(N).join(' e ')}, que são lentos e batem forte. Se o rival tentar desfazer, ataque quem armou.`,`Under Trick Room (5 turns), bring in ${p.back.map(N).join(' and ')}, which are slow and hit hard. If the foe tries to undo it, hit the setter.`));
 else if(['sun','rain','sand','snow'].includes(p.st))mid.push(L(`O clima dura 5 turnos. Se ele cair ou o rival trocar de clima, traga ${N(wx||a)} de volta para ativar de novo.`,`Weather lasts 5 turns. If it fades or the foe changes it, switch ${N(wx||a)} back in to reset it.`));
 else mid.push(L(`Troque com calma: ${p.back.map(N).join(' e ')} ficam atrás para entrar quando o rival mostrar o plano dele.`,`Switch patiently: ${p.back.map(N).join(' and ')} stay in the back for when the foe shows its plan.`));
 const late=p.sets.filter(s=>LATE_ABIL.includes(V.abilityOf(s))||(s.moves||[]).some(m=>LATE_MOVE.includes(m)));
 late.forEach(s=>mid.push(L(`Guarde ${N(s)} para o final: ele fica mais forte a cada aliado derrotado.`,`Save ${N(s)} for the end: it gets stronger for each fallen ally.`)));
 const pri=p.sets.filter(s=>r(s).priority&&!late.includes(s));
 pri.slice(0,1).forEach(s=>{const m=(s.moves||[]).find(x=>V.ROLES.priority.includes(x));mid.push(L(`Use ${m} do ${N(s)} para finalizar rivais com pouca vida.`,`Use ${N(s)}'s ${m} to pick off weakened foes.`));});
 const leva=[...p.lead,...p.back],mg=leva.find(s=>V.isMega(s.item)),nMeg=p.sets.filter(s=>V.isMega(s.item)).length;
 const mega=mg?(nMeg>1?L(`O time tem ${nMeg} Megas, mas só um evolui por batalha: com essa escolha, é ${N(mg)}.`,`The team has ${nMeg} Megas, but only one can evolve per battle: with this pick, it is ${N(mg)}.`):L(`A Mega Evolução do time é ${N(mg)}.`,`The team's Mega Evolution is ${N(mg)}.`)):null;
 return{resumo:ST,t1,mid,mega};}
window.PLANO={plan,texto};
})();
