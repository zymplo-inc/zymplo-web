/**
 * Los títulos de las dos partes de `/todos-los-rubros/`, todos en este archivo. Ninguno habla en segunda persona: el español
 * sirve igual donde se vosea (Paraguay, Argentina y Uruguay).
 */
import type { Idioma } from './rubros-investigados';

export const PARTES: Record<Idioma, { cubiertos: string; resto: string }> = {
  es: { cubiertos: 'Los que Zymplo ya cubre con todo lo que necesitan', resto: 'Los demás, con lo básico que Zymplo ya hace por cualquier rubro' },
  pt: { cubiertos: 'Os que a Zymplo já atende com tudo o que precisam', resto: 'Os demais, com o básico que a Zymplo já faz por qualquer ramo' },
  en: { cubiertos: 'Trades Zymplo already covers with everything they need', resto: 'All the others, with the basics Zymplo already does for any trade' },
};
