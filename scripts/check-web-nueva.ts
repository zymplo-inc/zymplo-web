/**
 * Candado de la web nueva. Corre después de `superponer-web-nueva.ts` y vuelve a medir `dist/` desde cero.
 *
 * `check-seo.ts` corre ANTES de la superposición y mira las páginas de Astro; no ve las de la web nueva. Este candado
 * las mira con las mismas listas prohibidas y además prueba que la superposición no rompió nada de lo que ya estaba:
 *
 *   1. Cada página de la web nueva está en la raíz y en la carpeta de cada país, con el guion del anfitrión una sola vez.
 *   2. Su canónica es la del dominio principal y no nombra ningún dominio de prueba.
 *   3. No trae cifras ni números prohibidos (las mismas listas de `check-seo.ts`).
 *   4. Todo enlace interno termina en barra (o es un archivo) y existe, en la raíz y visto desde cada país con las
 *      mismas reglas del proxy de los subdominios; todo archivo que la página pide (`/_next/`, `/media/`…) existe.
 *   5. La copia de cada país es idéntica a la de la raíz.
 *   6. El mapa del sitio tiene las páginas nuevas, no tiene las portadas de país y no repite ninguna dirección.
 *   7. Lo de Astro quedó byte a byte igual, salvo las portadas que se reemplazan a propósito y el mapa.
 *   8. El archivo de prueba del 21-dic ya no está.
 *
 * Sale con 1 al primer grupo que falle, diciendo cuál y con hasta 12 ejemplos.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { COUNTRY_SLUGS } from '../src/data/countries';
import { NUMEROS_PROHIBIDOS } from '../src/data/numerosProhibidos';
import { MARCA_DEL_GUION } from './web-nueva-anfitrion';

const RAIZ = process.cwd();
const ORIGEN = join(RAIZ, 'web-nueva');
const DIST = join(RAIZ, 'dist');
const MANIFIESTO = join(RAIZ, '.web-nueva-manifiesto.json');
const SITIO = 'https://zymplo.com';

/** Lo mismo que rechaza `check-seo.ts`. */
const CIFRAS_PROHIBIDAS = ['12.847', '12,847'];
const DOMINIOS_DE_PRUEBA = ['rediseno.zymplo.com', 'localhost', '127.0.0.1', '.pages.dev', '.vercel.app'];

/**
 * Lo que el proxy de los subdominios de país NO reescribe (`py.zymplo.com/legal/x` va a `/legal/x`, no a `/py/legal/x`).
 * Es una copia de su lista, para comprobar los enlaces igual que él los resuelve. Lo demás lleva la carpeta del país.
 */
const COMPARTIDO = ['/brand/', '/.well-known/', '/_astro/', '/emoji/', '/social/', '/videos/', '/legal/', '/pt/legal/', '/en/legal/', '/app/', '/lab/', '/icons/', '/fonts/', '/images/', '/preview/'];

const aPosix = (p: string) => p.split(sep).join('/');
const huella = (ruta: string) => createHash('sha256').update(readFileSync(ruta)).digest('hex');
const esArchivo = (p: string) => existsSync(p) && statSync(p).isFile();

function recorrer(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const p = join(dir, nombre);
    return statSync(p).isDirectory() ? recorrer(p) : [p];
  });
}

const fallas: Record<string, string[]> = {};
const anotar = (grupo: string, detalle: string) => (fallas[grupo] ??= []).push(detalle);

if (!existsSync(MANIFIESTO)) {
  console.error('❌ check-web-nueva: falta .web-nueva-manifiesto.json (¿corrió superponer-web-nueva.ts?)');
  process.exit(1);
}
const manifiesto = JSON.parse(readFileSync(MANIFIESTO, 'utf8')) as { marca: string; antes: Record<string, string>; reemplazados: string[]; lugaresNuevos: string[] };

// Las páginas de la web nueva: dónde quedan vistas desde la raíz de un sitio, y su canónica.
type Pagina = { ruta: string; canonica: string; idioma: 'es' | 'pt' | 'en' };
const paginas: Pagina[] = [];
for (const idioma of ['es', 'pt', 'en'] as const) {
  for (const archivo of recorrer(join(ORIGEN, idioma))) {
    if (!archivo.endsWith('index.html')) continue;
    const dentro = aPosix(relative(join(ORIGEN, idioma), archivo)); // «index.html» o «zymplo/index.html»
    const ruta = idioma === 'es' ? dentro : `${idioma}/${dentro}`;
    paginas.push({ ruta, canonica: `${SITIO}/${ruta.replace(/index\.html$/, '')}`, idioma });
  }
}
if (paginas.length !== 18) anotar('0 · cantidad de páginas', `el export trae ${paginas.length} páginas y se esperan 18 (6 por idioma)`);

