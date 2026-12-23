// Gera data/especies.json (nome, tipos, status base e habilidades de cada Pokémon do Champions)
const fs = require('fs');
global.window = global;
require(require('path').resolve(process.argv[2]));
const gen = calc.Generations.get(0);
const out = {};
for (const s of gen.species) {
  out[s.id] = { n: s.name, t: s.types, b: s.baseStats, a: Object.values(s.abilities || {}), ...(s.baseSpecies && s.baseSpecies !== s.name ? { base: s.baseSpecies } : {}) };
}
const items = [...gen.items].map(i => i.name).sort();
const moves = [...gen.moves].filter(m => m.name !== '(No Move)').map(m => m.name).sort();
const abilities = [...gen.abilities].map(a => a.name).sort();
const json = JSON.stringify({ especies: out, itens: items, golpes: moves, habilidades: abilities });
fs.writeFileSync(process.argv[3], json + '\n');
console.log('especies:', Object.keys(out).length, 'itens:', items.length, 'golpes:', moves.length);
