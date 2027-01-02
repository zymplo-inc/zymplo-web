#!/bin/bash
# Prueba de rotura de check-numero-de-rubros: rompe dist/ (ya armado con `npm run build`) de cuatro maneras y exige que el control
# falle en cada una; al final, con dist/ como estaba, que pase. Deja los archivos como los encontró.
set -u
cd "$(dirname "$0")/.."
[ -f dist/en/index.html ] || { echo "❌ no hay dist/: correr antes npm run build"; exit 1; }
control() { npx tsx scripts/check-numero-de-rubros.ts >/dev/null 2>&1; }
fallas=0
esperar_rojo() { if control; then echo "❌ $1: el control pasó"; fallas=1; else echo "✅ $1: el control falla"; fi; }

control || { echo "❌ el control ya falla sin romper nada"; exit 1; }

# 1 · un número escrito a mano en una página
P=dist/en/zymplo/index.html
cp "$P" /tmp/rotura.bak && rm "$P" && sed 's|</body>|<p>+262 trades</p></body>|' /tmp/rotura.bak > "$P"
esperar_rojo "número de rubros escrito a mano"
mv /tmp/rotura.bak "$P"

# 2 · la página de un rubro que no está en la medición
mkdir -p dist/rubros/rubro-inventado
echo '<!DOCTYPE html><html lang="es"><body data-rubro="rubro-inventado">x</body></html>' > dist/rubros/rubro-inventado/index.html
esperar_rojo "página de un rubro que no está en la medición"
rm -r dist/rubros/rubro-inventado

# 3 · la medición cambia y la web no se volvió a armar
node -e 'const f=require("fs"),d=JSON.parse(f.readFileSync("src/data/rubros-usables.json"));d.rubros.pop();d.total--;f.writeFileSync("/tmp/rotura.json",JSON.stringify(d))'
if RUBROS_USABLES_JSON=/tmp/rotura.json npx tsx scripts/check-numero-de-rubros.ts >/dev/null 2>&1; then echo "❌ medición distinta: el control pasó"; fallas=1; else echo "✅ medición distinta: el control falla"; fi
rm /tmp/rotura.json

# 4 · una portada sin la cifra ni la fecha
P=dist/pt/index.html
cp "$P" /tmp/rotura.bak && rm "$P" && sed 's/ramos com as funções necessárias já ativadas/coisas/g' /tmp/rotura.bak > "$P"
esperar_rojo "portada sin la cifra"
mv /tmp/rotura.bak "$P"

control || { echo "❌ el control no volvió a pasar"; exit 1; }
exit $fallas
