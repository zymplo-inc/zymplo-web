/**
 * Control de las guías de redes (dist/**\/social/**).
 *
 * Falla si falta alguna de las 9 páginas, si una página de redes no lleva noindex, o si su texto
 * visible, sus meta o sus atributos de texto traen un nombre de `social-vetadas.txt`, un importe
 * o un porcentaje. Estilos y guiones no se miran: no son texto que alguien lea.
 *
 * Uso: tsx scripts/check-social.ts [carpeta del armado]
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = process.argv[2] ?? 'dist';
const GUIAS = ['social', 'social/c', 'social/c-radical'];
const ESPERADAS = ['', 'pt/', 'en/'].flatMap((p) => GUIAS.map((g) => `${p}${g}/index.html`));

const sinAcentos = (s: string): string => s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

const vetadas = readFileSync(new URL('./social-vetadas.txt', import.meta.url), 'utf8')
  .split('\n')
  .map((l) => sinAcentos(l.trim()))
  .filter((l) => l && !l.startsWith('#'));

const NUMERO = String.raw`\d(?:[\d.,]*\d)?`;
const MONEDA = String.raw`(?:R\$|US\$|\$|€|£|₲|\b(?:USD|BRL|EUR|PYG|ARS|MXN|COP|Gs\.?|Bs\.?))`;
const NOMBRE_DE_MONEDA = String.raw`(?:reais|reales|pesos|dolares|dollars|euros|guaranies)\b`;
const IMPORTE = new RegExp(
  `${MONEDA}\\s*${NUMERO}|${NUMERO}\\s*(?:[km]\\s*)?(?:${MONEDA}|${NOMBRE_DE_MONEDA})|\\b1\\s+(?:real|peso|dolar|dollar|euro|guarani)(?![-a-z])`,
  'i',
);
const PORCENTAJE = new RegExp(`${NUMERO}\\s*(?:%|por\\s+cien(?:to)?\\b|por\\s+cento\\b|percent\\b|per\\s+cent\\b)`, 'i');

const entidades = (s: string): string =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&percnt;/g, '%')
    .replace(/&dollar;/g, '$')
    .replace(/&euro;/g, '€')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

const textoPublicado = (html: string): string => {
  const limpio = html.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ' ');
  const atributos = [...limpio.matchAll(/\s(?:content|alt|title|aria-label|placeholder)="([^"]*)"/gi)].map((m) => m[1]);
  return entidades([limpio.replace(/<[^>]+>/g, ' '), ...atributos].join(' \n '));
};

const recorre = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? recorre(p) : [p];
  });

if (!existsSync(DIST)) {
  console.error(`check-social: no existe ${DIST}/ — correr \`astro build\` antes.`);
  process.exit(1);
}

const paginas = recorre(DIST)
  .map((p) => relative(DIST, p).split(sep).join('/'))
  .filter((p) => /(^|\/)social\/.*\.html$/.test(p));
const errores = ESPERADAS.filter((p) => !paginas.includes(p)).map((p) => `${p}: falta la página`);

for (const rel of paginas) {
  const html = readFileSync(join(DIST, rel), 'utf8');
  if (!/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html)) errores.push(`${rel}: sin noindex`);
  const texto = textoPublicado(html);
  const plano = sinAcentos(texto);
  for (const v of vetadas)
    if (new RegExp(`(?<![a-z0-9])${v}(?![a-z0-9])`).test(plano)) errores.push(`${rel}: nombre vetado «${v}»`);
  const importe = plano.match(IMPORTE);
  if (importe) errores.push(`${rel}: importe «${importe[0]}»`);
  const porcentaje = texto.match(PORCENTAJE);
  if (porcentaje) errores.push(`${rel}: porcentaje «${porcentaje[0]}»`);
}

if (errores.length) {
  console.error(`❌ check-social: ${errores.length} problema(s)\n  ${errores.join('\n  ')}`);
  process.exit(1);
}
console.log(`✅ check-social: ${paginas.length} páginas de redes (${ESPERADAS.length} esperadas) · con noindex · sin nombres vetados, importes ni porcentajes`);
