/**
 * Candado de los rubros de la web («¿A qué te dedicás?» y su directorio). Corre al final de `npm run build`, sobre `dist/` ya armado.
 *
 * La web nueva lleva el directorio de rubros dentro de la carga de React de cada portada (`"rubros":{"familias":[{"id":…,"n":…,"caso":…,"b":…}]}`).
 * Este candado lee ESA carga, en el HTML que se publica, y exige que:
 *   1. cada portada (español en la raíz, `/pt/` y `/en/`, y la de un país de cada idioma: `br`, `us`, `py`) traiga exactamente los rubros
 *      de `scripts/rubros-267.json` (la lista manda el número: ninguno está escrito acá), cada uno en su familia: ninguno de menos, de más ni repetido;
 *   2. cada rubro conserve su caso (`oficio`, `comercio`, `reparto`, `equipo`, `llamadas`…), que decide qué herramienta le arma la caja;
 *   3. cada rubro tenga su nombre en ese idioma (no vacío, hasta 28 letras) y su fila de búsqueda (`b`) con palabras.
 * El buscador y el reconocedor de la caja (que cada rubro se encuentre por su nombre y por sus alias, en los tres idiomas) los controla
 * `herramientas/v2/verificacion/controlar_rubros.mjs` del código fuente de la web; acá se mira lo que de verdad quedó publicado.
 *
 * Si algo no se puede leer (una portada sin carga de rubros, un archivo que falta) termina con error: un 0 sin leer nada no es un 0.
 * Además sigue los enlaces, en cada idioma y en cada portada de país (`portales-rubros.ts`):
 *   4. cada rubro del directorio lleva a SU página en `dist/`: la dirección que la web arma con `"pagina"` de la carga (ni la portada ni un
 *      404), en el idioma de la portada, y no hay páginas de rubro de más;
 *   5b. quien entra con `?pais=` lo conserva en el cambio de idioma, «Ver todos» y las filas de la lista;
 *   5. la cifra que se ve en la primera pantalla («+N rubros») es la cantidad de rubros menos las sugerencias que están a la vista.
 *
 *   6. a quien está en un país sin ruta de nota (`PAISES_SIN_RUTA_DE_NOTA`) ninguna página de rubro le nombra facturas, ni con el
 *      contenido de la página ni con el que se pone para su país; y en el dominio principal quien vosea no lee de tú;
 *   7. el enlace que se DIBUJA (el de la portada y el del guion compilado) es el de la página del rubro, ningún `_redirects` se la
 *      lleva, y toda portada con directorio está en la lista que se sigue (incluidas `br/` y `us/`);
 *   8. las líneas de la caja vieja que el sitio no publica en otro lado no vuelven;
 *   9. los comercios (`rubrosDeComercio.ts`) están en su grupo, y sólo en ése, en el directorio de las portadas y de sus tres
 *      cargas `.txt` (se exigen todas), y la página de cada uno nombra el grupo como lo nombra el directorio de la portada de
 *      su portal, también en las variantes por país.
 *
 * Prueba de rotura: `RUBROS_QUITAR=<id> tsx scripts/check-rubros.ts` borra ese rubro de lo que se mide y tiene que salir 1;
 * `RUBROS_SOBRAN=<id>` suma uno que no está en el CSV y también tiene que salir 1; `RUBROS_ROMPER=<id>` hace que su enlace
 * vaya a la portada, y también tiene que salir 1.
 */
import { CARPETA_DE_LA_LISTA, IDIOMAS, INVESTIGADOS } from './rubros-investigados';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PORTALES, RAICES, carpetaDeRubro } from './portales-rubros';
import { PAISES_SIN_RUTA_DE_NOTA } from '../src/data/alcanceHoy';
import { GRUPO_DE_COMERCIO, RUBROS_DE_COMERCIO } from '../src/data/rubrosDeComercio';
import { controlarLista, controlarPublicado, familiasDeLaCarga, type Lista } from './control-del-directorio';

// Un archivo que no está, que es una carpeta o que el disco no deja leer sale con el mensaje del control, no con la traza de Node.
process.on('uncaughtException', (e: NodeJS.ErrnoException) => {
  console.error('❌ check-rubros: el control no pudo terminar de medir');
  console.error(`   - ${e.code ? e.message : (e.stack ?? e.message)}`);
  process.exit(1);
});

const DIST = join(process.cwd(), 'dist');
const ESPERADO = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'rubros-267.json'), 'utf8')) as Lista;
const PAGINAS: { nombre: string; ruta: string; idioma: 'es' | 'pt' | 'en' }[] = [
  { nombre: 'zymplo.com (es)', ruta: 'index.html', idioma: 'es' },
  { nombre: 'zymplo.com/pt/', ruta: 'pt/index.html', idioma: 'pt' },
  { nombre: 'zymplo.com/en/', ruta: 'en/index.html', idioma: 'en' },
  { nombre: 'py.zymplo.com (es)', ruta: 'py/index.html', idioma: 'es' },
  { nombre: 'br.zymplo.com (pt)', ruta: 'br/index.html', idioma: 'pt' },
  { nombre: 'us.zymplo.com (en)', ruta: 'us/index.html', idioma: 'en' },
];
const LARGO_MAXIMO = 28;
const quitar = process.env.RUBROS_QUITAR ?? '';
const sobran = process.env.RUBROS_SOBRAN ?? '';
const romper = process.env.RUBROS_ROMPER ?? '';

