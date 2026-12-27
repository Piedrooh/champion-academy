// Monta sw-arquivos.json: a lista de arquivos que o site guarda no aparelho para funcionar offline,
// com um resumo (hash) de cada um. O service worker (sw.js) baixa só o que mudou.
// O Manual fica de fora: ele tem um botão próprio para baixar.
import {readdirSync, statSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, relative} from 'node:path';

const RAIZ = new URL('..', import.meta.url).pathname;
const FORA = new Set(['.git', '.github', '.cache', '.gitignore', 'scripts', 'manual', 'node_modules', 'README.md', '.nojekyll', 'sw.js', 'sw-arquivos.json', 'previa']);
const arquivos = {};
function anda(dir){
  for(const nome of readdirSync(dir)){
    const p = join(dir, nome), rel = relative(RAIZ, p).split('\\').join('/');
    if(FORA.has(rel) || FORA.has(nome) && dir === RAIZ.replace(/\/$/, '')) continue;
    if(FORA.has(rel.split('/')[0])) continue;
    const st = statSync(p);
    if(st.isDirectory()) anda(p);
    else arquivos[rel] = createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 12);
  }
}
anda(RAIZ.replace(/\/$/, ''));
// A página do Manual entra, para mostrar o aviso e o botão mesmo sem internet.
arquivos['manual/index.html'] = createHash('sha1').update(readFileSync(join(RAIZ, 'manual/index.html'))).digest('hex').slice(0, 12);
const ordenado = Object.fromEntries(Object.entries(arquivos).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(RAIZ, 'sw-arquivos.json'), JSON.stringify({arquivos: ordenado}, null, 0) + '\n');
console.log(Object.keys(ordenado).length + ' arquivos na lista offline');
