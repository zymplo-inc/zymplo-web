#!/usr/bin/env bash
# Prueba de rotura de check-redirecciones: rompe una copia de dist/ de varias maneras y espera que el control falle.
# Uso (con dist/ ya armado): bash scripts/romper-check-redirecciones.sh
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
  npx tsx scripts/check-redirecciones.ts "$BANCO/dist" >/dev/null 2>&1
  local dio=$?
  if [ "$dio" = "$2" ]; then echo "  ✓ $1 · exit=$dio"; else echo "  ✗ $1 · exit=$dio · esperaba $2"; mal=1; fi
}

probar "control · dist sano" 0 "true"
for origen in app/dashboard app/agenda app/cobranzas app/gastos legal/delete-request privacy privacy/delete soporte support suporte terms; do
  probar "se va la regla de /$origen/" 1 "sed -i '\\#^/$origen/ #d' _redirects"
done
probar "se va la regla sin barra final" 1 "sed -i '\\#^/support #d' _redirects"
probar "la regla pasa a 302" 1 "sed -i 's#^\\(/terms/ .*\\) 301\$#\\1 302#' _redirects"
probar "la regla apunta a otro idioma" 1 "sed -i 's#^/suporte/ .*#/suporte/ /legal/support/ 301#' _redirects"
probar "una regla anterior la tapa" 1 "sed -i '1i /support* / 301' _redirects"
probar "falta la página de destino" 1 "rm legal/privacy/index.html"
probar "se borra la página intermedia" 1 "rm soporte/index.html"
for origen in legal/delete-request privacy privacy/delete soporte support suporte terms; do
  probar "en br se borra /$origen/" 1 "rm br/$origen/index.html"
done
for pais in ar bo br cl co cr ec es mx pe pt py us uy; do
  probar "en $pais se borra /support/" 1 "rm $pais/support/index.html"
done
probar "la de un país lleva al documento sin país" 1 "sed -i 's#url=/br/legal/support/#url=/legal/support/#' br/support/index.html"
probar "falta el documento de un país" 1 "rm py/legal/terms/index.html"
probar "aparece un país que el control no conoce" 1 "mkdir zz"
probar "no hay _redirects" 2 "rm _redirects"
exit $mal