/** Todos los archivos que la superposición debió dejar, vistos desde la raíz de un sitio. */
const piezas: { destino: string; deEspanol: boolean }[] = [];
for (const archivo of recorrer(ORIGEN)) {
  const rel = aPosix(relative(ORIGEN, archivo));
  const [primero, ...resto] = rel.split('/');
  if (['404', '404.html', '_not-found', 'sitemap.xml', 'robots.txt'].includes(primero)) continue;
  piezas.push({ destino: primero === 'es' ? resto.join('/') : rel, deEspanol: primero === 'es' });
}

/** ¿Existe en `dist/` lo que un navegador pide como `ruta` (empieza con «/») estando en el sitio `pais` ('' = raíz)? */
function existeParaElNavegador(pais: string, ruta: string): boolean {
  const limpia = ruta.split('#')[0].split('?')[0];
  const compartido = COMPARTIDO.some((p) => limpia.startsWith(p));
  const base = pais && !compartido ? join(DIST, pais) : DIST;
  const p = join(base, decodeURIComponent(limpia));
  return limpia.endsWith('/') ? esArchivo(join(p, 'index.html')) : esArchivo(p);
}

const sitios = ['', ...COUNTRY_SLUGS];
let paginasMiradas = 0;
let enlacesMirados = 0;
let archivosPedidos = 0;

for (const pais of sitios) {
  for (const pagina of paginas) {
    // Portugal comparte carpeta con el portugués de la raíz: ahí no hay páginas en español.
    if (pais === 'pt' && pagina.idioma === 'es') continue;
    const rel = pais ? `${pais}/${pagina.ruta}` : pagina.ruta;
    const archivo = join(DIST, rel);
    if (!esArchivo(archivo)) {
      anotar('1 · páginas en su lugar', `falta ${rel}`);
      continue;
    }
    paginasMiradas++;
    const html = readFileSync(archivo, 'utf8');

    const veces = html.split(`/*${MARCA_DEL_GUION}*/`).length - 1;
    if (veces !== 1) anotar('1 · guion del anfitrión', `${rel}: aparece ${veces} veces (se espera 1)`);
    else if (!html.includes(`<head><script>/*${MARCA_DEL_GUION}*/`)) anotar('1 · guion del anfitrión', `${rel}: no está al principio del <head>`);

    const canonica = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1];
    if (canonica !== pagina.canonica) anotar('2 · canónica', `${rel}: «${canonica}» y se espera «${pagina.canonica}»`);
    for (const d of DOMINIOS_DE_PRUEBA) if (html.includes(d)) anotar('2 · dominios de prueba', `${rel}: nombra «${d}»`);

    for (const cifra of CIFRAS_PROHIBIDAS) if (html.includes(cifra)) anotar('3 · cifras prohibidas', `${rel}: trae una cifra de la lista`);
    for (const numero of NUMEROS_PROHIBIDOS) if (html.includes(numero)) anotar('3 · números prohibidos', `${rel}: trae un número de la lista (no se imprime)`);

    // Sólo se miran los atributos de etiquetas; el texto de los guiones incrustados no cuenta.
    const sinGuiones = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
    for (const m of sinGuiones.matchAll(/\s(href|src|poster)="(\/[^"]*)"/g)) {
      const destino = m[2].replace(/&amp;/g, '&');
      if (destino.startsWith('//')) continue;
      const limpia = destino.split('#')[0].split('?')[0];
      const esPagina = m[1] === 'href' && !/\.[a-z0-9]+$/i.test(limpia) && !limpia.startsWith('/_next/');
      if (esPagina) {
        enlacesMirados++;
        if (!limpia.endsWith('/')) anotar('4 · enlaces sin barra final', `${rel}: «${limpia}» (en un subdominio de país termina en una página que no existe)`);
      } else archivosPedidos++;
      if (!existeParaElNavegador(pais, destino)) anotar('4 · enlaces y archivos que no existen', `${rel}: «${limpia}» no existe en ${pais || 'la raíz'}`);
    }
    for (const m of sinGuiones.matchAll(/\ssrc[sS]et="([^"]*)"/g)) {
      for (const parte of m[1].split(',')) {
        const destino = parte.trim().split(/\s+/)[0];
        if (!destino.startsWith('/')) continue;
        archivosPedidos++;
        if (!existeParaElNavegador(pais, destino)) anotar('4 · enlaces y archivos que no existen', `${rel}: «${destino}» (srcset) no existe en ${pais || 'la raíz'}`);
      }
    }
  }
}

