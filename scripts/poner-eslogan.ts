/**
 * Después de `astro build`: reemplaza `{{eslogan:es|pt|en}}` en los archivos estáticos de `public/` ya copiados a `dist/`.
 * El texto sale de src/data/eslogan.json, que es el único lugar donde se escribe.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ESLOGAN from '../src/data/eslogan.json';

for (const archivo of ['llms.txt', 'manifest.webmanifest']) {
  const ruta = join(process.cwd(), 'dist', archivo);
  const antes = readFileSync(ruta, 'utf8');
  const despues = antes.replace(/\{\{eslogan:(es|pt|en)\}\}/g, (_, idioma: keyof typeof ESLOGAN) => ESLOGAN[idioma]);
  if (despues === antes || despues.includes('{{eslogan')) {
    console.error(`❌ poner-eslogan: ${archivo} no trae la marca del eslogan o quedó una sin reemplazar`);
    process.exit(1);
  }
  writeFileSync(ruta, despues);
}
console.log('✅ poner-eslogan: llms.txt y manifest.webmanifest');
