#!/bin/bash
# Prueba de rotura de check-paises-y-herramientas: planta cifras en dist/ (ya armado con `npm run build`) y exige que el control
# falle con cada una; al final, con dist/ como estaba, que pase. Restaura también si se corta a la mitad.
set -u
cd "$(dirname "$0")/.." || exit 2
[ -f dist/en/index.html ] || { echo "❌ no hay dist/: correr antes npm run build"; exit 1; }
control() { npx tsx scripts/check-paises-y-herramientas.ts >/dev/null 2>&1; }
BANCO="$(mktemp -d)"
ROTO=""
restaurar() { if [ -n "$ROTO" ]; then rm -f "$ROTO" && cp "$BANCO/copia" "$ROTO"; ROTO=""; fi; }
trap 'restaurar; rm -rf "$BANCO"' EXIT
trap 'exit 130' INT TERM
fallas=0

control || { echo "❌ el control ya falla sin romper nada"; exit 1; }
for F in dist/en/zymplo/index.html dist/AGENTS.md; do
  for forma in "13 países" "13 countries" "trece países" "<div>13</div><div>countries</div>" "Países: 13" \
    "cinco herramientas" "cinco ferramentas" "five tools" "5&#160;tools" "herramientas (5)"; do
    cp "$F" "$BANCO/copia"
    ROTO="$F"
    # Puede ser un enlace duro compartido con otra portada: se escribe un archivo propio.
    rm "$F" && cp "$BANCO/copia" "$F" && printf '\n<p>%s</p>\n' "$forma" >> "$F"
    if control; then echo "❌ «$forma» en $F: el control pasó"; fallas=1; else echo "✅ «$forma» en $F: el control falla"; fi
    restaurar
  done
done
control || { echo "❌ el control no volvió a pasar"; exit 1; }
exit $fallas