// Un rubro dentro de la carga de React del HTML: las comillas vienen escapadas (`\"`).
const RUBRO = /\\"id\\":\\"([a-z0-9-]+)\\",\\"n\\":\\"((?:(?!\\").)*?)\\",\\"caso\\":\\"([a-z-]+)\\",\\"b\\":\\"((?:(?!\\").)*?)\\"/g;

const problemas: string[] = [];
const resumen: string[] = [];
const idsEsperados = ESPERADO.rubros.map((r) => r.id);
problemas.push(...controlarLista(ESPERADO).map((x) => `scripts/rubros-267.json: ${x}`));
const casoEsperado = new Map(ESPERADO.rubros.map((r) => [r.id, r.caso]));
/* Dos clases de rubro: los publicados con una página por portada (`rubros-con-pagina-por-pais.json`) y los de una sola (`unica`). */
const unicas = new Set(ESPERADO.rubros.filter((r) => r.unica).map((r) => r.id));
const CON_PAGINA_POR_PAIS = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'rubros-con-pagina-por-pais.json'), 'utf8')) as string[];
const perdieron = CON_PAGINA_POR_PAIS.filter((i) => !casoEsperado.has(i) || unicas.has(i));
if (perdieron.length) problemas.push(`${perdieron.length} rubros ya publicados perderían sus páginas por país (${perdieron.slice(0, 5).join(', ')})`);
if (ESPERADO.rubros.length - unicas.size !== CON_PAGINA_POR_PAIS.length) problemas.push(`la lista marca ${ESPERADO.rubros.length - unicas.size} rubros con página por país y los publicados son ${CON_PAGINA_POR_PAIS.length}`);
/* El enlace que arma la web para un rubro, como queda compilado: el de una sola página va al dominio principal. */
const ENLACE_COMPILADO = /\(([\w$]+),([\w$]+),([\w$]+),([\w$]+)\)=>\1\.u\?`https:\/\/zymplo\.com\$\{[\w$]+\}\$\{\1\.id\}\/\?lang=\$\{\3\}&pais=\$\{\4\}`:\2\(`\$\{[\w$]+\}\$\{\1\.id\}`\)/;

const MARCADO_U = /\\"id\\":\\"([a-z0-9-]+)\\",\\"n\\":\\"(?:(?!\\").)*?\\",\\"caso\\":\\"[a-z-]+\\",\\"b\\":\\"(?:(?!\\").)*?\\"(?:,\\"p\\":true)?,\\"u\\":true/g;
const porIdioma: Record<string, number> = {};
for (const pagina of PAGINAS) {
  const ruta = join(DIST, pagina.ruta);
  if (!existsSync(ruta)) {
    problemas.push(`${pagina.nombre}: no existe ${pagina.ruta} en dist/ (no se pudo medir)`);
    continue;
  }
  const html = readFileSync(ruta, 'utf8');
  const hallados: { id: string; n: string; caso: string; b: string }[] = [];
  for (const m of html.matchAll(RUBRO)) hallados.push({ id: m[1], n: m[2], caso: m[3], b: m[4] });
  if (hallados.length === 0) {
    problemas.push(`${pagina.nombre}: la carga de React no trae ningún rubro (no se pudo medir)`);
    continue;
  }
  // La carga puede repetirse dentro del HTML (el directorio viaja una vez por cada lugar que lo usa): se mira un solo juego, el primero.
  const vistos = new Set<string>();
  const unico: typeof hallados = [];
  for (const h of hallados) {
    if (vistos.has(h.id)) break; // el primer id que se repite marca el comienzo de la segunda copia
    vistos.add(h.id);
    unico.push(h);
  }
  let lista = unico;
  if (quitar) lista = lista.filter((h) => h.id !== quitar);
  if (sobran) lista = [...lista, { id: sobran, n: 'sobra', caso: 'oficio', b: `${sobran}|sobra` }];
  const ids = new Set(lista.map((h) => h.id));
  const faltan = idsEsperados.filter((i) => !ids.has(i));
  const de_mas = [...ids].filter((i) => !casoEsperado.has(i));
  const repetidos = lista.length - ids.size;
  const marcadas = new Set([...html.matchAll(MARCADO_U)].map((m) => m[1]));
  const malMarcados = [...ids].filter((i) => casoEsperado.has(i) && marcadas.has(i) !== unicas.has(i));
  if (malMarcados.length) problemas.push(`${pagina.nombre}: ${malMarcados.length} rubros con la clase de página cambiada (${malMarcados.slice(0, 5).join(', ')})`);
  if (faltan.length) problemas.push(`${pagina.nombre}: faltan ${faltan.length} rubros (${faltan.slice(0, 6).join(', ')}${faltan.length > 6 ? '…' : ''})`);
  if (de_mas.length) problemas.push(`${pagina.nombre}: sobran ${de_mas.length} rubros que no están en el CSV (${de_mas.slice(0, 6).join(', ')})`);
  if (repetidos) problemas.push(`${pagina.nombre}: ${repetidos} rubros repetidos`);
  for (const h of lista) {
    const caso = casoEsperado.get(h.id);
    if (caso && h.caso !== caso) problemas.push(`${pagina.nombre}: «${h.id}» está como ${h.caso} y el CSV dice ${caso}`);
    // El nombre puede llevar una marca de país ({{segun:…}}) que el navegador resuelve al abrir: ahí no se mide el largo, sólo que no esté vacío.
    const nombre = h.n.replace(/\\u([0-9a-f]{4})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)));
    if (!nombre.trim()) problemas.push(`${pagina.nombre}: «${h.id}» no tiene nombre`);
    else if (!nombre.includes('{{') && [...nombre].length > LARGO_MAXIMO) problemas.push(`${pagina.nombre}: «${h.id}» tiene un nombre de ${[...nombre].length} letras (máximo ${LARGO_MAXIMO})`);
    if (!h.b.trim()) problemas.push(`${pagina.nombre}: «${h.id}» no tiene fila de búsqueda`);
  }
  resumen.push(`${pagina.nombre}: ${ids.size} rubros`);
  porIdioma[pagina.idioma] = Math.max(porIdioma[pagina.idioma] ?? 0, ids.size);
}

