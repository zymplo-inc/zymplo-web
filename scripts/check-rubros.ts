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
 * Prueba de rotura: `RUBROS_QUITAR=<id> tsx scripts/check-rubros.ts` borra ese rubro de lo que se mide y tiene que salir 1;
 * `RUBROS_SOBRAN=<id>` suma uno que no está en el CSV y también tiene que salir 1.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

if (problemas.length) {
  console.error('❌ check-rubros: los rubros publicados no son los 267 del CSV');
  for (const p of problemas.slice(0, 40)) console.error(`   - ${p}`);
  if (problemas.length > 40) console.error(`   … y ${problemas.length - 40} más`);
  process.exit(1);
}
console.log(`✅ check-rubros: 267 rubros en cada portada (${PAGINAS.length} páginas · es ${porIdioma.es} · pt ${porIdioma.pt} · en ${porIdioma.en}), ids iguales a lote-267.csv, casos iguales, nombres de hasta ${LARGO_MAXIMO} letras`);
for (const r of resumen) console.log(`   ${r}`);
