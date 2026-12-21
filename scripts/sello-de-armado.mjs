// Sello de armado · comprobación del camino de publicación (21-dic-2026).
//
// Corre al final de `npm run build`, después de `astro build` y del chequeo SEO, y deja en `dist/` dos archivos
// de texto que nadie enlaza. Sirven para medir desde afuera dos cosas que no se ven en el repositorio:
//   1. que el armado que publica corre `npm run build` entero (y no sólo `astro build`);
//   2. que la copia al dominio principal lleva carpetas nuevas de la raíz y de una carpeta de país.
// No toca ninguna página. Se quita en el mismo cambio que publique la web nueva.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIST = new URL('../dist/', import.meta.url).pathname
const cuando = new Date().toISOString()
const commit = process.env.CF_PAGES_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || 'sin-dato'
const donde = process.env.CF_PAGES ? 'pages' : process.env.VERCEL ? 'vercel' : 'otro'

for (const carpeta of ['zy-canario-2112', join('py', 'zy-canario-2112')]) {
  const destino = join(DIST, carpeta)
  mkdirSync(destino, { recursive: true })
  writeFileSync(join(destino, 'armado.txt'), `canario de publicacion 2112 · paso de armado · ${donde} · ${commit} · ${cuando}\n`)
}
console.log('sello-de-armado: 2 archivos escritos')
