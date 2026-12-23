// Lê o texto de um print da tela de time do Pokémon Champions e monta o time.
// Funciona no navegador (Tesseract.js) e no Node (para testes).
(function(root){
const toID=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'');
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return Math.max(m,n);let p=Array(n+1).fill(0).map((_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[n];}
const sim=(a,b)=>1-lev(a,b)/Math.max(a.length,b.length,1);
function makeDict(list){const m=new Map();for(const n of list)m.set(toID(n),n);return m;}
function bestMatch(id,dict,min){if(id.length<3)return null;if(dict.has(id))return {v:dict.get(id),s:1};let best=null;
 for(const [k,v] of dict){if(Math.abs(k.length-id.length)>Math.max(2,k.length*.3))continue;const s=sim(id,k);if(s>=min&&(!best||s>best.s))best={v,s};}return best;}
// Junta as palavras em linhas e as linhas em trechos separados por espaços grandes.
function segments(words){
 const ws=words.filter(w=>/[A-Za-zÀ-ÿ]{2,}/.test(w.t)||/^[0-9]{1,3}$/.test(w.t.replace(/[^0-9]/g,''))&&w.t.replace(/[^0-9]/g,'').length===w.t.replace(/[^0-9A-Za-z]/g,'').length)
  .map(w=>({...w,t:w.t.replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9'’]+$/g,''),yc:(w.y0+w.y1)/2,h:w.y1-w.y0}));
 const hs=ws.map(w=>w.h).sort((a,b)=>a-b);const H=hs[Math.floor(hs.length/2)]||20;
 ws.sort((a,b)=>a.yc-b.yc);const lines=[];
 for(const w of ws){const l=lines.find(l=>Math.abs(l.yc-w.yc)<H*.6);if(l){l.ws.push(w);l.yc=(l.yc*(l.ws.length-1)+w.yc)/l.ws.length;}else lines.push({yc:w.yc,ws:[w]});}
 const segs=[];
 for(const l of lines){l.ws.sort((a,b)=>a.x0-b.x0);let cur=null;
  for(const w of l.ws){if(cur&&w.x0-cur.x1<H*1.6){cur.ws.push(w);cur.x1=w.x1;}else{cur={ws:[w],x0:w.x0,x1:w.x1,yc:l.yc};segs.push(cur);}}}
 for(const s of segs)s.text=s.ws.map(w=>w.t).join(' ');
 return {segs,H};}
function classify(seg,D){const ws=seg.ws;let best=null;
 for(let i=0;i<ws.length;i++)for(let j=i;j<Math.min(ws.length,i+4);j++){const id=toID(ws.slice(i,j+1).map(w=>w.t).join(''));
  for(const [type,dict,min] of [['move',D.moves,.8],['item',D.items,.8],['ability',D.abilities,.8],['species',D.species,.85]]){const m=bestMatch(id,dict,min);
   if(m){const score=m.s*10+id.length*.1;if(!best||score>best.score)best={type,v:m.v,s:m.s,score,x0:ws[i].x0,x1:ws[j].x1,yc:seg.yc};}}}
 return best;}
function parseMoves(words,D){
 const {segs,H}=segments(words);const toks=[];
 for(const s of segs){const c=classify(s,D);s.tok=c;if(c)toks.push(c);}
 const abil=toks.filter(t=>t.type==='ability').sort((a,b)=>a.yc-b.yc||a.x0-b.x0);
 const team=abil.map(a=>({ability:a.v,ax:a.x0,ay:a.yc,moves:[],item:'',nick:'',species:''}));
 for(const t of toks){
  if(t.type==='move'){let best=null;for(const p of team){if(t.x0<=p.ax+H*3)continue;if(t.yc<p.ay-H*2.5||t.yc>p.ay+H*5)continue;if(!best||p.ax>best.ax||(p.ax===best.ax&&Math.abs(t.yc-p.ay)<Math.abs(t.yc-best.ay)))best=p;}
   if(best&&best.moves.length<4&&!best.moves.includes(t.v))best.moves.push({v:t.v,y:t.yc});}
  if(t.type==='item'){let best=null,bd=1e9;for(const p of team){const dy=t.yc-p.ay;if(dy<H*.4||dy>H*3.2)continue;const d=Math.abs(t.x0-p.ax)+dy;if(Math.abs(t.x0-p.ax)<H*4&&d<bd){bd=d;best=p;}}if(best&&!best.item)best.item=t.v;}}
 // apelido: trecho logo acima da habilidade, à esquerda dos golpes
 for(const p of team){const cand=segs.filter(s=>{const dy=p.ay-s.yc;return dy>H*.5&&dy<H*3&&s.x0>p.ax-H*5&&s.x0<p.ax+H*6&&!(s.tok&&s.tok.type==='move');}).sort((a,b)=>b.yc-a.yc||a.x0-b.x0);
  const s=cand[0];if(s){const w=s.ws.map(w=>w.t).filter(t=>/[A-Za-zÀ-ÿ]{3,}/.test(t));p.nick=w.join(' ').trim();if(s.tok&&s.tok.type==='species')p.species=s.tok.v;}
  p.moves.sort((a,b)=>a.y-b.y);p.moves=p.moves.map(m=>m.v);}
 return team;}
// Descobre a espécie pela habilidade, item e golpes (dados do meta) quando a tela mostra só o apelido.
function inferSpecies(p,ctx){if(p.species)return p.species;const nickSp=bestMatch(toID(p.nick),ctx.D.species,.85);if(nickSp)return nickSp.v;
 let best=null;
 for(const mp of ctx.meta||[]){let sc=0;const ab=mp.abilities.map(a=>a[0]),it=mp.items.map(i=>i[0]),mv=mp.moves.map(m=>m[0]);
  if(ab.includes(p.ability))sc+=4;if(p.item&&it.includes(p.item))sc+=2;for(const m of p.moves)if(mv.includes(m))sc+=1.5;
  if(p.item&&/ite( [XYZ])?$/.test(p.item)){const stem=toID(p.item).slice(0,4);if(toID(mp.name).startsWith(stem))sc+=6;}
  if(!best||sc>best.sc)best={sc,name:mp.name};}
 for(const sp of Object.values(ctx.especies||{})){if(!(sp.a||[]).includes(p.ability))continue;let sc=4;if(p.item&&/ite( [XYZ])?$/.test(p.item)&&toID(sp.n).startsWith(toID(p.item).slice(0,4)))sc+=6;if(!best||sc>best.sc+.5)best={sc,name:sp.n};}
 return best&&best.sc>=5?best.name:'';}
// Aba Stats: espécie de cada painel e, para cada status, os dígitos lidos (valor final + stat points).
const LABELS=[['hp',['hp']],['atk',['attack','atack','attck']],['def',['defense','defence','defenses']],['spa',['spatk','spa','spak','spatka','spatt']],['spd',['spdef','spd','spdf']],['spe',['speed','speedd','sped']]];
function labelOf(id){for(const [k,al] of LABELS)for(const a of al){if(id===a)return k;}
 if(/^sp(a|at|atk|ak)/.test(id))return 'spa';if(/^sp(d|de|def)/.test(id))return 'spd';if(/^spe+d/.test(id))return 'spe';if(/^att?ack/.test(id))return 'atk';if(/^defen/.test(id))return 'def';return null;}
function parseStats(words,D){
 const {segs,H}=segments(words);
 const anchors=[];for(const s of segs){const c=classify(s,{moves:new Map(),items:new Map(),abilities:new Map(),species:D.species});if(c&&c.type==='species')anchors.push({species:c.v,x:c.x0,y:c.yc,raw:{}});}
 // todas as palavras com posição, em ordem de leitura por linha
 const ws=words.map(w=>({t:w.t,x0:w.x0,x1:w.x1,yc:(w.y0+w.y1)/2})).sort((a,b)=>a.yc-b.yc||a.x0-b.x0);
 const rows=[];for(const w of ws){const r=rows.find(r=>Math.abs(r.yc-w.yc)<H*.6);if(r)r.ws.push(w);else rows.push({yc:w.yc,ws:[w]});}
 for(const r of rows){r.ws.sort((a,b)=>a.x0-b.x0);const L=r.ws;
  for(let i=0;i<L.length;i++){let id=H_id(L[i].t),k=null,j=i;
   if(id==='sp'||id==='sp.'){const nid=H_id(L[i+1]&&L[i+1].t||'');k=labelOf('sp'+nid);j=i+1;}else k=labelOf(id);
   if(!k)continue;
   // dígitos depois do rótulo, até o próximo rótulo
   let dig='';for(let q=j+1;q<L.length;q++){const t=L[q].t;const tid=H_id(t);if(labelOf(tid)||tid==='sp')break;if(L[q].x0-L[q-1].x1>H*4&&dig.length>=3)break;dig+=t.replace(/[^0-9]/g,'');if(dig.length>=6)break;}
   let best=null;for(const a of anchors){if(a.y>r.yc-H*.3||r.yc-a.y>H*9)continue;if(a.x>L[i].x0+H*3)continue;if(!best||a.x>best.x)best=a;}
   if(best&&!best.raw[k])best.raw[k]=dig;}}
 anchors.sort((a,b)=>a.y-b.y||a.x-b.x);
 // agrupa linhas de painéis com y parecido (mesma fileira)
 return anchors;}
function H_id(t){return String(t||'').toLowerCase().replace(/[^a-z]/g,'');}
// Acha stat points e natureza que batem com os dígitos lidos. statFn(stat,sp,mult) devolve o status final.
function solveStats(raw,statFn){const ST=['hp','atk','def','spa','spd','spe'];const out={sp:{},mult:{},conf:{}};
 for(const k of ST){const dig=raw[k]||'';let best=null;
  for(const m of (k==='hp'?[1]:[1,1.1,0.9]))for(let sp=0;sp<=32;sp++){const v=statFn(k,sp,m);const cand=String(v)+String(sp);const d=dig?lev(dig,cand):9;const score=d+(m!==1?.3:0);if(!best||score<best.score)best={sp,m,score,d};}
  out.sp[k]=best.sp;out.mult[k]=best.m;out.conf[k]=best.d;}
 let plus=ST.find(k=>out.mult[k]>1),minus=ST.find(k=>out.mult[k]<1);
 // natureza vem em par: se só um lado apareceu, procura o outro onde a leitura fica menos pior
 const fix=(want)=>{let best=null;for(const k of ST){if(k==='hp'||k===plus||k===minus)continue;const dig=raw[k]||'';for(let sp=0;sp<=32;sp++){const cand=String(statFn(k,sp,want))+String(sp);const d=dig?lev(dig,cand):9;const extra=d-out.conf[k];if(!best||extra<best.extra||(extra===best.extra&&d<best.d))best={k,sp,d,extra};}}return best;};
 if(plus&&!minus){const b=fix(.9);if(b&&b.extra<=1){out.sp[b.k]=b.sp;out.mult[b.k]=.9;out.conf[b.k]=b.d;minus=b.k;}}
 if(minus&&!plus){const b=fix(1.1);if(b&&b.extra<=1){out.sp[b.k]=b.sp;out.mult[b.k]=1.1;out.conf[b.k]=b.d;plus=b.k;}}
 const NAT={atk:{def:'Lonely',spa:'Adamant',spd:'Naughty',spe:'Brave'},def:{atk:'Bold',spa:'Impish',spd:'Lax',spe:'Relaxed'},spa:{atk:'Modest',def:'Mild',spd:'Rash',spe:'Quiet'},spd:{atk:'Calm',def:'Gentle',spa:'Careful',spe:'Sassy'},spe:{atk:'Timid',def:'Hasty',spa:'Jolly',spd:'Naive'}};
 out.nature=plus&&minus&&NAT[plus]&&NAT[plus][minus]?NAT[plus][minus]:'Serious';
 out.total=ST.reduce((a,k)=>a+out.sp[k],0);return out;}
const NATURES=['Hardy','Lonely','Brave','Adamant','Naughty','Bold','Docile','Relaxed','Impish','Lax','Timid','Hasty','Serious','Jolly','Naive','Modest','Mild','Quiet','Bashful','Rash','Calm','Gentle','Sassy','Careful','Quirky'];
root.ImportTeam={toID,makeDict,segments,parseMoves,parseStats,solveStats,inferSpecies,bestMatch,NATURES};
})(typeof window!=='undefined'?window:globalThis);
