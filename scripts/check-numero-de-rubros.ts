/**
 * Candado del número de rubros. Corre al final de `npm run build`, sobre `dist/`.
 *
 * Falla si en lo que se publica aparece un número de rubros que no es el de la medición (`rubros-usables.ts`), si una portada con
 * directorio no dice cuántos funcionan y desde cuándo, o si hay una página de un rubro que no está en la medición (las direcciones
 * de los que no están sólo pueden llevar a la lista, sin indexarse). Prueba de rotura: `scripts/romper-check-numero-de-rubros.sh`.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { cifrasEn } from './cifras-escritas';
import { exentasDe } from './excepciones';
import { FRASE, TOTAL, USABLES } from './rubros-usables';
import type { Idioma } from './portales-rubros';

const DIST = join(process.cwd(), 'dist');
const recorrer = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(join(dir, e.name)) : [join(dir, e.name)]));

const problemas: string[] = [];
let archivos = 0;
let portadas = 0;
let paginas = 0;
let fuera = 0;
for (const ruta of recorrer(DIST).filter((r) => /\.(html|txt|js|json|md|xml|webmanifest)$/.test(r))) {
  const de = relative(DIST, ruta).split(sep).join('/');
  const texto = readFileSync(ruta, 'utf8');
  archivos++;
  // La única cifra permitida es la que escribe el medidor, y en cifras: escrita en palabras no pasa.
  for (const c of cifrasEn(texto, 'rubros', exentasDe(de))) if (c.valor !== TOTAL) problemas.push(`${de}: dice «${c.hallado}» y la medición dice ${TOTAL}`);
  const id = de.match(/(?:^|\/)rubros\/([a-z0-9-]+)\/index\.html$/)?.[1];
  if (id) {
    if (USABLES.has(id)) paginas++;
    else if (texto.includes(`data-rubro-fuera="${id}"`) && texto.includes('content="noindex') && !texto.includes('data-rubro="')) fuera++;
    else problemas.push(`${de}: es la página de un rubro que no está en la medición`);
  } else if (de.endsWith('.html') && texto.includes('data-portada-ejemplos=""')) {
    const idioma = texto.match(/<html\b[^>]*\slang="(es|pt|en)/)?.[1] as Idioma | undefined;
    const visible = texto.replace(/<script\b[\s\S]*?<\/script>/g, '');
    if (!idioma || !visible.includes(FRASE[idioma])) problemas.push(`${de}: la portada no dice «${FRASE[idioma ?? 'es']}»`);
    portadas++;
  }
}
const mapa = join(DIST, 'sitemap.xml');
if (!existsSync(mapa)) problemas.push('no hay sitemap.xml (no se pudo medir)');
else for (const m of readFileSync(mapa, 'utf8').matchAll(/\/rubros\/([a-z0-9-]+)\//g)) if (!USABLES.has(m[1])) problemas.push(`sitemap.xml: lista «${m[1]}», que no está en la medición`);
if (!portadas || !paginas) problemas.push(`no se pudo medir (portadas ${portadas}, páginas de rubro ${paginas})`);

if (problemas.length) {
  console.error(`❌ check-numero-de-rubros: ${problemas.length} problemas`);
  for (const p of problemas.slice(0, 30)) console.error(`   - ${p}`);
  process.exit(1);
}
console.log(`✅ check-numero-de-rubros: ${archivos} archivos sin otro número que ${TOTAL} · ${portadas} portadas con la cifra y la fecha · ${paginas} páginas de rubro usables y ${fuera} direcciones que llevan a la lista`);
