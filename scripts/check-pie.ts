/**
 * Candado del pie. Corre al final de `npm run build`, sobre el `dist/` que sale publicado.
 *
 * Toda página con `<footer` lleva en él TikTok, X y © 2027, y ningún número fiscal.
 * Uso: tsx scripts/check-pie.ts [carpeta]   (por defecto, dist)
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const DIST = resolve(process.argv[2] ?? 'dist');
const EXIGIDO: [string, RegExp][] = [
  ['TikTok', /href="https:\/\/(?:www\.)?tiktok\.com\//],
  ['X', /href="https:\/\/(?:www\.)?x\.com\//],
  ['© 2027', /(?:©|&copy;|&#169;)\s*(?:<!-- -->\s*)*2027/],
];
// Las siglas y, por si alguien escribe el número pelado, las formas de CNPJ, EIN y RUC.
const FISCAL = /\b(?:EIN|CNPJ|RUC|DUNS|D-U-N-S)\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b|\b\d{2}-\d{7}\b|\b\d{8}-\d\b/;

if (!existsSync(DIST)) {
  console.error(`check-pie: no existe ${DIST}`);
  process.exit(1);
}

const paginas = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? paginas(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );

let conPie = 0;
const sinRedes: string[] = [];
const conFiscal: string[] = [];
for (const archivo of paginas(DIST)) {
  // Los <script> se quitan: las cargas de React repiten el texto del pie y no son el pie que se ve.
  const html = readFileSync(archivo, 'utf8').replace(/<script\b[\s\S]*?<\/script>|<!--(?! -->)[\s\S]*?-->/gi, ' ');
  const pies = html.match(/<footer\b[\s\S]*?<\/footer>/gi);
  if (!pies) continue;
  conPie++;
  const rel = relative(DIST, archivo);
  const pie = pies.join(' ');
  const faltan = EXIGIDO.filter(([, re]) => !re.test(pie)).map(([nombre]) => nombre);
  if (faltan.length) sinRedes.push(`${rel}: el pie no trae ${faltan.join(', ')}`);
  const fiscal = pie.match(FISCAL);
  if (fiscal) conFiscal.push(`${rel}: el pie trae un número fiscal (${fiscal[0]})`);
}

if (conPie === 0 || sinRedes.length || conFiscal.length) {
  console.error(`\n🔴 check-pie: ${conPie} páginas con pie · ${sinRedes.length} sin TikTok, X o © 2027 · ${conFiscal.length} con número fiscal\n`);
  for (const lista of [sinRedes, conFiscal]) for (const e of lista.slice(0, 15)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-pie: ${conPie} páginas con pie · todas con TikTok, X y © 2027 · 0 con número fiscal`);