// 4 y 5 · Cada rubro lleva a su página, y la cifra que se ve es la de los rubros.
const PAGINA_DE_LA_CARGA = /\\"pagina\\":\\"(\/[a-z-]+\/)\\"/;
const CIFRA = /\+(\d+)(?:<!-- -->)? (?:rubros|ramos|trades)\b/g;
const LANG: Record<string, RegExp> = { es: /<html lang="es(?:-[A-Z]{2})?"/, pt: /<html lang="pt(?:-[A-Z]{2})?"/, en: /<html lang="en(?:-[A-Z]{2})?"/ };
let seguidos = 0;
let llegan = 0;
let cifras = 0;
const enOrden = new Set(idsEsperados);
const SEGUIDAS = [...PORTALES, ...RAICES];
/* Un `_redirects` que alcance la dirección de un rubro se la lleva aunque el archivo exista. */
const reglas = (existsSync(join(DIST, '_redirects')) ? readFileSync(join(DIST, '_redirects'), 'utf8') : (problemas.push('no hay dist/_redirects (no se pudo medir)'), ''))
  .split('\n')
  .map((l) => l.trim().split(/\s+/)[0])
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.replace(/^https?:\/\/[^/]+/, ''));
const exactas = new Set(reglas.filter((r) => !/[*:]/.test(r)));
const conComodin = reglas.filter((r) => /[*:]/.test(r)).map((r) => new RegExp(`^${r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:[a-z_]+/gi, '[^/]+')}$`));
const redirigida = (d: string) => [d, d.replace(/\/$/, '')].some((x) => exactas.has(x) || conComodin.some((re) => re.test(x)));

