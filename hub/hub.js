// Peças comuns das páginas do Hub: barra do topo, idioma, música, sprites e dados.
(function(){
const BASE = new URL('..', document.currentScript.src).href; // raiz do site
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const H = window.HUB = {BASE, store, lang: store.get('ca-lang')||(/^pt/i.test(navigator.language||'pt')?'pt':'en'), musicOn: store.get('ca-musica')!=='off'};
H.t=(pt,en)=>H.lang==='pt'?pt:en;
H.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
H.toID=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'');
const HYPHEN_BASE=['ho-oh','porygon-z','kommo-o','jangmo-o','hakamo-o','chi-yu','chien-pao','ting-lu','wo-chien'];
H.spriteId=name=>{const n=String(name).toLowerCase().replace(/[’']/g,'').replace(/\./g,'').replace(/ /g,'');
 for(const b of HYPHEN_BASE)if(n===b||n.startsWith(b+'-')){const r=n.slice(b.length+1);return b.replace(/-/g,'')+(r?'-'+r.replace(/-/g,''):'');}
 const i=n.indexOf('-');return i<0?H.toID(n):H.toID(n.slice(0,i))+'-'+H.toID(n.slice(i+1));};
const SPR='https://play.pokemonshowdown.com/sprites/';
const SPR_FIX={'floette-eternal':'floette'};
// Sprites copiados para o site (sprites/home/) funcionam sem internet; os outros vêm do Showdown.
let LOCAL=null;try{const x=new XMLHttpRequest();x.open('GET',BASE+'data/sprites.json?h='+Math.floor(Date.now()/36e5),false);x.send();if(x.status===200)LOCAL=new Set(JSON.parse(x.responseText));}catch(e){}
H.sprite=(name,cls='spr',alt)=>{let id=H.spriteId(name);id=SPR_FIX[id]||id;const base=id.split('-')[0];
 const chain=[SPR+'home-centered/'+id+'.png',SPR+'gen5/'+id+'.png',SPR+'home-centered/'+base+'.png'];
 if(LOCAL&&LOCAL.has(id))chain.unshift(BASE+'sprites/home/'+id+'.png');else if(LOCAL&&LOCAL.has(base))chain.splice(2,0,BASE+'sprites/home/'+base+'.png');
 return `<img class="${cls}" src="${chain[0]}" data-f="${chain.slice(1).join('|')}" alt="${H.esc(alt??name)}" loading="lazy" onerror="HUB.fb(this)">`;};
H.fb=img=>{const f=(img.dataset.f||'').split('|').filter(Boolean);if(!f.length){img.onerror=null;img.style.visibility='hidden';return;}img.src=f.shift();img.dataset.f=f.join('|');};
const TYPES_PT={Normal:'Normal',Fire:'Fogo',Water:'Água',Electric:'Elétrico',Grass:'Planta',Ice:'Gelo',Fighting:'Lutador',Poison:'Veneno',Ground:'Terra',Flying:'Voador',Psychic:'Psíquico',Bug:'Inseto',Rock:'Pedra',Ghost:'Fantasma',Dragon:'Dragão',Dark:'Sombrio',Steel:'Aço',Fairy:'Fada'};
H.type=t=>`<span class="chip t-${t.toLowerCase()}">${H.lang==='pt'?(TYPES_PT[t]||t):t}</span>`;
H.json=async name=>{const v=Math.floor(Date.now()/36e5);const r=await fetch(BASE+'data/'+name+'?h='+v);if(!r.ok)throw new Error(name);return r.json();};
H.status=async()=>{try{return await H.json('status.json');}catch(e){return {};}};
let especies=null;H.especies=async()=>especies||(especies=await H.json('especies.json'));
H.date=(iso,opts={day:'2-digit',month:'2-digit',year:'numeric'})=>{if(!iso)return '';const d=new Date(iso.length===10?iso+'T12:00:00':iso);return d.toLocaleDateString(H.lang==='pt'?'pt-BR':'en-US',opts);};
H.ago=iso=>{if(!iso)return '';const m=Math.max(1,Math.round((Date.now()-new Date(iso))/6e4));if(m<60)return H.t(`há ${m} min`,`${m} min ago`);const h=Math.round(m/60);if(h<48)return H.t(`há ${h} h`,`${h} h ago`);return H.t(`há ${Math.round(h/24)} dias`,`${Math.round(h/24)} days ago`);};
let toastT;H.toast=msg=>{let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t);}t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2200);};
H.copy=async(text,msg)=>{try{await navigator.clipboard.writeText(text);}catch(e){const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}H.toast(msg||H.t('Copiado!','Copied!'));};

