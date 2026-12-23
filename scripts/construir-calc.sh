#!/usr/bin/env bash
# Baixa o código mais recente da calculadora da Smogon (smogon/damage-calc),
# compila e gera calculadora/calc.min.js e data/especies.json.
# Roda toda semana no GitHub Actions para pegar regulações novas (Pokémon, megas, itens).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
curl -sSL https://codeload.github.com/smogon/damage-calc/tar.gz/refs/heads/master | tar xz -C "$TMP"
cd "$TMP/damage-calc-master/calc"
npm install --ignore-scripts --no-audit --no-fund --silent typescript@4.9.5 @types/node@18 esbuild@0.24 >/dev/null
npx tsc -p .
cat > entrada.js <<'JS'
const c = require('./dist/index.js');
window.calc = {Generations: c.Generations, Pokemon: c.Pokemon, Move: c.Move, Field: c.Field, Side: c.Side, calculate: c.calculate, toID: c.toID};
JS
npx esbuild entrada.js --bundle --minify --platform=browser --outfile="$RAIZ/calculadora/calc.min.js" --log-level=warning
node "$RAIZ/scripts/especies.cjs" "$RAIZ/calculadora/calc.min.js" "$RAIZ/data/especies.json"
rm -rf "$TMP"