/* El enlace que arma el guion compilado en cada fila del directorio: `href:<link>(\`\${…}\${rubro.id}\`)`. */
const enlacesDe = new Map<string, string[]>();
function enlacesCompilados(anfitrion: string, src: string): string[] {
  const archivo = [join(DIST, anfitrion, src), join(DIST, src)].find((x) => existsSync(x));
  if (!archivo) return [];
  let hallados = enlacesDe.get(archivo);
  if (!hallados) {
    hallados = [...readFileSync(archivo, 'utf8').matchAll(/\("a",\{href:(.{1,120}?),"data-actividad":/g)].map((m) => m[1]);
    enlacesDe.set(archivo, hallados);
  }
  return hallados;
}
// En la primera pantalla va con condición: el HTML armado lleva la dirección de la elección y la página ya montada, la del rubro.
const DIBUJADO = /^(?:[\w$]+\?)?\(0,[\w$]+\.[\w$]+\)\([\w$]+\.rubro,[\w$]+,[\w$]+,[\w$]+\)(?::`\?necesidad=[^,]*#tu-caso`)?$/;
const armaElEnlace = new Map<string, boolean>();
function traeElEnlace(anfitrion: string, src: string): boolean {
  const archivo = [join(DIST, anfitrion, src), join(DIST, src)].find((x) => existsSync(x));
  if (!archivo) return false;
  if (!armaElEnlace.has(archivo)) armaElEnlace.set(archivo, ENLACE_COMPILADO.test(readFileSync(archivo, 'utf8')));
  return armaElEnlace.get(archivo)!;
}

for (const p of SEGUIDAS) {
  const ruta = join(DIST, p.portada);
  if (!existsSync(ruta)) {
    problemas.push(`${p.portada}: no existe en dist/ (no se pudo medir)`);
    continue;
  }
  const html = readFileSync(ruta, 'utf8');
  const ids = new Set([...html.matchAll(RUBRO)].map((m) => m[1]));
  const faltan = idsEsperados.filter((i) => !ids.has(i));
  if (ids.size !== enOrden.size || faltan.length) problemas.push(`${p.portada}: el directorio trae ${ids.size} rubros y faltan ${faltan.length} del CSV`);
  const familias = familiasDeLaCarga(html);
  if (!familias.length) problemas.push(`${p.portada}: no se pudieron leer las familias (no se pudo medir)`);
  const deFamilias = controlarPublicado(familias, ESPERADO);
  if (deFamilias.length) problemas.push(`${p.portada}: ${deFamilias.length} fallas de familias (${deFamilias.slice(0, 3).join(' · ')})`);
  const base = html.match(PAGINA_DE_LA_CARGA)?.[1];
  if (!base) {
    problemas.push(`${p.portada}: la carga no dice dónde están las páginas de los rubros`);
    continue;
  }
  const sinEnlace: string[] = [];
  for (const id of ids) {
    seguidos++;
    if (unicas.has(id)) {
      // Una sola página, en el dominio principal, con el idioma de la portada adentro.
      const enlace = id === romper ? '/' : `${base}${id}/`;
      const archivo = join(DIST, enlace.slice(1), 'index.html');
      const pagina = enlace !== '/' && !redirigida(enlace) && existsSync(archivo) ? readFileSync(archivo, 'utf8') : '';
      const enSuIdioma = p.idioma === 'es' ? LANG.es.test(pagina) : pagina.includes(`<template data-ru-lang="${p.idioma}"`);
      if (pagina.includes(`data-rubro="${id}"`) && enSuIdioma) llegan++;
      else sinEnlace.push(`${id} → ${enlace}`);
      continue;
    }
    // La dirección que arma la web al tocar, vista desde la raíz del dominio de esa portada.
    const enlace = id === romper ? '/' : `/${p.prefijo}${base.slice(1)}${id}/`;
    if (redirigida(enlace) || (p.anfitrion && redirigida(`/${p.anfitrion}${enlace}`))) sinEnlace.push(`${id} → ${enlace} (lo redirige _redirects)`);
    const archivo = join(DIST, p.anfitrion, enlace.slice(1), 'index.html');
    const pagina = enlace !== '/' && existsSync(archivo) ? readFileSync(archivo, 'utf8') : '';
    if (archivo === join(DIST, carpetaDeRubro(p, id), 'index.html') && pagina.includes(`data-rubro="${id}"`) && LANG[p.idioma].test(pagina)) llegan++;
    else sinEnlace.push(`${id} → ${enlace}`);
  }
  if (sinEnlace.length) problemas.push(`${p.portada}: ${sinEnlace.length} rubros no llegan a su página (${sinEnlace.slice(0, 4).join(', ')})`);
  const carpeta = join(DIST, p.anfitrion, p.prefijo, 'rubros');
  // En zymplo.com/rubros/ conviven las del directorio y las de una sola página, que se comparan una por una más abajo.
  const enPrincipal = !p.anfitrion && !p.prefijo;
  const escritas = existsSync(carpeta) ? readdirSync(carpeta).filter((x) => !enPrincipal || (ids.has(x) && !unicas.has(x))).length : 0;
  const esperadas = [...ids].filter((i) => !unicas.has(i)).length;
  if (escritas !== esperadas) problemas.push(`${p.portada}: hay ${escritas} páginas de rubro por país y se esperan ${esperadas}`);
  // La cifra visible: «+N rubros» más las sugerencias a la vista son todos los rubros.
  const visibles = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
  const sugeridas = visibles.match(/<ul\b[^>]*data-portada-ejemplos[\s\S]*?<\/ul>/)?.[0].match(/data-actividad="/g)?.length ?? 0;
  // El enlace dibujado: el que ya está en el HTML y el que arma el guion al abrir el directorio o buscar.
  for (const m of visibles.matchAll(/<a\b[^>]*\sdata-actividad="([a-z0-9-]+)"[^>]*>/g)) {
    const href = m[0].match(/\shref="([^"]*)"/)?.[1] ?? '';
    if (href.startsWith('?') && href.includes(`actividad=${m[1]}`)) continue;
    if (href.replace(/\/$/, '') !== `/${p.prefijo}${base.slice(1)}${m[1]}`) problemas.push(`${p.portada}: el enlace dibujado de «${m[1]}» va a ${href}`);
  }
  const compilados = [...html.matchAll(/<script\b[^>]*\ssrc="\/([^"]+\.js)"/g)].flatMap((m) => enlacesCompilados(p.anfitrion, m[1]));
  if (compilados.length < 2) problemas.push(`${p.portada}: no se pudo medir el enlace que dibuja el guion (${compilados.length} filas halladas, se esperan 2 o más)`);
  else for (const h of compilados) if (!DIBUJADO.test(h)) problemas.push(`${p.portada}: el guion dibuja una fila con href:${h.slice(0, 40)}, que no es la página del rubro`);
  const guiones = [...html.matchAll(/<script\b[^>]*\ssrc="\/([^"]+\.js)"/g)];
  if (!guiones.some((m) => traeElEnlace(p.anfitrion, m[1]))) problemas.push(`${p.portada}: ningún guion arma el enlace de un rubro como se espera (página por país o la única del dominio principal)`);
  const dichas = [...visibles.matchAll(CIFRA)].map((m) => Number(m[1]));
  if (!sugeridas || !dichas.length) problemas.push(`${p.portada}: no se pudo medir la cifra (${dichas.length} cifras, ${sugeridas} sugerencias)`);
  else if (dichas.some((n) => n + sugeridas !== ids.size)) problemas.push(`${p.portada}: dice +${dichas.join(', +')} con ${sugeridas} a la vista y el directorio tiene ${ids.size}`);
  else cifras++;
}

// Los comercios están en el grupo de comercio en el directorio de cada portada (`agrupar-comercios.ts`): en el HTML y en las
// cargas `.txt`, que llevan la misma lista sin escapar.
/**
 * Los comercios que el directorio de ese texto no trae en el grupo de comercio (`fuera`) y los que trae además en otro lado
 * (`repetidos`). `q` es la comilla como está escrita (`"` o `\"`).
 */
function comerciosMalAgrupados(texto: string, q: string): { fuera: string[]; repetidos: string[] } {
  const c = q.replace(/\\/g, '\\\\');
  // Cada tramo empieza en un grupo y termina donde empieza el siguiente.
  const tramos = texto.split(new RegExp(`(?=\\{${c}id${c}:${c}[a-z0-9-]+${c},${c}icono${c}:)`));
  const comercio = tramos.find((t) => t.startsWith(`{${q}id${q}:${q}${GRUPO_DE_COMERCIO}${q}`)) ?? '';
  const rubro = new RegExp(`${c}id${c}:${c}([a-z0-9-]+)${c},${c}n${c}:`, 'g');
  const delGrupo = new Set([...comercio.slice(0, comercio.indexOf('}]}') + 1).matchAll(rubro)].map((m) => m[1]));
  const veces = new Map<string, number>();
  for (const m of texto.matchAll(rubro)) veces.set(m[1], (veces.get(m[1]) ?? 0) + 1);
  return {
    fuera: RUBROS_DE_COMERCIO.filter((id) => !delGrupo.has(id)),
    repetidos: RUBROS_DE_COMERCIO.filter((id) => (veces.get(id) ?? 0) > 1),
  };
}
const comillaDe = (texto: string) => ['\\"', '"'].find((q) => texto.includes(`${q}familias${q}:[{`));
const archivosDe = (dir: string): string[] =>
  readdirSync(join(DIST, dir), { withFileTypes: true }).flatMap((e) => {
    const ruta = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return e.name === '_next' || e.name === 'rubros' ? [] : archivosDe(ruta);
    return /\.(html|txt)$/.test(e.name) ? [ruta] : [];
  });
// Cada portada tiene que traer el directorio en su HTML y en sus tres cargas `.txt`; los demás archivos que lo traigan también se miran.
const CARGAS_DE_PORTADA = ['index.txt', '__next._full.txt', '__next.$d$lang.__PAGE__.txt'];
const cargaDe = (portada: string, carga: string) => portada.replace(/index\.html$/, () => carga);
const cargasExigidas = SEGUIDAS.flatMap((p) => CARGAS_DE_PORTADA.map((carga) => cargaDe(p.portada, carga)));
const obligados = new Set([...SEGUIDAS.map((p) => p.portada), ...cargasExigidas]);
const agrupados = new Set<string>();
const cargas = new Set(cargasExigidas);
for (const ruta of new Set([...obligados, ...archivosDe('')])) {
  const esperado = `se esperaban ${RUBROS_DE_COMERCIO.join(', ')} en «${GRUPO_DE_COMERCIO}»`;
  if (!existsSync(join(DIST, ruta))) {
    problemas.push(`${ruta}: no existe en dist/ (no se pudo medir; ${esperado})`);
    continue;
  }
  const texto = readFileSync(join(DIST, ruta), 'utf8');
  // Una carga cortada a la mitad puede conservar el directorio entero: las de Next terminan en salto de línea.
  if (ruta.endsWith('.txt') && obligados.has(ruta) && !texto.endsWith('\n')) {
    problemas.push(`${ruta}: la carga está vacía o cortada (no termina en salto de línea)`);
    continue;
  }
  const q = comillaDe(texto);
  if (!q) {
    if (obligados.has(ruta)) problemas.push(`${ruta}: no trae el directorio de rubros (no se pudo medir; ${esperado})`);
    continue;
  }
  if (ruta.endsWith('.txt')) cargas.add(ruta);
  const { fuera, repetidos } = comerciosMalAgrupados(texto, q);
  if (fuera.length) problemas.push(`${ruta}: fuera del grupo de comercio: ${fuera.join(', ')} (${esperado})`);
  if (repetidos.length) problemas.push(`${ruta}: repetidos fuera de su lugar: ${repetidos.join(', ')} (cada comercio va una sola vez, en «${GRUPO_DE_COMERCIO}»)`);
  if (!fuera.length && !repetidos.length) agrupados.add(ruta);
}
// `__next._full.txt` es la misma carga que `index.txt`: si difieren, una de las dos quedó cortada o vieja.
for (const p of SEGUIDAS) {
  const [una, otra] = ['index.txt', '__next._full.txt'].map((carga) => cargaDe(p.portada, carga));
  if (existsSync(join(DIST, una)) && existsSync(join(DIST, otra)) && readFileSync(join(DIST, una), 'utf8') !== readFileSync(join(DIST, otra), 'utf8')) {
    problemas.push(`${otra}: no es igual a ${una}`);
  }
}
resumen.push(`comercios en «${GRUPO_DE_COMERCIO}»: ${SEGUIDAS.filter((p) => agrupados.has(p.portada)).length} de ${SEGUIDAS.length} portadas · ${[...agrupados].filter((r) => r.endsWith('.txt')).length} de ${cargas.size} cargas .txt`);

// La página de cada comercio nombra el grupo como el directorio de la portada de su portal, para cada país que la lee (`generar-rubros.ts`).
/** El grupo que nombra la página: `''` es el que está a la vista y el resto, el de la variante de cada país. */
function grupoQueNombra(html: string): Map<string, string> {
  const nombre = (t: string) => t.match(/<p class="ru-sub">([^<]*)<\/p>/)?.[1] ?? '';
  const porPais = new Map([['', nombre(html.replace(/<template\b[\s\S]*?<\/template>/g, ''))]]);
  for (const t of html.matchAll(/<template data-ru-pais="([^"]*)"[^>]*>([\s\S]*?)<\/template>/g)) for (const pais of t[1].split(' ')) porPais.set(pais, nombre(t[2]));
  return porPais;
}
/** El nombre del grupo de comercio en el directorio de esa portada, escrito como queda en el HTML de una página (`generar-rubros.ts`). */
function nombreEnElDirectorio(portada: string): string | undefined {
  if (!existsSync(join(DIST, portada))) return undefined;
  const crudo = readFileSync(join(DIST, portada), 'utf8').match(
    new RegExp(`\\\\"id\\\\":\\\\"${GRUPO_DE_COMERCIO}\\\\",\\\\"icono\\\\":\\\\"[A-Za-z0-9]+\\\\",\\\\"nombre\\\\":\\\\"((?:(?!\\\\").)*)\\\\"`),
  )?.[1];
  if (!crudo) return undefined;
  // Viene escapado dos veces: como texto del guion y, adentro, como texto de la carga.
  const nombre = JSON.parse(`"${JSON.parse(`"${crudo}"`)}"`) as string;
  return nombre.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const malNombradas: string[] = [];
let deComercio = 0;
for (const p of PORTALES) {
  const paginaDe = (id: string) => `${carpetaDeRubro(p, id)}/index.html`;
  const esperado = nombreEnElDirectorio(p.portada);
  if (!esperado) {
    problemas.push(`${p.portada}: no se pudo leer el nombre del grupo «${GRUPO_DE_COMERCIO}» en el directorio`);
    continue;
  }
  for (const id of RUBROS_DE_COMERCIO) {
    const ruta = paginaDe(id);
    if (!existsSync(join(DIST, ruta))) {
      problemas.push(`${ruta}: no existe en dist/ (se esperaba el grupo «${esperado}»)`);
      continue;
    }
    const dichos = grupoQueNombra(readFileSync(join(DIST, ruta), 'utf8'));
    const mal = [...dichos].flatMap(([pais, dicho]) =>
      dicho === esperado ? [] : [`dice «${dicho}»${pais ? ` a quien está en ${pais}` : ''} y el directorio de ${p.portada} dice «${esperado}»`],
    );
    if (mal.length) malNombradas.push(`${ruta}: ${mal[0]}`);
    else deComercio++;
  }
}
if (malNombradas.length) problemas.push(`${malNombradas.length} páginas de rubro de comercio con otro grupo`, ...malNombradas);
resumen.push(`páginas de rubro de comercio que nombran su grupo: ${deComercio} de ${PORTALES.length * RUBROS_DE_COMERCIO.length}`);

// Toda portada con directorio tiene que estar en la lista que se sigue.
const enLista = new Set(SEGUIDAS.map((p) => p.portada));
const buscar = (dir: string, nivel: number): string[] =>
  readdirSync(join(DIST, dir), { withFileTypes: true }).flatMap((e) => {
    const ruta = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return nivel < 2 && e.name !== '_next' && e.name !== 'rubros' ? buscar(ruta, nivel + 1) : [];
    return e.name === 'index.html' && PAGINA_DE_LA_CARGA.test(readFileSync(join(DIST, ruta), 'utf8')) ? [ruta] : [];
  });
for (const sinSeguir of buscar('', 0).filter((r) => !enLista.has(r))) problemas.push(`${sinSeguir}: lleva el directorio y sus enlaces no se siguen`);

// 9 · Los rubros investigados: cada uno su página (ni una de menos, ni una de más), con los tres idiomas, y la cuenta de la lista.
// Y fuera de `br/` ninguna página de rubro ni la lista nombra Pix (la <template> que sólo lee quien está en Brasil no cuenta).
const carpetaPrincipal = join(DIST, 'rubros');
let escritasPrincipal = existsSync(carpetaPrincipal) ? readdirSync(carpetaPrincipal) : [];
if (quitar) escritasPrincipal = escritasPrincipal.filter((x) => x !== quitar);
if (sobran) escritasPrincipal = [...escritasPrincipal, sobran];
const esperados = new Set([...idsEsperados, ...INVESTIGADOS.rubros.map((r) => r.id)]);
if (new Set(INVESTIGADOS.rubros.map((r) => r.id)).size !== INVESTIGADOS.rubros.length || INVESTIGADOS.rubros.length !== INVESTIGADOS.nuevos) problemas.push('rubros-investigados.json repite ids o su cuenta no es la suya');
const hay = new Set(escritasPrincipal);
const sinPagina = [...esperados].filter((x) => !hay.has(x));
const deSobra = [...hay].filter((x) => !esperados.has(x));
if (sinPagina.length) problemas.push(`zymplo.com/rubros/: faltan ${sinPagina.length} páginas (${sinPagina.slice(0, 5).join(', ')})`);
if (deSobra.length) problemas.push(`zymplo.com/rubros/: sobran ${deSobra.length} páginas (${deSobra.slice(0, 5).join(', ')})`);
let investigadasBien = 0;
const enElDirectorio = new Set(idsEsperados);
const deUnaPagina = [...unicas, ...INVESTIGADOS.rubros.map((r) => r.id).filter((i) => !enElDirectorio.has(i))];
for (const id of deUnaPagina) {
  const archivo = join(carpetaPrincipal, id, 'index.html');
  const html = existsSync(archivo) ? readFileSync(archivo, 'utf8') : '';
  const texto = html.replace(/<(style|script)\b[\s\S]*?<\/\1>/g, ' ').replace(/<footer\b[\s\S]*?<\/footer>/g, ' ').replace(/<[^>]*>/g, ' ');
  if (html.includes(`data-rubro="${id}"`) && ['pt', 'en'].every((i) => html.includes(`<template data-ru-lang="${i}"`)) && !/(?<!manu)factur|fatur|invoic|nota fiscal/i.test(texto) && !/pr[oó]ximamente|em breve|coming soon/i.test(texto)) investigadasBien++;
}
if (investigadasBien !== deUnaPagina.length) problemas.push(`rubros de una sola página: ${deUnaPagina.length - investigadasBien} páginas sin sus tres idiomas, o con facturas o «próximamente»`);
const lista = join(DIST, CARPETA_DE_LA_LISTA, 'index.html');
const htmlDeLaLista = existsSync(lista) ? readFileSync(lista, 'utf8') : '';
const cuentas = [...htmlDeLaLista.matchAll(/data-cuenta="(\d+)"/g)].map((m) => Number(m[1]));
const filas = (htmlDeLaLista.match(/data-fila=""/g) ?? []).length;
if (cuentas.length !== IDIOMAS.length || cuentas.some((n) => n !== esperados.size || n !== hay.size) || filas !== esperados.size * IDIOMAS.length) {
  problemas.push(`${CARPETA_DE_LA_LISTA}: dice ${cuentas.join(', ') || 'nada'} con ${filas} filas; hay ${hay.size} páginas y ${esperados.size} rubros`);
}

// El país del enlace (`?pais=`) no se pierde: se corre el guion de la página sobre sus enlaces, en cada idioma.
const AL_DIRECTORIO = new RegExp(`^/(?:(?:pt|en)/)?(?:rubros|${CARPETA_DE_LA_LISTA})/`);
let conPais = 0;
let alDirectorio = 0;
const sinPais: string[] = [];
for (const archivo of [lista, ...deUnaPagina.map((id) => join(carpetaPrincipal, id, 'index.html'))]) {
  const html = existsSync(archivo) ? readFileSync(archivo, 'utf8') : '';
  const guion = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)?.[1] ?? '';
  const vistas = [html.split('<template ')[0], ...[...html.matchAll(/<template data-ru-lang[^>]*>([\s\S]*?)<\/template>/g)].map((m) => m[1])];
  for (const vista of vistas) {
    for (const consulta of ['?lang=es&pais=br', '?lang=es&pais=BR', '?lang=es']) {
      const enlaces = [...vista.matchAll(/<a\s([^>]*)>/g)].map((m) => new Map([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]] as const)));
      const antes = enlaces.map((a) => a.get('href') ?? '');
      const documento = {
        querySelectorAll: (selector: string) => {
          const partes = selector.split(',').map((s) => s.match(/^a\[([\w-]+)(?:\^="([^"]*)")?\]$/) ?? [s, '', '']);
          return enlaces
            .filter((a) => partes.some(([, atributo, comienzo]) => a.has(atributo) && a.get(atributo)!.startsWith(comienzo ?? '')))
            .map((a) => ({ getAttribute: (n: string) => a.get(n) ?? null, setAttribute: (n: string, v: string) => a.set(n, v) }));
        },
      };
      new Function('document', 'location', guion)(documento, { search: consulta });
      const pais = new URLSearchParams(consulta).get('pais');
      antes.forEach((href, i) => {
        if (!AL_DIRECTORIO.test(href)) return;
        const quedo = enlaces[i].get('href')!;
        const esperado = pais ? `${href}${href.includes('?') ? '&' : '?'}pais=${pais}` : href;
        if (pais) alDirectorio++;
        if (quedo !== esperado) sinPais.push(`${archivo.slice(DIST.length + 1)} ${consulta}: ${quedo}`);
        else if (pais) conPais++;
      });
    }
  }
}
if (!alDirectorio) problemas.push('no se miró ningún enlace con país');
if (sinPais.length) problemas.push(`${sinPais.length} enlaces pierden o cambian el país (${conPais} de ${alDirectorio} lo llevan; ${sinPais.slice(0, 3).join(' · ')})`);

const conPixAfuera = readdirSync(DIST, { recursive: true, encoding: 'utf8' })
  .map((x) => x.split('\\').join('/'))
  .filter((x) => !x.startsWith('br/') && (/(^|\/)rubros\/[^/]+\/index\.html$/.test(x) || x === `${CARPETA_DE_LA_LISTA}/index.html`))
  .filter((x) => /\bpix\b/i.test(readFileSync(join(DIST, x), 'utf8').replace(/<(style|script)\b[\s\S]*?<\/\1>|<template data-ru-pais="br"[\s\S]*?<\/template>/g, ' ')));
if (conPixAfuera.length) problemas.push(`${conPixAfuera.length} páginas fuera de br/ nombran Pix (${conPixAfuera.slice(0, 3).join(', ')})`);

// 6 y 8 · Lo que lee cada país en las páginas de rubro.
const FACTURAR = /factur|fatur|invoic|nota fiscal/i;
const DE_TU = /(?<![\p{L}])(Abre|Cuéntanos|Puedes|Hablas|Sacas|Vendes|Compras y|Elige|Mira|Revisa|Conoce|Consulta tus)(?![\p{L}])/u;
const VOSEAN = ['ar', 'py', 'uy'];
const CAJA_VIEJA = [
  /en la contabilidad\.|na contabilidade\.|in the books\./,
  /a una sola bandeja|em uma só caixa|in one inbox/,
  /El bot atiende primero|O bot atende primeiro|The bot answers first/,
  /Explica su caso|Ele explica o caso|They explain their case/,
  /mapa que se mueve solo|mapa que se move sozinho|map that moves by itself/,
  /como una película|como um filme|like a movie/,
  /cerrada con motivo|fechado com motivo|closed with a reason/,
];
const leido = (t: string) => t.replace(/<(style|script|template)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ');
let revisadas = 0;
const fallas = new Map<string, string[]>();
const anotar = (que: string, donde: string) => fallas.set(que, [...(fallas.get(que) ?? []), donde]);
for (const p of PORTALES) {
  const carpeta = join(DIST, p.anfitrion, p.prefijo, 'rubros');
  for (const id of existsSync(carpeta) ? readdirSync(carpeta) : []) {
    const archivo = join(carpeta, id, 'index.html');
    if (!existsSync(archivo)) continue;
    const html = readFileSync(archivo, 'utf8');
    const donde = carpetaDeRubro(p, id);
    revisadas++;
    if (CAJA_VIEJA.some((re) => re.test(html))) anotar('trae una línea de la caja vieja', donde);
    const plantillas = [...html.matchAll(/<template data-ru-pais="([^"]*)" data-titulo="([^"]*)" data-descripcion="([^"]*)">([\s\S]*?)<\/template>/g)];
    const cambia = html.includes('"zymplo-pais"') && html.includes("template[data-ru-pais~=");
    if (plantillas.length && !cambia) anotar('trae variantes por país y no el guion que las pone', donde);
    /** Lo que lee quien está en `pais`: la variante de su país, si hay, o la página tal cual. */
    const lee = (pais: string) => {
      const t = pais === p.pais || !cambia ? undefined : plantillas.find((m) => m[1].split(' ').includes(pais));
      if (!t) return { todo: `${leido(html)} ${[...html.matchAll(/<meta[^>]*content="([^"]*)"/g)].map((m) => m[1]).join(' ')}`, cuerpo: leido(html) };
      const pie = html.match(/<footer\b[\s\S]*<\/footer>/)?.[0] ?? '';
      return { todo: `${t[2]} ${t[3]} ${leido(t[4])} ${leido(pie)}`, cuerpo: leido(t[4]) };
    };
    for (const pais of PAISES_SIN_RUTA_DE_NOTA) {
      // Portugal no tiene contexto propio en la web nueva: lee el neutro, como su portada.
      if (pais === 'pt') continue;
      if (FACTURAR.test(lee(pais).todo)) anotar(`le nombra facturas a quien está en ${pais}`, donde);
    }
    if (p.pais === 'otro' && p.idioma === 'es') for (const pais of VOSEAN) if (DE_TU.test(lee(pais).cuerpo)) anotar(`le habla de tú a quien está en ${pais}`, donde);
  }
}
if (!revisadas) problemas.push('no se revisó ninguna página de rubro');
for (const [que, donde] of fallas) problemas.push(`${donde.length} páginas: ${que} (${donde.slice(0, 3).join(', ')})`);

if (problemas.length) {
  console.error('❌ check-rubros: los rubros publicados no son los del CSV, no llegan a su página o la cifra no es la suya');
  for (const p of problemas.slice(0, 40)) console.error(`   - ${p}`);
  if (problemas.length > 40) console.error(`   … y ${problemas.length - 40} más`);
  process.exit(1);
}
console.log(`✅ check-rubros: ${investigadasBien} páginas de rubros investigados (es, pt, en) · lista con ${esperados.size} rubros, igual a las páginas`);
console.log(`✅ check-rubros: ${conPais} de ${alDirectorio} enlaces al directorio llevan el país del enlace de entrada`);
console.log(`✅ check-rubros: ${llegan} de ${seguidos} enlaces llegan a su página (${SEGUIDAS.length} portadas) · cifra igual al directorio en ${cifras} de ${SEGUIDAS.length}`);
console.log(`✅ check-rubros: ${revisadas} páginas de rubro sin facturas para ${PAISES_SIN_RUTA_DE_NOTA.filter((x) => x !== 'pt').join(' ni ')}, con voseo donde se vosea y sin líneas de la caja vieja`);
console.log(`✅ check-rubros: ${idsEsperados.length} rubros en cada portada (${PAGINAS.length} páginas · es ${porIdioma.es} · pt ${porIdioma.pt} · en ${porIdioma.en}), ids y familias iguales a la lista, casos iguales, nombres de hasta ${LARGO_MAXIMO} letras`);
for (const r of resumen) console.log(`   ${r}`);
