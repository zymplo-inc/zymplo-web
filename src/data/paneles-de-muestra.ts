/**
 * Paneles de muestra que se publicaban bajo `/app/` con un usuario y cifras fijos (D-WEB-PANEL-1, 26-dic-2026).
 * Ya no existen como páginas: cada dirección vieja lleva al inicio.
 *
 * El 301 de `public/_redirects` es RELATIVO (`/`): cada persona queda en el anfitrión en el que estaba. En `dist/` quedan
 * además como páginas de redirección (Astro las apunta a `https://zymplo.com/`), y tienen que quedar: el servidor del dominio principal copia `dist/app/` a lo publicado, así
 * que sin ellas los paneles viejos seguirían arriba.
 *
 * Quien las usa: `astro.config.mjs`, `scripts/escribir-redirects.ts` (301 real), `scripts/check-seo.ts` (canónica de
 * cada una) y `scripts/check-sin-paneles.ts` (candado).
 */
export const PANELES_DE_MUESTRA: readonly string[] = ['dashboard', 'agenda', 'cobranzas', 'gastos'];

export const REDIRECTS_DE_PANELES: Record<string, string> = {};
for (const panel of PANELES_DE_MUESTRA) REDIRECTS_DE_PANELES[`/app/${panel}/`] = '/';
