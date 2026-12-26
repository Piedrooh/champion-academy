/* Controle (Xbox e outros): direcional/analógico move, A entra, B volta, LB/RB troca de aba, Start vai ao Hub.
   No Edge do Xbox, pede ao navegador para entregar o controle à página em vez de virar cursor de mouse. */
(()=>{
'use strict';
try{ if('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation='gamepad'; }catch(e){}
const HUB=new URL('..',document.currentScript.src).href;
const SETAS=document.documentElement.dataset.ctl==='setas';
const FOCO='a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const st=document.createElement('style');
st.textContent='html.ctl :focus{outline:var(--ring,3px solid #d4e83a)!important;outline-offset:var(--ring-off,2px)!important}html.ctl{cursor:none}';
document.head.appendChild(st);
const visivel=el=>{const r=el.getBoundingClientRect();if(!r.width||!r.height)return false;const cs=getComputedStyle(el);return cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.05&&!el.closest('[inert],[aria-hidden="true"]');};
const alvos=()=>[...document.querySelectorAll(FOCO)].filter(visivel);
const tecla=k=>{const o={key:k,code:k,bubbles:true,cancelable:true};const t=document.activeElement&&document.activeElement!==document.body?document.activeElement:document;t.dispatchEvent(new KeyboardEvent('keydown',o));t.dispatchEvent(new KeyboardEvent('keyup',o));};
function mover(dx,dy){
  if(SETAS){tecla(dy<0?'ArrowUp':dy>0?'ArrowDown':dx<0?'ArrowLeft':'ArrowRight');return;}
  const lista=alvos(); if(!lista.length){scrollBy({top:dy*innerHeight*.4,left:dx*innerWidth*.4,behavior:'smooth'});return;}
  const at=document.activeElement;
  if(!at||at===document.body||!lista.includes(at)){
    const vis=lista.filter(e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;});
    (vis[0]||lista[0]).focus({preventScroll:false});return;
  }
  const a=at.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;
  let melhor=null,nota=Infinity;
  for(const el of lista){ if(el===at)continue;
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,vx=x-ax,vy=y-ay;
    const prim=dx?vx*dx:vy*dy; if(prim<=4)continue;
    const lat=dx?Math.abs(vy):Math.abs(vx);
    const s=prim+lat*2.5; if(s<nota){nota=s;melhor=el;} }
  if(melhor){melhor.focus({preventScroll:true});melhor.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});}
  else scrollBy({top:dy*innerHeight*.4,behavior:'smooth'});
}
function entrar(){
  const el=document.activeElement;
  if(!el||el===document.body||(SETAS&&!el.matches('a,button'))){tecla('Enter');return;}
  if(el.matches('input[type=text],input[type=search],input:not([type]),textarea')){el.focus();return;}
  if(el.matches('select')){try{el.showPicker();}catch(e){el.click();}return;}
  el.click();
}
function voltar(){
  const aberto=document.querySelector('dialog[open],.modal.on,.ov.on,.sheet.on');
  if(aberto){tecla('Escape');const f=aberto.querySelector('.x,.close,[data-fechar]');if(f)f.click();return;}
  if(document.activeElement&&document.activeElement.matches('input,textarea,select')){document.activeElement.blur();return;}
  if(SETAS)return;
  if(history.length>1)history.back();else location.href=HUB;
}
function aba(d){
  const abas=[...document.querySelectorAll('.mtab,.tab,[role=tab]')].filter(visivel); if(!abas.length)return;
  let i=abas.findIndex(t=>t.classList.contains('on')||t.getAttribute('aria-selected')==='true'); if(i<0)i=0;
  const n=abas[(i+d+abas.length)%abas.length]; n.focus(); n.click();
}
const ACOES={0:entrar,1:voltar,4:()=>aba(-1),5:()=>aba(1),9:()=>{location.href=HUB;},12:()=>mover(0,-1),13:()=>mover(0,1),14:()=>mover(-1,0),15:()=>mover(1,0)};
const REPETE=new Set([12,13,14,15]);
const estado={}; let rodando=false;
function quadro(t){
  const pads=navigator.getGamepads?[...navigator.getGamepads()].filter(Boolean):[];
  if(!pads.length){rodando=false;return;}
  const p=pads[0],b=p.buttons.map(x=>x.pressed),ax=p.axes||[];
  if(ax[1]<-.55)b[12]=true; if(ax[1]>.55)b[13]=true; if(ax[0]<-.55)b[14]=true; if(ax[0]>.55)b[15]=true;
  if(ax[3]!==undefined&&Math.abs(ax[3])>.3)scrollBy(0,ax[3]*18);
  for(const k in ACOES){const on=!!b[k],s=estado[k]||(estado[k]={on:false,prox:0});
    if(on&&!s.on){document.documentElement.classList.add('ctl');ACOES[k]();s.prox=t+380;}
    else if(on&&REPETE.has(+k)&&t>=s.prox){ACOES[k]();s.prox=t+130;}
    s.on=on;}
  requestAnimationFrame(quadro);
}
function ligar(){if(!rodando){rodando=true;requestAnimationFrame(quadro);}}
addEventListener('gamepadconnected',ligar);
if(navigator.getGamepads&&[...navigator.getGamepads()].some(Boolean))ligar();
addEventListener('mousemove',()=>document.documentElement.classList.remove('ctl'),{passive:true});
})();
