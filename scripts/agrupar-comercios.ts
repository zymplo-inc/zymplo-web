/**
 * Pasa los rubros de `src/data/rubrosDeComercio.ts` al grupo de comercio, en el directorio de cada portada publicada.
 *
 * El directorio lo dibuja el navegador con la lista `familias` de la carga de React, que viaja escapada dentro del HTML y sin
 * escapar en los `.txt` de la página. La fuente de la web nueva no está en este repo (`reexportar-web-nueva.sh`), así que se
 * cambia lo armado en `dist/`: se saca cada rubro de su grupo y se agrega al final del de comercio. No cambia ningún texto.
 *
 * Corre después de `check-web-nueva.ts`, que compara lo superpuesto con la exportación tal cual, y antes de `check-rubros.ts`,
 * que exige los comercios en su grupo. Termina con error si un archivo con directorio no trae lo que espera.
 */
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { GRUPO_DE_COMERCIO, RUBROS_DE_COMERCIO } from '../src/data/rubrosDeComercio';

const DIST = join(process.cwd(), 'dist');

function fallar(mensaje: string): never {
  console.error(`❌ agrupar-comercios: ${mensaje}`);
  process.exit(1);
}

/** El texto con los rubros ya agrupados. `q` es la comilla como está escrita en ese archivo (`"` o `\"`). */
function agrupar(texto: string, q: string, de: string): string {
  const c = q.replace(/\\/g, '\\\\');
  const cadena = `${c}(?:(?!${c}).)*${c}`;
  const comienzoDelGrupo = `{${q}id${q}:${q}${GRUPO_DE_COMERCIO}${q},`;
  for (const id of RUBROS_DE_COMERCIO) {
    const rubro = new RegExp(`\\{${c}id${c}:${c}${id}${c},${c}n${c}:${cadena},${c}caso${c}:${cadena},${c}b${c}:${cadena}(?:,${c}[a-z]+${c}:(?:true|false))*\\}`, 'g');
    const hallados = [...texto.matchAll(rubro)];
    if (hallados.length !== 1) fallar(`${de}: «${id}» está ${hallados.length} veces (se espera 1)`);
    const [objeto] = hallados[0];
    const i = hallados[0].index!;
    const fin = i + objeto.length;
    // Sale con su coma: la de después, o la de antes si es el último de su grupo.
    if (texto[fin] === ',') texto = texto.slice(0, i) + texto.slice(fin + 1);
    else if (texto[i - 1] === ',') texto = texto.slice(0, i - 1) + texto.slice(fin);
    else fallar(`${de}: «${id}» es el único de su grupo`);
    const grupo = texto.indexOf(comienzoDelGrupo);
    if (grupo < 0 || texto.indexOf(comienzoDelGrupo, grupo + 1) >= 0) fallar(`${de}: el grupo «${GRUPO_DE_COMERCIO}» no está una sola vez`);
    const cierre = texto.indexOf('}]}', grupo);
    if (cierre < 0) fallar(`${de}: el grupo «${GRUPO_DE_COMERCIO}» no cierra`);
    texto = `${texto.slice(0, cierre + 1)},${objeto}${texto.slice(cierre + 1)}`;
  }
  return texto;
}

const recorrer = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_next' ? [] : recorrer(join(dir, e.name))) : [join(dir, e.name)]));

let cambiados = 0;
for (const ruta of recorrer(DIST).filter((r) => /\.(html|txt)$/.test(r))) {
  const texto = readFileSync(ruta, 'utf8');
  const q = ['\\"', '"'].find((x) => texto.includes(`${x}familias${x}:[{`));
  if (!q) continue;
  const nuevo = agrupar(texto, q, relative(DIST, ruta));
  // Puede ser un enlace duro compartido con otra portada: se escribe un archivo propio, que no arrastre a los demás.
  unlinkSync(ruta);
  writeFileSync(ruta, nuevo);
  cambiados++;
}
if (!cambiados) fallar('ningún archivo de dist/ trae el directorio de rubros');
console.log(`agrupar-comercios: ${RUBROS_DE_COMERCIO.length} rubros pasados a «${GRUPO_DE_COMERCIO}» en ${cambiados} archivos`);
