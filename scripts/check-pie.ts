/**
 * Candado del pie. Corre al final de `npm run build`, sobre el `dist/` que sale publicado.
 *
 * Toda página con `<footer` lleva en él TikTok, X y © 2027, y ningún número fiscal ni ciudad.
 * Toda página bajo `legal/` tiene pie.
 * Las páginas de cookies, data-deletion, delete-account, support y dmca, que no identifican a las empresas en el
 * cuerpo, llevan antes del pie la línea que lleva a la Política de privacidad de su idioma.
 * Ninguna página puede salir bajo `testers/`: las hojas de pruebas nombran personas y no van en la web pública.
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

// Las ciudades que traían los pies antes del pie único.
const CIUDAD = /\b(?:Fortaleza|San Lorenzo|Delaware)\b/i;

const LEGAL = /(^|\/)legal\//;
const CON_LINEA = /^((?:[^/]+\/)?)legal\/(?:cookies|data-deletion|delete-account|support|dmca)\/index\.html$/;
// 16 sitios × 4 documentos + 3 de dmca. Si salen menos, el control estaría mirando de menos.
const MINIMO_CON_LINEA = 67;
const LINEA: Record<string, [string, string]> = {
  es: ['Quién es responsable de los datos y cómo escribirnos:', 'Política de privacidad'],
  pt: ['Quem é responsável pelos dados e como falar com a gente:', 'Política de privacidade'],
  en: ['Who is responsible for your data and how to reach us:', 'Privacy Policy'],
};
const idiomaDe = (html: string) => html.match(/<html\b[^>]*\blang="([a-z]{2})/i)?.[1].toLowerCase() ?? '';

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
const conCiudad: string[] = [];
const legalSinPie: string[] = [];
const sinLinea: string[] = [];
let conLinea = 0;
const deTesters: string[] = [];
for (const archivo of paginas(DIST)) {
  // Los <script> se quitan: las cargas de React repiten el texto del pie y no son el pie que se ve.
  const html = readFileSync(archivo, 'utf8').replace(/<script\b[\s\S]*?<\/script>|<!--(?! -->)[\s\S]*?-->/gi, ' ');
  const pies = html.match(/<footer\b[\s\S]*?<\/footer>/gi);
  const rel = relative(DIST, archivo).replaceAll('\\', '/');
  if (/(^|\/)testers\//i.test(rel)) deTesters.push(`${rel}: página de pruebas publicada`);

  const doc = rel.match(CON_LINEA);
  if (doc) {
    conLinea++;
    const idioma = idiomaDe(html);
    const [antes, enlace] = LINEA[idioma] ?? [];
    const destino = `${doc[1]}legal/privacy/`;
    // La línea cuenta sólo si está en el cuerpo, es decir antes del pie.
    const cuerpo = html.split(/<footer\b/i)[0];
    const linea = antes && new RegExp(`<p\\b[^>]*>\\s*${antes}\\s*<a\\b[^>]*\\shref="/${destino}"[^>]*>\\s*${enlace}\\s*</a>\\s*\\.\\s*</p>`);
    const archivoDestino = join(DIST, destino, 'index.html');
    if (!linea || !linea.test(cuerpo)) sinLinea.push(`${rel}: falta la línea con el enlace a /${destino} (${idioma || 'sin idioma'})`);
    else if (!existsSync(archivoDestino)) sinLinea.push(`${rel}: /${destino} no existe`);
    else if (idiomaDe(readFileSync(archivoDestino, 'utf8')) !== idioma) sinLinea.push(`${rel}: /${destino} está en otro idioma`);
  }

  if (!pies) {
    // Las redirecciones que escribe Astro (meta refresh) no son una página: no llevan pie.
    if (LEGAL.test(rel) && !/<meta\s+http-equiv="refresh"/i.test(html)) legalSinPie.push(`${rel}: página legal sin pie`);
    continue;
  }
  conPie++;
  const pie = pies.join(' ');
  const faltan = EXIGIDO.filter(([, re]) => !re.test(pie)).map(([nombre]) => nombre);
  if (faltan.length) sinRedes.push(`${rel}: el pie no trae ${faltan.join(', ')}`);
  const fiscal = pie.match(FISCAL);
  if (fiscal) conFiscal.push(`${rel}: el pie trae un número fiscal (${fiscal[0]})`);
  const ciudad = pie.match(CIUDAD);
  if (ciudad) conCiudad.push(`${rel}: el pie trae una ciudad (${ciudad[0]})`);
}

const listas = [deTesters, sinRedes, conFiscal, conCiudad, legalSinPie, sinLinea];
if (conPie === 0 || conLinea < MINIMO_CON_LINEA || listas.some((l) => l.length)) {
  console.error(`\n🔴 check-pie: ${conPie} páginas con pie · ${deTesters.length} bajo testers/ · ${sinRedes.length} sin TikTok, X o © 2027 · ${conFiscal.length} con número fiscal · ${conCiudad.length} con ciudad · ${legalSinPie.length} legales sin pie · ${sinLinea.length} de ${conLinea} sin la línea de privacidad (mínimo ${MINIMO_CON_LINEA} páginas)\n`);
  for (const lista of listas) for (const e of lista.slice(0, 15)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-pie: ${conPie} páginas con pie · todas con TikTok, X y © 2027 · 0 con número fiscal · 0 con ciudad · 0 legales sin pie · 0 bajo testers/ · ${conLinea} con la línea de privacidad`);
