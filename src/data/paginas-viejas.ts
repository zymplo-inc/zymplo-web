/**
 * Páginas de la web vieja que ya no se publican como páginas: la web nueva (portada de cada país con su caja
 * «¿A qué te dedicás?», 267 rubros) las reemplaza. Cada una lleva a la portada de SU país, nunca a una que dé 404.
 *
 *   /{cc}/precios/            → https://{cc}.zymplo.com/    (los importes de la web nueva viven en la portada y en cada producto)
 *   /{cc}/onboarding/         → https://{cc}.zymplo.com/
 *   /{cc}/oficios/{oficio}/   → https://{cc}.zymplo.com/ (28 oficios × 14 países = 392; el oficio se busca en la caja de la portada)
 *
 * Quien las usa: `astro.config.mjs` (páginas de redirección, sirven en cualquier servidor), `scripts/escribir-redirects.ts`
 * (`public/_redirects`: 301 de verdad en Cloudflare Pages) y `scripts/check-seo.ts` (la canónica de cada una es su destino).
 * /legacy/, /v2/ y /v3/ no figuran acá: se quitaron (404 esperado). /app/login/ tampoco: es de la pantalla de ingreso.
 */
import { COUNTRY_SLUGS } from './countries';
import { OFICIO_SLUGS } from './oficios';

export const PAGINAS_VIEJAS: Record<string, string> = {};
for (const cc of COUNTRY_SLUGS) {
  const portada = `https://${cc}.zymplo.com/`;
  PAGINAS_VIEJAS[`/${cc}/precios/`] = portada;
  PAGINAS_VIEJAS[`/${cc}/onboarding/`] = portada;
  for (const oficio of OFICIO_SLUGS) PAGINAS_VIEJAS[`/${cc}/oficios/${oficio}/`] = portada;
}
