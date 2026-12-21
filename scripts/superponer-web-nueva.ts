/**
 * Superpone la web nueva (carpeta `web-nueva/`, un export estático ya armado) sobre lo que Astro dejó en `dist/`.
 *
 * Corre al final de `npm run build`, igual en Cloudflare Pages y en el servidor del dominio principal: los dos arman
 * este repo por su cuenta, así que lo que este paso escribe sale en los dos.
 *
 * Qué pone y dónde
 *   - En la raíz (`zymplo.com`): español sin prefijo (`/`, `/zymplo/`…), portugués en `/pt/…`, inglés en `/en/…`.
 *   - En la carpeta de cada país (`/py/`, `/br/`…): la MISMA web completa. El proxy de los subdominios de país antepone
 *     la carpeta del país a todo lo que se pide (`py.zymplo.com/_next/x` → `/py/_next/x`), así que cada carpeta
 *     necesita la web entera, con sus archivos, para funcionar sola. Son enlaces duros a la copia de la raíz cuando el
 *     disco los admite: no ocupan lugar de más.
 *   - Portugal (`/pt/`) comparte carpeta con el portugués de la raíz. Ahí manda la raíz: `pt.zymplo.com/` es la portada
 *     en portugués y las páginas sin prefijo de ese subdominio también están en portugués.
 *
 * Qué NO toca
 *   Todo lo que Astro armó queda igual, salvo las portadas (`/index.html` y la de cada país) y el mapa del sitio. Si un
 *   archivo de la web nueva cae sobre otro de Astro que no está en esa lista, este paso termina con error y no publica.
 *   Para poder demostrarlo deja `.web-nueva-manifiesto.json` (fuera de `dist/`) con la huella de cada archivo de Astro
 *   antes de superponer; `scripts/check-web-nueva.ts` vuelve a medir y compara.
 *
 * Cómo se actualiza la web nueva: se reemplaza la carpeta `web-nueva/` por un export nuevo, armado con
 * `EXPORTAR=1 NEXT_PUBLIC_BASE= NEXT_PUBLIC_SITIO=https://zymplo.com`.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { COUNTRY_SLUGS } from '../src/data/countries';
import { GUION_DEL_ANFITRION, MARCA_DEL_GUION } from './web-nueva-anfitrion';

const RAIZ = process.cwd();
const ORIGEN = join(RAIZ, 'web-nueva');
const DIST = join(RAIZ, 'dist');
const MANIFIESTO = join(RAIZ, '.web-nueva-manifiesto.json');

/** Qué hace este paso con cada entrada de primer nivel del export. Una que no esté acá es un error: no se adivina. */
const PRIMER_NIVEL: Record<string, 'sin-prefijo' | 'igual' | 'no-va'> = {
  es: 'sin-prefijo',
  pt: 'igual',
  en: 'igual',
  _next: 'igual',
  media: 'igual',
  productos: 'igual',
  'icon.svg': 'igual',
  'apple-touch-icon.png': 'igual',
  // El 404, el mapa y robots.txt son los de Astro: el mapa se completa más abajo.
  '404': 'no-va',
  '404.html': 'no-va',
  '_not-found': 'no-va',
  'sitemap.xml': 'no-va',
  'robots.txt': 'no-va',
};

/** Archivos de Astro que la web nueva reemplaza a propósito (rutas dentro de `dist/`). */
const REEMPLAZA = new Set<string>(['index.html', ...COUNTRY_SLUGS.map((s) => `${s}/index.html`)]);
/** Archivos que ya están en `dist/` y se dejan como están (el de Astro es el mismo ícono). */
const SE_DEJA = new Set<string>(['apple-touch-icon.png']);

const aPosix = (p: string) => p.split(sep).join('/');
const huella = (ruta: string) => createHash('sha256').update(readFileSync(ruta)).digest('hex');

function recorrer(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const p = join(dir, nombre);
    return statSync(p).isDirectory() ? recorrer(p) : [p];
  });
}

function fallar(mensaje: string): never {
  console.error(`❌ superponer-web-nueva: ${mensaje}`);
  process.exit(1);
}

if (!existsSync(ORIGEN)) fallar('no existe la carpeta web-nueva/');
if (!existsSync(join(DIST, 'index.html'))) fallar('dist/ no tiene index.html: este paso corre después de `astro build`');
for (const s of COUNTRY_SLUGS) if (!existsSync(join(DIST, s, 'index.html'))) fallar(`dist/${s}/index.html no existe: la lista de países cambió`);

// 1 · La huella de todo lo que armó Astro, antes de tocar nada.
const antes: Record<string, string> = {};
for (const archivo of recorrer(DIST)) antes[aPosix(relative(DIST, archivo))] = huella(archivo);