// Música do título: continua de onde parou quando troca de página.
const audio=new Audio(BASE+'hub/musica-titulo.mp3');audio.loop=true;audio.volume=.4;audio.preload='auto';H.audio=audio;
let started=false;
function play(){if(!H.musicOn)return;const t=+sessionStorage.getItem('ca-musica-t')||0;if(!started&&t)try{audio.currentTime=t}catch(e){}audio.play().then(()=>{started=true}).catch(()=>{});}
H.play=play;
const first=()=>{play();removeEventListener('pointerdown',first,true);removeEventListener('keydown',first,true);};
addEventListener('pointerdown',first,true);addEventListener('keydown',first,true);
addEventListener('pagehide',()=>{if(started)sessionStorage.setItem('ca-musica-t',audio.currentTime);});
setInterval(()=>{if(started&&!audio.paused)sessionStorage.setItem('ca-musica-t',audio.currentTime);},2000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else if(started)play();});

// Barra do topo
H.mount=page=>{H.page=page;
 if(page.estadio!==false){document.body.classList.add('estadio');const f=document.createElement('footer');f.className='sfoot';f.id='hbFoot';document.body.appendChild(f);}
 if(page.art){const bg=document.createElement('div');bg.className='pbg';bg.style.backgroundImage=`url(${BASE}hub/art/${page.art}.webp)`;const v=document.createElement('div');v.className='pveil';document.body.prepend(v);document.body.prepend(bg);}
 const top=document.createElement('header');top.className='top';
 top.innerHTML=`<a class="back" href="${BASE}"><img src="${BASE}hub/logo.webp" alt=""><span id="hbBack"></span></a><h1 id="hbTitle"></h1><button class="tbtn" id="hbLang" type="button"><b data-l="pt">PT</b> / <b data-l="en">EN</b></button><button class="tbtn" id="hbMus" type="button"></button>`;
 document.body.prepend(top);
 document.getElementById('hbLang').onclick=()=>{H.lang=H.lang==='pt'?'en':'pt';store.set('ca-lang',H.lang);H.render();};
 document.getElementById('hbMus').onclick=()=>{H.musicOn=!H.musicOn;store.set('ca-musica',H.musicOn?'on':'off');if(H.musicOn){started=true;play();}else audio.pause();H.render();};
 H.render();};
