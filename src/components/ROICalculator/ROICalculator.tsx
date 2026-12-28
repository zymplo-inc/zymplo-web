/**
 * ROICalculator · sin contenido a propósito (2026-12-28).
 * El ahorro y el ROI salían de un factor fijo sin fuente. No se vuelve a mostrar una cifra
 * hasta que haya una medición que la respalde. Se conserva el componente porque
 * src/pages/[country]/index.astro lo importa.
 */
import type { Country } from '@data/countries';

interface Props {
  country: Country;
  dict: Record<string, string | undefined>;
}

export default function ROICalculator(_props: Props) {
  return null;
}
