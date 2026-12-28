#!/bin/sh
# Re-arma `web-nueva/` desde su fuente (un proyecto Next que no está en este repo) con el eslogan de src/data/eslogan.json.
# Uso: sh scripts/reexportar-web-nueva.sh <carpeta de la fuente>. Trabaja sobre una copia: la fuente no se toca.
set -eu
FUENTE=${1:?falta la carpeta de la fuente de la web nueva}
RAIZ=$(cd "$(dirname "$0")/.." && pwd)
grep -q NEXT_PUBLIC_ESLOGAN_ES "$FUENTE/lib/eslogan.ts" || { echo "La fuente no lee el eslogan de este repo (lib/eslogan.ts)"; exit 1; }
leer() { node -p 'require(process.argv[1])[process.argv[2]]' "$RAIZ/src/data/eslogan.json" "$1"; }
COPIA=$(mktemp -d)
cp -Rc "$FUENTE/." "$COPIA/" 2>/dev/null || cp -R "$FUENTE/." "$COPIA/"
rm -rf "$COPIA/out" "$COPIA/.next"
# Lo que un sitio estático no admite (lista de la fuente) sale de la copia.
if [ -f "$COPIA/.fuera-al-exportar" ]; then
  while IFS= read -r ruta; do [ -z "$ruta" ] || rm -rf "$COPIA/$ruta"; done < "$COPIA/.fuera-al-exportar"
fi
(
  cd "$COPIA"
  EXPORTAR=1 NEXT_PUBLIC_BASE= NEXT_PUBLIC_SITIO=https://zymplo.com NEXT_TELEMETRY_DISABLED=1 \
  NEXT_PUBLIC_ESLOGAN_ES="$(leer es)" NEXT_PUBLIC_ESLOGAN_ES_VOSEO="$(leer es_voseo)" NEXT_PUBLIC_ESLOGAN_PT="$(leer pt)" NEXT_PUBLIC_ESLOGAN_EN="$(leer en)" \
  ./node_modules/.bin/next build
)
rm -rf "$RAIZ/web-nueva"
cp -R "$COPIA/out" "$RAIZ/web-nueva"
rm -rf "$COPIA"
node "$RAIZ/scripts/sellar-imagenes.mjs" web
echo "web-nueva/ re-armada. Ahora: npm run build"
