#!/usr/bin/env bash
# Prueba de rotura de check-barrido: rompe una copia de dist/ de siete maneras y espera exit 1 en cada una.
# Uso (con dist/ ya armado): bash scripts/romper-check-barrido.sh
set -u
cd "$(dirname "$0")/.." || exit 2
[ -f dist/index.html ] || { echo "no hay dist/: correr npm run build"; exit 2; }
BANCO="$(mktemp -d)"
trap 'rm -rf "$BANCO"' EXIT
mal=0

probar() { # nombre · exit esperado · orden que rompe la copia
  rm -rf "$BANCO/dist"
  cp -r dist "$BANCO/dist"
  (cd "$BANCO/dist" && eval "$3")
  npx tsx scripts/check-barrido.ts "$BANCO/dist" >/dev/null 2>&1
  local dio=$?
  if [ "$dio" = "$2" ]; then echo "  ✓ $1 · exit=$dio"; else echo "  ✗ $1 · exit=$dio · esperaba $2"; mal=1; fi
}

probar "control · dist sano" 0 "true"
probar "vuelve dist/social/" 1 "mkdir -p social/c && echo '<html lang=es></html>' > social/c/index.html"
probar "se va la redirección de /social/*" 1 "sed -i '\\#^/social/\\*#d' _redirects"
probar "términos vuelven a /precios/" 1 "sed -i 's#https://py.zymplo.com/\\#precios#/py/precios/#' py/legal/terms/index.html"
probar "el texto pierde su enlace (queda el del pie)" 1 "sed -i 's#href=\"https://py.zymplo.com/\\#precios\"\\([^>]*\\)>ver precios#href=\"/py/\"\\1>ver precios#' py/legal/terms/index.html"
probar "falta el ingreso en portugués" 1 "rm pt/app/login/index.html"
probar "vuelve «forever free» en español" 1 "sed -i 's/gratis para siempre/forever free/' py/legal/terms/index.html"
probar "vuelve «Portugal, pronto»" 1 "sed -i 's/13 países\\./13 países (Portugal, pronto)./' legal/compliance/index.html"
exit $mal
