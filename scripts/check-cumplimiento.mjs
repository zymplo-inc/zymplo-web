/**
 * Organismos y leyes equivocados que ya se sacaron de la web: que no vuelvan, ni a la fuente de las páginas ni a dist/.
 *
 *   node scripts/check-cumplimiento.mjs            (después de «astro build»; corre al final de «npm run build»)
 *
 * web-nueva/ sólo se lee: si falla ahí, se corrige en su fuente y se exporta de nuevo.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Distinguen mayúsculas: «set» y «Set» son código y palabras en inglés. */
export const RETIRADOS = [
  ['RIRE', /\bRIRE\b/],
  ['SET como oficina de impuestos de Paraguay (hoy es DNIT)', /\bSET\b|Subsecretar[ií]a de Estado de Tributaci[oó]n/],
  ['INAI', /\bINAI\b/],
  ['Ley 1928', /\b(?:Ley|LEY|Lei|LEI|Law|LAW)\s+(?:(?:N[°ºo]|n[°ºo]|No)\.?\s*)?1\.?928\b/],
];
export const CARPETAS = ['dist', 'src', 'public', 'web-nueva'];

export function retiradosEn(texto) {
  const limpio = texto.replace(/&nbsp;|&#160;|\u00a0/g, ' ');
  return RETIRADOS.filter(([, patron]) => patron.test(limpio)).map(([nombre]) => nombre);
}

/** Recorre las carpetas y devuelve los hallazgos. Una carpeta que falta es un error: no se midió. */
export function revisar(raiz, carpetas = CARPETAS) {
  const hallazgos = [];
  let archivos = 0;
  for (const carpeta of carpetas) {
    const base = join(raiz, carpeta);
    if (!existsSync(base)) throw new Error(`falta ${carpeta}/: no se midió (dist/ sale de «npm run build»)`);
    for (const e of readdirSync(base, { recursive: true, withFileTypes: true })) {
      if (!e.isFile()) continue;
      const ruta = join(e.parentPath, e.name);
      const bytes = readFileSync(ruta);
      if (bytes.includes(0)) continue; // imagen, video o letra
      archivos++;
      for (const nombre of retiradosEn(bytes.toString('utf8'))) hallazgos.push(`${relative(raiz, ruta)}: ${nombre}`);
    }
  }
  return { archivos, hallazgos };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { archivos, hallazgos } = revisar(process.cwd());
  if (hallazgos.length) {
    console.error(`check-cumplimiento: volvió algo que ya se había sacado\n  ${hallazgos.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`check-cumplimiento: ${archivos} archivos de texto, sin organismos ni leyes retirados`);
}
