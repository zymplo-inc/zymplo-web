/**
 * Candado de las cifras de países y de herramientas. Corre en `npm run build`, sobre `dist/`.
 *
 * Nadie mide hoy en cuántos países se puede usar Zymplo ni cuántas herramientas funcionan: lo publicado no dice ninguna de las dos.
 * Las excepciones van en `excepciones-de-cifras.txt`; acá se comprueba que ninguna haya quedado vieja.
 * El día que haya una medición, se compara con ella como hace `check-numero-de-rubros.ts`.
 * Prueba de rotura: `scripts/romper-check-paises-y-herramientas.sh`.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { apareceEn, cifrasEn } from './cifras-escritas';
import { EXCEPCIONES, exentasDe } from './excepciones';

const DIST = join(process.cwd(), 'dist');
const recorrer = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(join(dir, e.name)) : [join(dir, e.name)]));

const problemas: string[] = [];
let archivos = 0;
for (const ruta of recorrer(DIST).filter((r) => /\.(html|txt|js|json|md|xml|webmanifest)$/.test(r))) {
  const de = relative(DIST, ruta).split(sep).join('/');
  const texto = readFileSync(ruta, 'utf8');
  archivos++;
  for (const clase of ['paises', 'herramientas'] as const)
    for (const c of cifrasEn(texto, clase, exentasDe(de))) problemas.push(`${de}: dice «${c.hallado}» y no hay un número medido`);
}
if (!archivos) problemas.push('dist/ no tiene archivos (no se pudo medir)');
for (const { frase, archivo } of EXCEPCIONES) {
  const ruta = join(DIST, archivo);
  if (!existsSync(ruta) || !apareceEn(readFileSync(ruta, 'utf8'), frase)) problemas.push(`excepción vieja: «${frase}» ya no está en ${archivo}`);
}

if (problemas.length) {
  console.error(`❌ check-paises-y-herramientas: ${problemas.length} problemas`);
  for (const p of problemas.slice(0, 30)) console.error(`   - ${p}`);
  process.exit(1);
}
console.log(`✅ check-paises-y-herramientas: ${archivos} archivos sin cifra de países ni de herramientas`);
