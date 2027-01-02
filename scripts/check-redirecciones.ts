/**
 * Candado de las direcciones fijas que redirigen. Corre al final de `npm run build`, sobre `dist/`.
 *
 *   1. `dist/_redirects` tiene un 301 para cada una, con y sin barra final, hacia el destino de la tabla.
 *      Manda la primera regla que alcanza a la dirección, como en Cloudflare Pages.
 *   2. El destino es una página que existe en `dist/` y que no vuelve a redirigir.
 *   3. La página intermedia sigue estando y lleva al mismo destino: el servidor del dominio principal la copia.
 *   4. En la carpeta de cada país, las siete de `POR_PAIS` tienen su página intermedia hacia `/{país}/legal/…`, y ese
 *      documento existe y no vuelve a redirigir. Una carpeta de país que no esté en `PAISES` también hace fallar.
 *
 * La tabla está escrita acá a propósito: leerla de `src/data/` dejaría quitar una redirección sin que nada falle.
 *
 * Uso: tsx scripts/check-redirecciones.ts [carpeta]   (por defecto, dist)
 * Sale con 0 (bien), 1 (está mal) o 2 (no pude medir).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const DIST = resolve(process.argv[2] ?? 'dist');

const ESPERADAS: Record<string, string> = {
  '/app/dashboard/': '/',
  '/app/agenda/': '/',
  '/app/cobranzas/': '/',
  '/app/gastos/': '/',
  '/legal/delete-request/': '/legal/delete-account/',
  '/privacy/': '/legal/privacy/',
  '/privacy/delete/': '/legal/delete-account/',
  '/soporte/': '/legal/support/',
  '/support/': '/legal/support/',
  '/suporte/': '/pt/legal/support/',
  '/terms/': '/legal/terms/',
};

const PAISES = ['ar', 'bo', 'br', 'cl', 'co', 'cr', 'ec', 'es', 'mx', 'pe', 'pt', 'py', 'us', 'uy'];
const POR_PAIS: Record<string, string> = {
  'legal/delete-request': 'delete-account',
  'privacy': 'privacy',
  'privacy/delete': 'delete-account',
  'soporte': 'support',
  'support': 'support',
  'suporte': 'support',
  'terms': 'terms',
};

function noPude(motivo: string): never {
  console.error(`⚠️  check-redirecciones: NO PUDE MEDIR · ${motivo}`);
  process.exit(2);
}
if (!existsSync(join(DIST, 'index.html'))) noPude(`no existe ${DIST}/index.html (correr el armado antes)`);
if (!existsSync(join(DIST, '_redirects'))) noPude(`no existe ${DIST}/_redirects`);

const reglas = readFileSync(join(DIST, '_redirects'), 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split(/\s+/));
const alcanza = (regla: string, camino: string) =>
  regla.endsWith('*') ? camino.startsWith(regla.slice(0, -1)) : regla === camino;
const pagina = (camino: string): string | undefined => {
  const archivo = join(DIST, camino, 'index.html');
  return existsSync(archivo) ? readFileSync(archivo, 'utf8') : undefined;
};
const saltoDe = (html: string) =>
  html.match(/<meta http-equiv="refresh" content="0;url=(?:https:\/\/zymplo\.com)?([^"]*)"/i)?.[1];

const problemas: string[] = [];
for (const [origen, destino] of Object.entries(ESPERADAS)) {
  for (const camino of [origen.slice(0, -1), origen]) {
    const regla = reglas.find(([desde]) => alcanza(desde, camino));
    if (!regla) problemas.push(`_redirects: falta «${camino} ${destino} 301»`);
    else if (regla[1] !== destino || regla[2] !== '301')
      problemas.push(`_redirects: «${camino}» va a «${regla[1]} ${regla[2] ?? ''}», esperaba «${destino} 301»`);
  }
  const llegada = pagina(destino);
  if (llegada === undefined) problemas.push(`${origen}: el destino ${destino} no existe`);
  else if (saltoDe(llegada) !== undefined) problemas.push(`${origen}: el destino ${destino} vuelve a redirigir`);
  const intermedia = pagina(origen);
  if (intermedia === undefined) problemas.push(`${origen}: falta la página intermedia`);
  else if (saltoDe(intermedia) !== destino) problemas.push(`${origen}: la página intermedia no lleva a ${destino}`);
}

// `en/` es la sección en inglés del dominio principal, no un país.
const enDist = readdirSync(DIST).filter((n) => /^[a-z]{2}$/.test(n) && n !== 'en');
for (const n of enDist)
  if (!PAISES.includes(n)) problemas.push(`/${n}/: carpeta de país que no está en la lista de este control`);
for (const pais of PAISES) {
  for (const [alias, doc] of Object.entries(POR_PAIS)) {
    const origen = `/${pais}/${alias}/`;
    const destino = `/${pais}/legal/${doc}/`;
    const intermedia = pagina(origen);
    if (intermedia === undefined) problemas.push(`${origen}: falta la página intermedia`);
    else if (saltoDe(intermedia) !== destino) problemas.push(`${origen}: la página intermedia no lleva a ${destino}`);
    const llegada = pagina(destino);
    if (llegada === undefined) problemas.push(`${origen}: el destino ${destino} no existe`);
    else if (saltoDe(llegada) !== undefined) problemas.push(`${origen}: el destino ${destino} vuelve a redirigir`);
  }
}

const total = Object.keys(ESPERADAS).length;
const porPais = PAISES.length * Object.keys(POR_PAIS).length;
if (problemas.length) {
  console.error(`❌ check-redirecciones: ${problemas.length} problema(s)`);
  for (const p of problemas.slice(0, 20)) console.error(`   ${p}`);
  process.exit(1);
}
console.log(`✅ check-redirecciones: ${total} de ${total} direcciones con 301, destino existente y página intermedia; ${porPais} de ${porPais} páginas intermedias por país`);
