/**
 * Direcciones fijas que llevan a otra página. Cada una sale de dos maneras: como página intermedia de Astro (sirve en
 * cualquier servidor; el del dominio principal la copia) y como 301 en `public/_redirects` (Cloudflare Pages).
 * El 301 se suma a la página, no la reemplaza. Los paneles de `/app/` están en `paneles-de-muestra.ts`.
 *
 * Quien las usa: `astro.config.mjs`, `src/pages/privacy.astro`, `src/pages/terms.astro` y `scripts/escribir-redirects.ts`.
 * El control `scripts/check-redirecciones.ts` tiene su propia lista a propósito: si leyera ésta, quitar una no fallaría.
 */
// Las que `astro.config.mjs` declara en `redirects` (los motivos de cada una están ahí).
export const REDIRECTS_FIJOS = {
  '/legal/delete-request/': '/legal/delete-account/',
  '/privacy/delete/': '/legal/delete-account/',
  '/support/': '/legal/support/',
  '/soporte/': '/legal/support/',
  '/suporte/': '/pt/legal/support/',
};

// Las que redirigen desde su propia página en `src/pages/`.
export const REDIRECTS_DE_PAGINA = {
  '/privacy/': '/legal/privacy/',
  '/terms/': '/legal/terms/',
};

/**
 * Las mismas siete direcciones dentro de la carpeta de cada país (`/{país}/support/`, …): el documento legal al que lleva
 * cada una, que queda en el idioma del país. Quien las usa: `src/pages/[country]/[...alias].astro` y `scripts/check-seo.ts`.
 */
export const ALIAS_POR_PAIS = {
  'legal/delete-request': 'delete-account',
  'privacy': 'privacy',
  'privacy/delete': 'delete-account',
  'soporte': 'support',
  'support': 'support',
  'suporte': 'support',
  'terms': 'terms',
};
