/**
 * Las imágenes para compartir llevan el eslogan dibujado y una prueba no puede leerlo. Quien las genera las sella acá
 * (huella del eslogan usado y de cada PNG) y scripts/el-eslogan-es-el-oficial.test.mjs compara.
 * Uso, sólo justo después de generarlas: node scripts/sellar-imagenes.mjs <web|global>
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(import.meta.dirname, '..');
export const GRUPOS = {
  web: ['es', 'pt', 'en', 'voseo/es'].flatMap((i) => [`web-nueva/${i}/opengraph-image`, `web-nueva/${i}/twitter-image`]),
  global: ['public/brand/og/zymplo.png'],
};
export const huella = (ruta) => createHash('sha256').update(readFileSync(ruta)).digest('hex');
export const huellaDelEslogan = (e) => createHash('sha256').update(JSON.stringify([e.es, e.pt, e.en])).digest('hex');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const grupo = process.argv[2];
  if (!GRUPOS[grupo]) throw new Error('Uso: node scripts/sellar-imagenes.mjs <web|global>');
  const archivo = join(raiz, 'scripts/eslogan-imagenes.json');
  const sellos = existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : {};
  sellos[grupo] = {
    eslogan: huellaDelEslogan(JSON.parse(readFileSync(join(raiz, 'src/data/eslogan.json'), 'utf8'))),
    imagenes: Object.fromEntries(GRUPOS[grupo].map((r) => [r, huella(join(raiz, r))])),
  };
  writeFileSync(archivo, JSON.stringify(sellos, null, 2) + '\n');
}
