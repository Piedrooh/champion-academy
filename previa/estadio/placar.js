// Número de placar: cada dígito é uma coluna 0-9 que rola até o valor (vira como placar de estádio).
window.Placar=(function(){
 const col=()=>{let s='';for(let i=0;i<10;i++)s+=`<i>${i}</i>`;return s;};
 function html(txt,cls=''){return `<span class="sb ${cls}" data-v="${txt}" aria-label="${txt}">${[...String(txt)].map(c=>/\d/.test(c)?`<span class="d" aria-hidden="true"><span style="--y:0em">${col()}</span></span>`:`<span class="s" aria-hidden="true">${c}</span>`).join('')}</span>`;}
 function play(root=document){const els=root.querySelectorAll('.sb[data-v]');els.forEach((el,k)=>{const ds=[...el.dataset.v].filter(c=>/\d/.test(c));const cols=el.querySelectorAll('.d>span');
  cols.forEach((c,j)=>{setTimeout(()=>{c.style.setProperty('--y',`-${ds[j]}em`);},60+j*40+k*30);});
  // depois de virar, troca pelas cifras normais, para não sobrar espaço entre dígitos estreitos
  setTimeout(()=>{el.textContent=el.dataset.v;},60+cols.length*40+k*30+520);});}
 return {html,play};})();