// 2 · Dónde cae cada archivo del export, visto desde la raíz de un sitio.
type Pieza = { origen: string; destino: string; deEspanol: boolean };
const piezas: Pieza[] = [];
for (const archivo of recorrer(ORIGEN)) {
  const rel = aPosix(relative(ORIGEN, archivo));
  const [primero, ...resto] = rel.split('/');
  const regla = PRIMER_NIVEL[primero];
  if (!regla) fallar(`el export trae «${primero}» y este paso no sabe dónde va (agregalo a PRIMER_NIVEL)`);
  if (regla === 'no-va') continue;
  piezas.push({ origen: archivo, destino: regla === 'sin-prefijo' ? resto.join('/') : rel, deEspanol: regla === 'sin-prefijo' });
}
if (!piezas.some((p) => p.destino === 'index.html')) fallar('el export no trae es/index.html');

function conGuion(html: string, de: string): string {
  const i = html.indexOf('<head>');
  if (i < 0) fallar(`${de} no tiene <head>`);
  return `${html.slice(0, i + 6)}<script>${GUION_DEL_ANFITRION}</script>${html.slice(i + 6)}`;
}

// 3 · La raíz.
const escritos = new Set<string>();
const reemplazados: string[] = [];
let copiados = 0;
for (const p of piezas) {
  if (p.destino in antes) {
    if (SE_DEJA.has(p.destino)) continue;
    if (!REEMPLAZA.has(p.destino)) fallar(`«${p.destino}» ya existe en dist/ y la web nueva lo pisaría`);
    reemplazados.push(p.destino);
  }
  if (escritos.has(p.destino)) fallar(`dos archivos del export caen en «${p.destino}»`);
  const destino = join(DIST, p.destino);
  mkdirSync(dirname(destino), { recursive: true });
  if (p.destino.endsWith('.html')) writeFileSync(destino, conGuion(readFileSync(p.origen, 'utf8'), p.destino));
  else copyFileSync(p.origen, destino);
  escritos.add(p.destino);
  copiados++;
}

// 4 · La carpeta de cada país: enlaces duros a la copia de la raíz (o copia, si el disco no los admite).
let enlazados = 0;
let duros = true;
for (const pais of COUNTRY_SLUGS) {
  for (const p of piezas) {
    // Portugal comparte carpeta con el portugués de la raíz: ahí no entra el español sin prefijo.
    if (pais === 'pt' && p.deEspanol) continue;
    const rel = `${pais}/${p.destino}`;
    if (escritos.has(rel)) fallar(`«${rel}» ya lo escribió la raíz y un país lo pisaría`);
    if (rel in antes) {
      if (!REEMPLAZA.has(rel)) fallar(`«${rel}» ya existe en dist/ y la web nueva lo pisaría`);
      reemplazados.push(rel);
    }
    const fuente = join(DIST, p.destino);
    const destino = join(DIST, rel);
    mkdirSync(dirname(destino), { recursive: true });
    if (existsSync(destino)) rmSync(destino);
    if (duros) {
      try {
        linkSync(fuente, destino);
      } catch {
        duros = false;
      }
    }
    if (!duros) copyFileSync(fuente, destino);
    enlazados++;
  }
}

// 5 · El mapa del sitio: entran las páginas de la web nueva y salen las portadas de país (su canónica es la de la raíz).
const mapaDeAstro = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const mapaNuevo = readFileSync(join(ORIGEN, 'sitemap.xml'), 'utf8');
const bloques = (xml: string) => xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
const lugar = (bloque: string) => /<loc>([^<]+)<\/loc>/.exec(bloque)?.[1] ?? '';
const nuevos = bloques(mapaNuevo);
if (nuevos.length === 0) fallar('web-nueva/sitemap.xml no trae ninguna página');
const lugaresNuevos = new Set(nuevos.map(lugar));
const portadasDePais = new Set(COUNTRY_SLUGS.map((s) => `https://${s}.zymplo.com/`));
const quedan = bloques(mapaDeAstro).filter((b) => !lugaresNuevos.has(lugar(b)) && !portadasDePais.has(lugar(b)));
const cierre = mapaDeAstro.lastIndexOf('</urlset>');
const apertura = mapaDeAstro.indexOf('<url>');
if (cierre < 0 || apertura < 0) fallar('dist/sitemap.xml no tiene la forma esperada');
writeFileSync(join(DIST, 'sitemap.xml'), `${mapaDeAstro.slice(0, apertura)}${[...nuevos, ...quedan].join('\n')}\n</urlset>\n`);

// 6 · El manifiesto para el candado.
writeFileSync(
  MANIFIESTO,
  JSON.stringify({ marca: MARCA_DEL_GUION, antes, reemplazados: [...new Set(reemplazados)].sort(), lugaresNuevos: [...lugaresNuevos].sort() }, null, 1),
);

console.log(
  `superponer-web-nueva: ${copiados} archivos en la raíz · ${enlazados} en ${COUNTRY_SLUGS.length} países (${duros ? 'enlaces duros' : 'copias'}) · ` +
    `${new Set(reemplazados).size} portadas de Astro reemplazadas · mapa: ${nuevos.length} páginas nuevas, ${quedan.length} de Astro`,
);
