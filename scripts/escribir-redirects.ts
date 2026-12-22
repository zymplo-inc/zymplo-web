/**
 * Escribe `public/_redirects` (Cloudflare Pages) con un 301 por cada página vieja de `src/data/paginas-viejas.ts`.
 * El destino va ABSOLUTO (`https://py.zymplo.com/`): el proxy de los subdominios de país antepone la carpeta del país a lo que
 * se pide (`py.zymplo.com/precios/` → `/py/precios/`), así que un destino relativo caería en `/py/py/`.
 * Corre al principio de `npm run build`; el archivo queda versionado para poder leerlo en la PR.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAGINAS_VIEJAS } from '../src/data/paginas-viejas';

const lineas = Object.entries(PAGINAS_VIEJAS).map(([origen, destino]) => `${origen} ${destino} 301`);
const cabecera = [
  '# Generado por scripts/escribir-redirects.ts desde src/data/paginas-viejas.ts. No se edita a mano.',
  '# Páginas de la web vieja (precios, arranque y 28 oficios por país) → portada del país, 301.',
];
writeFileSync(join(process.cwd(), 'public', '_redirects'), `${[...cabecera, ...lineas].join('\n')}\n`);
console.log(`escribir-redirects: ${lineas.length} redirecciones 301 en public/_redirects`);
