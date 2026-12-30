#!/usr/bin/env bash
# Prueba de rotura de check-barrido: rompe una copia de dist/ de varias maneras y espera exit 1 en cada una.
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
probar "ingreso en portugués con el saludo en español" 1 "sed -i 's/>Boas-vindas</>Bienvenido</' pt/app/login/index.html"
probar "ingreso en portugués con el error en español" 1 "sed -i 's/data-error=\"[^\"]*\"/data-error=\"Error · probá de nuevo en unos segundos\"/' pt/app/login/index.html"
probar "ingreso en inglés sin botón" 1 "sed -i 's#<button[^>]*>[^<]*</button>##' en/app/login/index.html"
probar "el patrón del teléfono vuelve a ser inválido" 1 "sed -i 's/pattern=\"[^\"]*\"/pattern=\"+?[0-9]{8,15}\"/' app/login/index.html"
probar "calendarios publicados con otro nombre" 1 "echo '<html lang=es><title>Zymplo · Social media templates</title></html>' > calendario.html"
probar "enlace a /social/ desde privacidad" 1 "sed -i 's#</body>#<a href=\"/social/\">x</a></body>#' legal/privacy/index.html"
probar "enlace a /precios/ desde privacidad" 1 "sed -i 's#</body>#<a href=\"https://zymplo.com/precios/\">x</a></body>#' legal/privacy/index.html"
probar "vuelve «free forever» en español" 1 "sed -i 's/gratis para siempre/free forever/' py/legal/terms/index.html"
probar "vuelve «próximamente Portugal»" 1 "sed -i 's/13 países\\./13 países, próximamente Portugal./' legal/compliance/index.html"
probar "el anuncio vuelve en AGENTS.md" 1 "echo '13 countries · Portugal coming soon' >> AGENTS.md"
probar "la vuelta promete de más" 1 "sed -i 's/Assim que o pagamento for aprovado, a gente confirma pelo WhatsApp/Seu plano já está ativo/' pt/pago/listo/index.html"
probar "falta la vuelta del cliente de un negocio" 1 "rm en/pago/cobro/cancelado/index.html"
probar "el cliente de un negocio recibe el botón a Zymplo" 1 "sed -i 's#</main>#<a href=\"https://wa.me/1\">x</a></main>#' pago/cobro/cancelado/index.html"
exit $mal
