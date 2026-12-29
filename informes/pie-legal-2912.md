Hecho: sí · páginas con pie nuevo: 120 de 120 · pie sin redes: antes 120, ahora 0 · pie con número fiscal: antes 115, ahora 0 · control nuevo: falla en main sí, pasa en la rama sí · build: ok · cabeza: 85954d3f1123 · base: 8a82288bc718

`cabeza` es el commit del código; este informe va en un commit posterior.

## Qué cambió
- Componente `src/components/Footer/PieViejas.astro` (es, pt, en): redes, enlaces y línea «© 2027» del pie de `web-nueva/`. Reemplaza el pie en 24 componentes legales, 15 páginas `legal/` y 3 de `social/`.
- `public/testers/`: son HTML estáticos (no pueden usar el componente). Llevan el pie escrito a mano. Las dos notas para quien prueba, que estaban dentro de `<footer>`, quedaron en la página, en un bloque `.cierre` con el mismo estilo.
- Control `scripts/check-pie.ts`, agregado al final de `npm run build`. No se tocó ningún control existente.

## Decisiones para revisar
- Los pies de `social/` tenían notas internas (rótulo de versión, metas, marca); salieron.
- Diferencias con el pie de la web nueva: sin logo, eslogan, botón grande de WhatsApp, selector de país e idioma ni tema. El de `testers/` es corto: redes, privacidad, condiciones, correo y ©.
- Los enlaces a productos y a la portada son absolutos (`check-seo` corre antes de que existan esas páginas) y van al subdominio del país cuando la página es de un país.
- `src/components/Footer/Footer.astro` y el pie de `src/pages/index.astro` no se tocaron: la web nueva reemplaza esas portadas y no salen en `dist/`.

## Controles
| Control | base (`origin/main`) | rama |
|---|---|---|
| `npm ci` y `npm run build` | ok | ok |
| `check-seo`, `check-web-nueva`, `check-rubros`, `check-sin-paneles` y pruebas previas del build | pasan | pasan |
| `check-pie` | falla | pasa |
| `validate:content` | 42 faltantes | 42 faltantes (no se arregló) |

`main` no trae `check-pie`: se corrió el de la rama sobre el `dist/` armado desde `origin/main`.

Salida en base (resumida):
```
🔴 check-pie: 396 páginas con pie · 120 sin TikTok, X o © 2027 · 115 con número fiscal
  · ar/legal/compliance/index.html: el pie no trae TikTok, X, © 2027
  · ar/legal/compliance/index.html: el pie trae un número fiscal (EIN)
```

Salida del build en la rama:
```
✅ check-seo: 566 páginas · canónicas propias OK · 130 con hreflang completo (14 locales) · sitemap OK · 0 links internos rotos · sin cifras fabricadas ni números prohibidos · candado 6: 95 páginas legales y h…
superponer-web-nueva: 345 archivos en la raíz (72 de página con su grupo de 44 alternates) · 3836 enlazados y 1056 propios (páginas con su canónica) en 14 países (enlaces duros; 144 del español de ar, py, uy salen…
✅ check-web-nueva: 276 páginas (18 × 15 sitios, sin el español de Portugal, más 12 de español bajo es/ en br y us) · cada una con su canónica y su og:url (una sola vez) y su grupo de 44 alternates (12144 direcci…
✅ check-rubros: 267 rubros en cada portada (6 páginas · es 267 · pt 267 · en 267), ids iguales a lote-267.csv, casos iguales, nombres de hasta 28 letras
check-sin-paneles: 829 páginas miradas · 4 paneles redirigidos · 2 nombres vigilados
✅ check-pie: 396 páginas con pie · todas con TikTok, X y © 2027 · 0 con número fiscal
```

Comparación de `dist/` base contra rama, sin contar `<footer>`: 121 páginas de `legal/`, `social/` y `testers/`; sólo cambian las 2 de `testers/` (las notas que salieron del `<footer>`). El texto de los documentos legales es igual. Todos los enlaces internos y a zymplo.com del pie nuevo existen en `dist/`.

## Archivos tocados
- package.json
- public/testers/br-2026-08-a7f3c1e9/es.html
- public/testers/br-2026-08-a7f3c1e9/index.html
- scripts/check-pie.ts
- src/components/Footer/PieViejas.astro
- src/components/Legal/Compliance/En.astro
- src/components/Legal/Compliance/Es.astro
- src/components/Legal/Compliance/Pt.astro
- src/components/Legal/Cookies/En.astro
- src/components/Legal/Cookies/Es.astro
- src/components/Legal/Cookies/Pt.astro
- src/components/Legal/DataDeletion/En.astro
- src/components/Legal/DataDeletion/Es.astro
- src/components/Legal/DataDeletion/Pt.astro
- src/components/Legal/DeleteAccount/En.astro
- src/components/Legal/DeleteAccount/Es.astro
- src/components/Legal/DeleteAccount/Pt.astro
- src/components/Legal/Dmca/En.astro
- src/components/Legal/Dmca/Es.astro
- src/components/Legal/Dmca/Pt.astro
- src/components/Legal/Privacy/En.astro
- src/components/Legal/Privacy/Es.astro
- src/components/Legal/Privacy/Pt.astro
- src/components/Legal/Support/En.astro
- src/components/Legal/Support/Es.astro
- src/components/Legal/Support/Pt.astro
- src/components/Legal/Terms/En.astro
- src/components/Legal/Terms/Es.astro
- src/components/Legal/Terms/Pt.astro
- src/pages/en/legal/compliance.astro
- src/pages/en/legal/cookies.astro
- src/pages/en/legal/delete-account.astro
- src/pages/en/legal/privacy.astro
- src/pages/en/legal/terms.astro
- src/pages/legal/compliance.astro
- src/pages/legal/cookies.astro
- src/pages/legal/delete-account.astro
- src/pages/legal/privacy.astro
- src/pages/legal/terms.astro
- src/pages/pt/legal/compliance.astro
- src/pages/pt/legal/cookies.astro
- src/pages/pt/legal/delete-account.astro
- src/pages/pt/legal/privacy.astro
- src/pages/pt/legal/terms.astro
- src/pages/social/c-radical/index.astro
- src/pages/social/c/index.astro
- src/pages/social/index.astro

## NO_PUDE_MEDIR
- El sitio publicado: sólo se midió el `dist/` local.
- Que las cuentas de redes existan y sean las correctas: se copiaron de `web-nueva/`. `src/data/countries.ts` todavía tiene otras direcciones de Instagram y X.
- Aspecto: se miró una página legal, una de `social/` y una de `testers/` a 375 px de ancho; no las 120, ni escritorio, ni modo oscuro.