// 5 · La copia de cada país es la de la raíz.
let comparados = 0;
for (const pais of COUNTRY_SLUGS) {
  for (const p of piezas) {
    if (pais === 'pt' && p.deEspanol) continue;
    const enRaiz = join(DIST, p.destino);
    const enPais = join(DIST, pais, p.destino);
    if (!esArchivo(enRaiz)) {
      if (pais === COUNTRY_SLUGS[0]) anotar('5 · archivos de la web nueva', `falta ${p.destino} en la raíz`);
      continue;
    }
    if (!esArchivo(enPais)) {
      anotar('5 · copia por país', `falta ${pais}/${p.destino}`);
      continue;
    }
    comparados++;
    const a = statSync(enRaiz);
    const b = statSync(enPais);
    if (a.ino === b.ino && a.dev === b.dev) continue; // enlace duro: es el mismo archivo
    if (a.size !== b.size || huella(enRaiz) !== huella(enPais)) anotar('5 · copia por país', `${pais}/${p.destino} no es igual al de la raíz`);
  }
}

// 6 · El mapa del sitio.
const mapa = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const lugares = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if ((mapa.match(/<url>/g) ?? []).length !== (mapa.match(/<\/url>/g) ?? []).length) anotar('6 · mapa del sitio', 'las etiquetas <url> no cierran');
if (!mapa.trimEnd().endsWith('</urlset>')) anotar('6 · mapa del sitio', 'no termina en </urlset>');
if (new Set(lugares).size !== lugares.length) anotar('6 · mapa del sitio', `repite ${lugares.length - new Set(lugares).size} direcciones`);
for (const pagina of paginas) if (!lugares.includes(pagina.canonica)) anotar('6 · mapa del sitio', `falta ${pagina.canonica}`);
for (const s of COUNTRY_SLUGS) if (lugares.includes(`https://${s}.zymplo.com/`)) anotar('6 · mapa del sitio', `sigue la portada de país https://${s}.zymplo.com/`);

// 7 · Lo de Astro, igual que antes.
const reemplazados = new Set(manifiesto.reemplazados);
const permitidos = new Set(['index.html', ...COUNTRY_SLUGS.map((s) => `${s}/index.html`)]);
for (const r of reemplazados) if (!permitidos.has(r)) anotar('7 · lo de Astro', `se reemplazó «${r}», que no es una portada`);
let iguales = 0;
for (const [rel, antes] of Object.entries(manifiesto.antes)) {
  if (reemplazados.has(rel) || rel === 'sitemap.xml') continue;
  const archivo = join(DIST, rel);
  if (!esArchivo(archivo)) anotar('7 · lo de Astro', `desapareció ${rel}`);
  else if (huella(archivo) !== antes) anotar('7 · lo de Astro', `cambió ${rel}`);
  else iguales++;
}

// 8 · El archivo de prueba del 21-dic.
if (existsSync(join(DIST, 'zy-canario-2112')) || existsSync(join(DIST, 'py', 'zy-canario-2112'))) anotar('8 · archivo de prueba', 'sigue la carpeta zy-canario-2112');

const grupos = Object.keys(fallas).sort();
if (grupos.length > 0) {
  for (const g of grupos) {
    console.error(`❌ check-web-nueva · ${g}: ${fallas[g].length}`);
    for (const d of fallas[g].slice(0, 12)) console.error(`     ${d}`);
  }
  process.exit(1);
}
console.log(
  `✅ check-web-nueva: ${paginasMiradas} páginas (${paginas.length} × ${sitios.length} sitios, sin el español de Portugal) · ` +
    `${enlacesMirados} enlaces a página y ${archivosPedidos} archivos pedidos, todos existen · ${comparados} copias de país iguales a la raíz · ` +
    `mapa: ${lugares.length} direcciones · ${iguales} archivos de Astro sin cambios · ${reemplazados.size} portadas reemplazadas`,
);
