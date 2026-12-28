// Privacidad y términos: la versión nueva rige 30 días después de publicada (lo promete la propia política).
// Completar al publicar, en formato AAAA-MM-DD. Es el único lugar.
export const PUBLICADA: string = '';

export function vigenteDesde(lang: 'es' | 'en' | 'pt'): string {
  if (!PUBLICADA) {
    return { es: '30 días después de publicada', en: '30 days after publication', pt: '30 dias depois de publicada' }[lang];
  }
  const d = new Date(`${PUBLICADA}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString().slice(0, 10);
}
