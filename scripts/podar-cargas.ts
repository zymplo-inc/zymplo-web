/**
 * Último paso de `npm run build`: saca de `dist/` las cargas de Next que nadie pide y frena si el sitio se acerca al tope del hosting.
 *
 * `__next._tree.txt` y `__next.$d$lang.txt` son los trozos que el enrutador de Next pide por adelantado para sus `<Link>`. La web nueva
 * no usa ninguno (sus enlaces son `<a>`), así que se publican sin que nadie los lea. Las otras cargas (`index.txt`, `__next._full.txt`
 * y la de la página) se quedan: llevan la dirección de cada página y las miran los candados, que ya corrieron.
 */
import { readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');
/** Cloudflare Pages admite 20.000; el margen es para lo que sumen otras ramas. */
const TOPE = 18_500;
const SOBRAN = new Set(['__next._tree.txt', '__next.$d$lang.txt']);

let quitados = 0;
let quedan = 0;
const recorrer = (dir: string) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) recorrer(ruta);
    else if (SOBRAN.has(e.name)) {
      unlinkSync(ruta);
      quitados++;
    } else quedan++;
  }
};
recorrer(DIST);
if (!quitados) {
  console.error('❌ podar-cargas: no encontré ninguna carga para sacar (¿cambió lo que exporta Next?)');
  process.exit(1);
}
if (quedan > TOPE) {
  console.error(`❌ podar-cargas: dist/ queda con ${quedan} archivos y el tope es ${TOPE}`);
  process.exit(1);
}
console.log(`podar-cargas: ${quitados} cargas sin uso fuera · dist/ con ${quedan} archivos (tope ${TOPE})`);
