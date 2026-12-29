/**
 * Candado de los diccionarios. Corre dentro de `npm run build`.
 *
 * Todo diccionario de `src/i18n/` tiene todas las claves de la unión de todos, y ningún valor vacío.
 * Las listas cuentan por posición (`hero.rotate.3`): una lista más corta que la de otro diccionario es una clave que falta.
 * Uso: tsx scripts/check-i18n.ts [carpeta]   (por defecto, src/i18n)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const CARPETA = resolve(process.argv[2] ?? 'src/i18n');
// Uno por país. Si se leen menos, el control estaría mirando de menos.
const MINIMO = 14;

const hojas = (valor: unknown, ruta = '', salida = new Map<string, unknown>()) => {
  if (valor !== null && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) hojas(v, ruta ? `${ruta}.${k}` : k, salida);
  } else salida.set(ruta, valor);
  return salida;
};

const diccionarios = readdirSync(CARPETA)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => [f, hojas(JSON.parse(readFileSync(join(CARPETA, f), 'utf8')))] as const);
const union = new Set(diccionarios.flatMap(([, claves]) => [...claves.keys()]));

const faltan: string[] = [];
const vacios: string[] = [];
for (const [archivo, claves] of diccionarios) {
  for (const clave of union) if (!claves.has(clave)) faltan.push(`${archivo}: falta ${clave}`);
  for (const [clave, valor] of claves) {
    if (valor === null || (typeof valor === 'string' && !valor.trim())) vacios.push(`${archivo}: ${clave} está vacía`);
  }
}

if (diccionarios.length < MINIMO || faltan.length || vacios.length) {
  console.error(`\n🔴 check-i18n: ${diccionarios.length} diccionarios (mínimo ${MINIMO}) · ${union.size} claves en la unión · ${faltan.length} faltantes · ${vacios.length} vacías\n`);
  for (const lista of [faltan, vacios]) for (const e of lista.slice(0, 15)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-i18n: ${diccionarios.length} diccionarios · ${union.size} claves cada uno · 0 faltantes · 0 vacías`);
