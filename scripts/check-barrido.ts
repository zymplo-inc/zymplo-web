/**
 * Candado de los arreglos del barrido del 29-dic. Corre al final de `npm run build`, sobre `dist/`.
 *
 *   1. El material interno de campaña no se publica: nada bajo `social/`, y `/social` redirige al inicio.
 *   2. Los términos de cada país enlazan a los planes de la portada de ese país, en su idioma, y no a `/precios/`.
 *   3. El ingreso existe en es, pt y en, cada uno en su idioma y con el mismo servicio.
 *   4. Los términos en español no dicen «forever free».
 *   5. La página de cumplimiento no anuncia lo que todavía no está («Portugal, pronto»).
 *
 * Uso: tsx scripts/check-barrido.ts [carpeta]   (por defecto, dist)
 * Sale con 0 (bien), 1 (está mal) o 2 (no pude medir).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { LEGAL_COUNTRY_SLUGS } from '../src/data/countries';

const DIST = resolve(process.argv[2] ?? 'dist');

function noPude(motivo: string): never {
  console.error(`⚠️  check-barrido: NO PUDE MEDIR · ${motivo}`);
  process.exit(2);
}
if (!existsSync(join(DIST, 'index.html'))) noPude(`no existe ${DIST}/index.html (correr el armado antes)`);

const archivos = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)]));
const todos = archivos(DIST).map((f) => relative(DIST, f).replaceAll('\\', '/'));
const problemas: string[] = [];
const leer = (ruta: string): string | undefined => {
  if (!existsSync(join(DIST, ruta))) {
    problemas.push(`${ruta}: no existe`);
    return undefined;
  }
  return readFileSync(join(DIST, ruta), 'utf8');
};
const idiomaDe = (html: string) => html.match(/<html\b[^>]*\blang="([a-z]{2})/i)?.[1].toLowerCase() ?? '';

// 1 · material interno
for (const ruta of todos.filter((r) => /(^|\/)social\//.test(r))) problemas.push(`${ruta}: material interno publicado`);
const reglas = (leer('_redirects') ?? '').split('\n');
for (const origen of ['/social', '/social/*'])
  if (!reglas.includes(`${origen} / 301`)) problemas.push(`_redirects: falta «${origen} / 301»`);

// 2 · términos → planes
let enlaces = 0;
for (const pais of LEGAL_COUNTRY_SLUGS) {
  const ruta = `${pais}/legal/terms/index.html`;
  const terminos = leer(ruta);
  const portada = leer(`${pais}/index.html`);
  if (!terminos || !portada) continue;
  if (/href="[^"]*\/precios\/"/.test(terminos)) problemas.push(`${ruta}: enlaza a /precios/, que redirige a la portada`);
  // Sólo el texto del documento: el pie ya trae su propio enlace a los planes y taparía la falta de éste.
  const cuerpo = terminos.split(/<footer\b/i)[0];
  if (!cuerpo.includes(`href="https://${pais}.zymplo.com/#precios"`)) problemas.push(`${ruta}: no enlaza a los planes de su país`);
  else enlaces++;
  if (!/\sid="precios"/.test(portada)) problemas.push(`${pais}/index.html: la portada no tiene la sección de planes`);
  if (idiomaDe(portada) !== idiomaDe(terminos))
    problemas.push(`${ruta}: la portada de destino está en otro idioma (${idiomaDe(portada)} ≠ ${idiomaDe(terminos)})`);
}

// 3 · ingreso
for (const [ruta, idioma] of [['app/login', 'es'], ['pt/app/login', 'pt'], ['en/app/login', 'en']]) {
  const html = leer(`${ruta}/index.html`);
  if (!html) continue;
  if (idiomaDe(html) !== idioma) problemas.push(`${ruta}: lang «${idiomaDe(html)}», esperaba «${idioma}»`);
  if (!html.includes('https://magic.zymplo.com/login')) problemas.push(`${ruta}: no llama al servicio de ingreso`);
}

// 4 · términos en español sin la frase en inglés
let enEspanol = 0;
for (const ruta of todos.filter((r) => /(^|\/)legal\/terms\/index\.html$/.test(r))) {
  const html = readFileSync(join(DIST, ruta), 'utf8');
  if (idiomaDe(html) !== 'es') continue;
  enEspanol++;
  if (/forever\s+free/i.test(html)) problemas.push(`${ruta}: «forever free» en un texto en español`);
}

// 5 · cumplimiento sin anuncios
const cumplimiento = todos.filter((r) => /(^|\/)legal\/compliance\/index\.html$/.test(r));
for (const ruta of cumplimiento)
  if (/Portugal,?\s*(?:pronto|em breve|coming soon)/i.test(readFileSync(join(DIST, ruta), 'utf8')))
    problemas.push(`${ruta}: anuncia lo que todavía no está`);

if (enEspanol === 0 || cumplimiento.length === 0) noPude('no encontré términos en español o páginas de cumplimiento');

if (problemas.length) {
  console.error(`❌ check-barrido: ${problemas.length} problema(s)`);
  for (const p of problemas.slice(0, 20)) console.error(`   ${p}`);
  process.exit(1);
}
console.log(`✅ check-barrido: 0 archivos internos publicados · ${enlaces}/${LEGAL_COUNTRY_SLUGS.length} términos enlazan a sus planes · ingreso en es, pt y en · ${enEspanol} términos en español y ${cumplimiento.length} páginas de cumplimiento miradas`);
