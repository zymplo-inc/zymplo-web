/**
 * Candado de los rubros de la web («¿A qué te dedicás?» y su directorio). Corre al final de `npm run build`, sobre `dist/` ya armado.
 *
 * La web nueva lleva el directorio de rubros dentro de la carga de React de cada portada (`"rubros":{"familias":[{"id":…,"n":…,"caso":…,"b":…}]}`).
 * Este candado lee ESA carga, en el HTML que se publica, y exige que:
 *   1. cada portada (español en la raíz, `/pt/` y `/en/`, y la de un país de cada idioma: `br`, `us`, `py`) traiga exactamente los 267 rubros
 *      de `scripts/rubros-267.json` (los ids de `lote-267.csv` del paquete al 100): ninguno de menos, ninguno de más, ninguno repetido;
 *   2. cada rubro conserve su caso (`oficio`, `comercio`, `reparto`, `equipo`, `llamadas`…), que decide qué herramienta le arma la caja;
 *   3. cada rubro tenga su nombre en ese idioma (no vacío, hasta 28 letras) y su fila de búsqueda (`b`) con palabras.
 * El buscador y el reconocedor de la caja (que cada uno de los 267 se encuentre por su nombre y por sus alias, en los tres idiomas) los controla
 * `herramientas/v2/verificacion/controlar_rubros.mjs` del código fuente de la web; acá se mira lo que de verdad quedó publicado.
 *
 * Si algo no se puede leer (una portada sin carga de rubros, un archivo que falta) termina con error: un 0 sin leer nada no es un 0.
 * Además sigue los enlaces, en cada idioma y en cada portada de país (`portales-rubros.ts`):
 *   4. cada rubro del directorio lleva a SU página en `dist/`: la dirección que la web arma con `"pagina"` de la carga (ni la portada ni un
 *      404), en el idioma de la portada, y no hay páginas de rubro de más;
 *   6. donde la app no emite (`PAISES_SIN_RUTA_DE_NOTA`: Argentina, Estados Unidos y Portugal), ni la descripción ni el cuerpo de
 *      una página de rubro hablan de facturar o de la nota fiscal.
 *   5. la cifra que se ve en la primera pantalla («+N rubros») es la cantidad de rubros menos las sugerencias que están a la vista.
 *
 *   7. cada página es la de SU rubro: el título lleva su nombre, la placa y el WhatsApp son los de su caso y su país según
 *      `web-nueva/rubros.json`, y lo que no está a la venta se consulta y lo dice; los enlaces de rubro que ya vienen escritos en
 *      la portada llevan a una página que existe; las raíces de `br.` y `us.` (en su idioma) también se miran.
 *
 * Prueba de rotura: `RUBROS_QUITAR=<id> tsx scripts/check-rubros.ts` borra ese rubro de lo que se mide y tiene que salir 1;
 * `RUBROS_SOBRAN=<id>` suma uno que no está en el CSV y también tiene que salir 1; `RUBROS_ROMPER=<id>` hace que su enlace
 * vaya a la portada, y también tiene que salir 1.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PORTALES, carpetaDeRubro } from './portales-rubros';
import { PAISES_SIN_RUTA_DE_NOTA } from '../src/data/alcanceHoy';

const DIST = join(process.cwd(), 'dist');
const ESPERADO = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'rubros-267.json'), 'utf8')) as { filas: number; rubros: { id: string; caso: string }[] };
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
if (ESPERADO.rubros.length !== ESPERADO.filas || new Set(idsEsperados).size !== ESPERADO.filas || ESPERADO.filas !== 267) {
  problemas.push(`scripts/rubros-267.json no trae 267 ids distintos (filas ${ESPERADO.filas}, trae ${ESPERADO.rubros.length}, distintos ${new Set(idsEsperados).size})`);
}
const casoEsperado = new Map(ESPERADO.rubros.map((r) => [r.id, r.caso]));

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
type Datos = Record<string, Record<string, { ui: { titulo: string; consultar: string; aunNo: string; empezar: string }; casos: Record<string, { producto: string; aLaVenta: boolean }>; saludo: string; whatsapp: string; rubros: { id: string; n: string; caso: string }[] }>>;
const DATOS = JSON.parse(readFileSync(join(process.cwd(), 'web-nueva', 'rubros.json'), 'utf8')) as Datos;
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Las raíces de `br.` y `us.` muestran su idioma y enlazan con prefijo: se miran como un portal más, con las páginas de ese idioma. */
const RAICES = (['br', 'us'] as const).map((cc) => {
  const idioma = cc === 'br' ? ('pt' as const) : ('en' as const);
  return { anfitrion: cc, idioma, prefijo: `${idioma}/` as const, pais: cc, portada: `${cc}/index.html` };
});
const DE_FACTURAR = /factur|fatur|invoic|nota fiscal/i;
const SIN_EMITIR: readonly string[] = PAISES_SIN_RUTA_DE_NOTA;
let sinPromesa = 0;
for (const p of [...PORTALES, ...RAICES]) {
  const ruta = join(DIST, p.portada);
  if (!existsSync(ruta)) {
    problemas.push(`${p.portada}: no existe en dist/ (no se pudo medir)`);
    continue;
  }
  const html = readFileSync(ruta, 'utf8');
  const ids = new Set([...html.matchAll(RUBRO)].map((m) => m[1]));
  const faltan = idsEsperados.filter((i) => !ids.has(i));
  if (ids.size !== enOrden.size || faltan.length) problemas.push(`${p.portada}: el directorio trae ${ids.size} rubros y faltan ${faltan.length} del CSV`);
  const base = html.match(PAGINA_DE_LA_CARGA)?.[1];
  if (!base) {
    problemas.push(`${p.portada}: la carga no dice dónde están las páginas de los rubros`);
    continue;
  }
  const sinEnlace: string[] = [];
  const prometen: string[] = [];
  const ajenas: string[] = [];
  const lugar = DATOS[p.idioma][p.pais];
  for (const id of ids) {
    seguidos++;
    // La dirección que arma la web al tocar, vista desde la raíz del dominio de esa portada.
    const enlace = id === romper ? '/' : `/${p.prefijo}${base.slice(1)}${id}/`;
    const archivo = join(DIST, p.anfitrion, enlace.slice(1), 'index.html');
    const pagina = enlace !== '/' && existsSync(archivo) ? readFileSync(archivo, 'utf8') : '';
    if (archivo === join(DIST, carpetaDeRubro(p, id), 'index.html') && pagina.includes(`data-rubro="${id}"`) && LANG[p.idioma].test(pagina)) llegan++;
    else sinEnlace.push(`${id} → ${enlace}`);
    const r = lugar.rubros.find((x) => x.id === id);
    if (pagina && r) {
      const c = lugar.casos[r.caso];
      const boton = pagina.match(/<a class="ru-boton" data-empezar="[^"]*" href="([^"]*)"[^>]*>([^<]*)<\/a>/);
      const suya =
        pagina.includes(`<h1 class="ru-titulo font-display">${esc(lugar.ui.titulo.replace('{rubro}', r.n))}</h1>`) &&
        pagina.includes(`data-product="${c.producto}"`) &&
        boton?.[1] === esc(`${lugar.whatsapp}?text=${encodeURIComponent(`${lugar.saludo}: ${r.n}`)}`) &&
        boton[2] === esc(c.aLaVenta ? lugar.ui.empezar : lugar.ui.consultar) &&
        (c.aLaVenta || pagina.includes(`data-aun-no="">${esc(lugar.ui.aunNo)}<`));
      if (!suya) ajenas.push(id);
    }
    if (SIN_EMITIR.includes(p.anfitrion) && pagina) {
      const descripcion = pagina.match(/<meta name="description" content="([^"]*)"/)?.[1];
      const cuerpo = pagina.match(/<main\b[\s\S]*?<\/main>/)?.[0].replace(/<[^>]*>/g, ' ');
      if (!descripcion || !cuerpo) prometen.push(`${id} (no se pudo medir)`);
      else if (DE_FACTURAR.test(`${descripcion} ${cuerpo}`)) prometen.push(id);
      else sinPromesa++;
    }
  }
  if (ajenas.length) problemas.push(`${p.portada}: ${ajenas.length} páginas de rubro no dicen lo de su rubro (${ajenas.slice(0, 4).join(', ')})`);
  // Los enlaces de rubro que la portada ya trae escritos (las sugerencias): los que ve la persona, no los que arma este control.
  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]*\/rubros\/[^"]*)"/g)) {
    if (!href.startsWith('/') || !existsSync(join(DIST, p.anfitrion, href.split(/[?#]/)[0], 'index.html'))) problemas.push(`${p.portada}: el enlace ${href} no llega a una página`);
  }
  if (prometen.length) problemas.push(`${p.portada}: ${prometen.length} páginas de rubro hablan de facturar donde la app no emite (${prometen.slice(0, 4).join(', ')})`);
  if (sinEnlace.length) problemas.push(`${p.portada}: ${sinEnlace.length} rubros no llegan a su página (${sinEnlace.slice(0, 4).join(', ')})`);
  const carpeta = join(DIST, p.anfitrion, p.prefijo, 'rubros');
  const escritas = existsSync(carpeta) ? readdirSync(carpeta).length : 0;
  if (escritas !== ids.size) problemas.push(`${p.portada}: hay ${escritas} páginas de rubro y ${ids.size} rubros en el directorio`);
  // La cifra visible: «+N rubros» más las sugerencias a la vista son todos los rubros.
  const visibles = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
  const sugeridas = visibles.match(/<ul\b[^>]*data-portada-ejemplos[\s\S]*?<\/ul>/)?.[0].match(/data-actividad="/g)?.length ?? 0;
  const dichas = [...visibles.matchAll(CIFRA)].map((m) => Number(m[1]));
  if (!sugeridas || !dichas.length) problemas.push(`${p.portada}: no se pudo medir la cifra (${dichas.length} cifras, ${sugeridas} sugerencias)`);
  else if (dichas.some((n) => n + sugeridas !== ids.size)) problemas.push(`${p.portada}: dice +${dichas.join(', +')} con ${sugeridas} a la vista y el directorio tiene ${ids.size}`);
  else cifras++;
}

if (problemas.length) {
  console.error('❌ check-rubros: los rubros publicados no son los del CSV, no llegan a su página o la cifra no es la suya');
  for (const p of problemas.slice(0, 40)) console.error(`   - ${p}`);
  if (problemas.length > 40) console.error(`   … y ${problemas.length - 40} más`);
  process.exit(1);
}
console.log(`✅ check-rubros: ${llegan} de ${seguidos} enlaces llegan a su página (${PORTALES.length + RAICES.length} portadas) · cifra igual al directorio en ${cifras} de ${PORTALES.length + RAICES.length}`);
console.log(`✅ check-rubros: ${sinPromesa} páginas sin nada de facturar donde la app no emite (${SIN_EMITIR.join(', ')})`);
console.log(`✅ check-rubros: 267 rubros en cada portada (${PAGINAS.length} páginas · es ${porIdioma.es} · pt ${porIdioma.pt} · en ${porIdioma.en}), ids iguales a lote-267.csv, casos iguales, nombres de hasta ${LARGO_MAXIMO} letras`);
for (const r of resumen) console.log(`   ${r}`);
