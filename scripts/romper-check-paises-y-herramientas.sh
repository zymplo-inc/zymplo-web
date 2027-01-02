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
# Excepciones: la frase pasa sólo en su archivo y sólo escrita así; la que ya no está en su archivo se cobra.
F=dist/en/zymplo/index.html
cp "$F" "$BANCO/copia"
ROTO="$F"
rm "$F" && cp "$BANCO/copia" "$F" && printf '\n<p>27 países de la Unión Europea</p>\n' >> "$F"
anotar() { printf '27 países de la Unión Europea | %s | prueba\n' "$1" > "$BANCO/excepciones.txt"; }
con_excepcion() { EXCEPCIONES_DE_CIFRAS="$BANCO/excepciones.txt" control; }
anotar en/zymplo/index.html
if con_excepcion; then echo "✅ excepción en su archivo: el control pasa"; else echo "❌ excepción en su archivo: el control falla"; fallas=1; fi
printf '\n<p>13 países</p>\n' >> "$F"
if con_excepcion; then echo "❌ otra cifra junto a la excepción: el control pasó"; fallas=1; else echo "✅ otra cifra junto a la excepción: el control falla"; fi
anotar AGENTS.md
if con_excepcion; then echo "❌ excepción de otro archivo: el control pasó"; fallas=1; else echo "✅ excepción de otro archivo: el control falla"; fi
restaurar
anotar en/zymplo/index.html
if con_excepcion; then echo "❌ excepción vieja: el control pasó"; fallas=1; else echo "✅ excepción vieja: el control falla"; fi

control || { echo "❌ el control no volvió a pasar"; exit 1; }
exit $fallas
