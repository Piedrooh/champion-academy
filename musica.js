/* Champion Academy · trilha sonora
   Toca as faixas da OST do Pokémon Champions por um player do YouTube escondido.
   Uso em qualquer página: script src="musica.js" com data-faixa="titulo"
   (no Manual: script src="../musica.js" com data-faixa="gym")
   API: window.Musica.tocar('arena'), window.Musica.parar(), window.Musica.ligado() */
(function(){
  if(window.Musica) return;
  const FAIXAS = {
    titulo:'t3dg6PCohYk',      // 01 Title Screen
    gym:'v0pnbAPYgps',         // 02 Gym Theme
    wcs:'KBDZIN8Rte8',         // 06 WCS Theme
    resultado:'U2g-qQguviU',   // 07 Match Result
    tutorial:'n1DJfbp08X8',    // 08 Battle Tutorial Theme
    arena:'ONn_rSIYNvI',       // 09 Battle Arena Theme
    champions:'todetQqsa5c',   // 10 Champions Battle Theme
    champions2:'xsquIYRK_pY',  // 11 Champions Battle 2
    team:'gYpBPKSzgrI',        // 12 Team Select
    treino:'tYtD7G-bYBM'       // 16 Training Menu
  };
  const VOL = 35, KEY = 'ca-musica';
  const me = document.currentScript;
  let atual = (me && me.dataset && me.dataset.faixa) || null;
  let on = true; try{ on = localStorage.getItem(KEY)!=='off'; }catch(e){}
  let player = null, pronto = false, carregando = false, tocandoId = null, gesto = false, fadeT = null, btn = null;

  let EN = false; try{ const l=localStorage.getItem('ca-lang'); EN = l ? l==='en' : !/^pt/i.test(navigator.language||''); }catch(e){}
  function rotulo(){ return EN ? (on ? '♪ Music on' : '♪ Music off') : (on ? '♪ Música ligada' : '♪ Música desligada'); }
  function desenhaBotao(){
    if(btn || !document.body) return;
    btn = document.createElement('button');
    btn.type='button'; btn.className='ca-musica-btn'; btn.title=EN?'Turn the soundtrack on or off':'Ligar ou desligar a trilha sonora';
    btn.textContent = rotulo();
    btn.addEventListener('click', ev=>{ ev.stopPropagation(); alternar(); });
    const st = document.createElement('style');
    st.textContent = '.ca-musica-btn{position:fixed;left:14px;bottom:14px;z-index:45;font:700 12px/1 system-ui,sans-serif;letter-spacing:.3px;padding:9px 14px;border-radius:999px;border:1px solid rgba(56,225,255,.7);background:rgba(11,16,51,.88);color:#38e1ff;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,.35)}.ca-musica-btn.off{color:#9aa3c7;border-color:rgba(154,163,199,.5)}@media (hover:hover){.ca-musica-btn:hover{background:#38e1ff;color:#0b1033}}@media(max-width:640px){.ca-musica-btn{position:absolute;left:auto;bottom:auto;top:calc(8px + env(safe-area-inset-top));right:calc(8px + env(safe-area-inset-right));width:40px;height:40px;padding:0;font-size:0;display:flex;align-items:center;justify-content:center}.ca-musica-btn::before{content:"\\266A";font-size:20px}.ca-musica-btn.off::after{content:"";position:absolute;width:26px;height:2px;background:currentColor;transform:rotate(-45deg)}}#ca-musica-yt{position:fixed;left:-10000px;top:0;width:200px;height:200px;opacity:0;pointer-events:none}';
    document.head.append(st);
    document.body.append(btn);
    btn.classList.toggle('off', !on);
  }
  function carregaApi(){
    if(carregando || !on || !gesto) return;
    carregando = true;
    const box = document.createElement('div'); box.id='ca-musica-yt';
    const alvo = document.createElement('div'); alvo.id='ca-musica-yt-player'; box.append(alvo);
    document.body.append(box);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function(){
      if(typeof prev==='function') try{ prev(); }catch(e){}
      try{
        player = new YT.Player('ca-musica-yt-player', {
          width:200, height:200,
          playerVars:{origin:location.origin, autoplay:0, controls:0, disablekb:1, fs:0, rel:0, playsinline:1, iv_load_policy:3},
          events:{
            onReady:()=>{ pronto=true; player.setVolume(VOL); aplica(); },
            onStateChange:e=>{ if(e.data===0){ player.seekTo(0,true); player.playVideo(); } }
          }
        });
      }catch(e){}
    };
    const s = document.createElement('script'); s.src='https://www.youtube.com/iframe_api'; s.async=true;
    document.head.append(s);
  }
  function fade(alvoVol, ms, fim){
    clearInterval(fadeT);
    if(!player || !player.getVolume){ if(fim) fim(); return; }
    let v = player.getVolume(); const passos = 10, d = (alvoVol - v)/passos; let i=0;
    fadeT = setInterval(()=>{ i++; v += d; try{ player.setVolume(Math.max(0,Math.min(100,Math.round(v)))); }catch(e){} if(i>=passos){ clearInterval(fadeT); if(fim) fim(); } }, ms/passos);
  }
  function aplica(){
    if(!pronto || !player) return;
    if(!on || !atual || !FAIXAS[atual]){ fade(0,400,()=>{ try{ player.pauseVideo(); }catch(e){} }); return; }
    const id = FAIXAS[atual];
    if(id===tocandoId){ try{ if(player.getPlayerState()!==1){ player.playVideo(); } }catch(e){} fade(VOL,500); return; }
    const troca = ()=>{ tocandoId=id; try{ player.setVolume(0); player.loadVideoById(id); player.playVideo(); }catch(e){} setTimeout(()=>fade(VOL,1200),300); };
    if(tocandoId) fade(0,500,troca); else troca();
  }
  function tocar(faixa){ atual = faixa; if(gesto) { carregaApi(); aplica(); } }
  function parar(){ atual = null; aplica(); }
  function alternar(){
    on = !on; try{ localStorage.setItem(KEY, on?'on':'off'); }catch(e){}
    if(btn){ btn.textContent = rotulo(); btn.classList.toggle('off', !on); }
    gesto = true; carregaApi(); aplica();
  }
  // navegadores só deixam tocar som depois do primeiro clique ou toque na página
  function primeiroGesto(){ if(gesto) return; gesto = true; carregaApi(); aplica(); }
  ['pointerdown','keydown','touchstart'].forEach(t=>window.addEventListener(t, primeiroGesto, {capture:true, passive:true}));
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', desenhaBotao); else desenhaBotao();
  window.Musica = { tocar, parar, ligado:()=>on, faixas:FAIXAS };
})();