H.render=()=>{const p=H.page;document.documentElement.lang=H.lang==='pt'?'pt-BR':'en';
 document.getElementById('hbBack').textContent=H.t('Hub','Hub');
 document.getElementById('hbTitle').innerHTML=H.esc(p.titulo[H.lang])+'';
 document.title=p.titulo[H.lang]+' · Champion Academy';
 const m=document.getElementById('hbMus');m.innerHTML='♪<span class="ml"> '+(H.musicOn?H.t('Música ligada','Music on'):H.t('Música desligada','Music off'))+'</span>';m.title=H.musicOn?H.t('Desligar a música','Turn music off'):H.t('Ligar a música','Turn music on');m.classList.toggle('off',!H.musicOn);
 document.querySelectorAll('#hbLang b').forEach(b=>b.classList.toggle('on',b.dataset.l===H.lang));
 const ft=document.getElementById('hbFoot');if(ft)ft.innerHTML=`<div><img src="${BASE}hub/logo.webp" alt="Champion Academy"><p>${H.t('Projeto de fã, sem ligação com a Nintendo, a The Pokémon Company ou a Game Freak.','Fan project, not affiliated with Nintendo, The Pokémon Company or Game Freak.')}</p></div><div><h4>${H.t('Aprender','Learn')}</h4><a href="${BASE}mundo/">${H.t('Mundo Pokémon','Pokémon World')}</a><a href="${BASE}academia.html">${H.t('Academia','Academy')}</a><a href="${BASE}treino/">${H.t('Treino','Practice')}</a><a href="${BASE}manual/">${H.t('Manual','Manual')}</a></div><div><h4>${H.t('Competir','Compete')}</h4><a href="${BASE}meta/">${H.t('Painel do meta','Meta dashboard')}</a><a href="${BASE}times/">${H.t('Times prontos','Ready teams')}</a><a href="${BASE}montador/">${H.t('Montador de times','Team builder')}</a><a href="${BASE}calculadora/">${H.t('Calculadora','Calculator')}</a><a href="${BASE}arena/">Arena</a></div>`;
 if(p.render)p.render();};
// Placar: H.placar('41,8%') devolve o número; ele vira dígito a dígito quando aparece na tela, uma vez por valor.
const COL=Array.from({length:10},(_,i)=>`<i>${i}</i>`).join('');
H.placar=(txt,cls='')=>{txt=String(txt);return `<span class="sb ${cls}" data-v="${H.esc(txt)}" aria-label="${H.esc(txt)}">${[...txt].map(c=>/\d/.test(c)?`<span class="d" aria-hidden="true"><span>${COL}</span></span>`:`<span aria-hidden="true">${H.esc(c)}</span>`).join('')}</span>`;};
const jaViu=new Set(),calmo=matchMedia('(prefers-reduced-motion:reduce)');
const virar=el=>{const v=el.dataset.v;if(calmo.matches||jaViu.has(v+(el.dataset.k||''))){el.textContent=v;return;}jaViu.add(v+(el.dataset.k||''));
 const ds=[...v].filter(c=>/\d/.test(c)),cols=el.querySelectorAll('.d>span');
 cols.forEach((c,j)=>setTimeout(()=>c.style.setProperty('--y',`-${ds[j]}em`),40+j*45));
 setTimeout(()=>{el.textContent=v;},40+cols.length*45+460);};
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);virar(e.target);}})):null;
let agendado=0;
const varrer=()=>{agendado=0;document.querySelectorAll('.sb[data-v]:not(.ok)').forEach(el=>{el.classList.add('ok');io?io.observe(el):virar(el);});};
new MutationObserver(()=>{if(!agendado)agendado=requestAnimationFrame(varrer);}).observe(document.documentElement,{childList:true,subtree:true});
H.led=(pct,n=20)=>{const on=Math.round(Math.max(0,Math.min(100,pct))/100*n);return `<span class="led" style="grid-template-columns:repeat(${n},1fr)">${Array.from({length:n},(_,i)=>`<i${i<on?' class="on"':''}></i>`).join('')}</span>`;};
// Abas do painel do meta: Mais usados, Tier list, Guias
// Guarda o site no aparelho para funcionar sem internet (sw.js)
if('serviceWorker' in navigator)addEventListener('load',()=>{navigator.serviceWorker.register(BASE+'sw.js').then(r=>{const w=navigator.serviceWorker.controller||r.active;if(w)w.postMessage({tipo:'encher'});}).catch(()=>{});});
H.metaTabs=on=>{const T=[['meta',['Mais usados','Most used']],['tier',['Tier list','Tier list']],['guia',['Guias','Guides']]];
 return `<nav class="mtabs">${T.map(([k,n])=>`<a class="mtab${k===on?' on':''}" href="${BASE}${k}/">${H.t(n[0],n[1])}</a>`).join('')}</nav>`;};
})();
