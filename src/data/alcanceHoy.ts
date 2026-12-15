/**
 * Zymplo · lo que la web dice del alcance de HOY (D-C1751 · decisiones 4, 5 y 8 de Carlos · 14-dic-2026)
 *
 * Una sola fuente para tres cosas que la web repetía en muchos sitios:
 *  1. Portugal está «pronto», no lanzado: la web dice 13 países (decisión 5).
 *  2. Argentina, Estados Unidos y Portugal no tienen ninguna ruta de emisión de notas o facturas en la app
 *     (`FISCAL_TRACKS`, `zymplo-mobile/constants/countryFeatures.ts`): ahí la promesa de emitir no se escribe (decisión 4).
 *  3. Fuera de Brasil el plan lo activa el equipo a mano: junto al precio va el aviso que ya dice la app (decisión 8;
 *     `zymplo-mobile/lib/elPlanSeActivaAManoSegunElPais.ts`, `constants/i18n.ts` y `i18nEn.ts`, claves `plans.aManoCuerpo*`).
 *
 * Los precios en moneda local siguen siendo los de R147 (`countries.ts`): esto no los toca.
 */
import type { CountrySlug } from './countries';

export type IdiomaWeb = 'es' | 'pt' | 'en';

/** Idioma de los textos de la página de cada país (Portugal escribe en portugués). */
export const idiomaDe = (slug: CountrySlug): IdiomaWeb =>
  slug === 'br' || slug === 'pt' ? 'pt' : slug === 'us' ? 'en' : 'es';

/** Países con página y ruta de emisión en la app: 11. Todos menos AR, US y PT. */
export const PAISES_SIN_RUTA_DE_NOTA: readonly CountrySlug[] = ['ar', 'us', 'pt'];
export const tieneRutaDeNota = (slug: CountrySlug): boolean => !PAISES_SIN_RUTA_DE_NOTA.includes(slug);

/** Portugal todavía no está lanzado. */
export const PORTUGAL_PRONTO: Record<IdiomaWeb, string> = {
  es: 'pronto',
  pt: 'em breve',
  en: 'coming soon',
};

/** Lo que dice la app a quien no está en Brasil (`plans.aManoCuerpoOtroPais`, sin el paso del correo). */
const PLAN_A_MANO: Record<IdiomaWeb, string> = {
  es: 'El equipo activa el plan a mano: todavía no hay cobro automático en tu país.',
  pt: 'A equipe ativa o plano na mão: ainda não há cobrança automática no seu país.',
  en: "Our team activates the plan by hand: there's no automatic charge in your country yet.",
};

/** Paraguay: la app lo dice en guaraníes (`plans.aManoCuerpo`). */
const PLAN_A_MANO_PY =
  'En Paraguay, el equipo activa el plan a mano y en guaraníes: todavía no hay cobro automático.';

/**
 * El aviso que va junto al precio. Brasil no lleva aviso: ahí el plan se cobra en la app.
 * Devuelve `null` para Brasil.
 */
export function planAMano(slug: CountrySlug): string | null {
  if (slug === 'br') return null;
  if (slug === 'py') return PLAN_A_MANO_PY;
  return PLAN_A_MANO[idiomaDe(slug)];
}
