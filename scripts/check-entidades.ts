/**
 * Candado de las entidades legales en los diccionarios. Corre dentro de `npm run build`.
 *
 * 1. Ningún valor de `src/i18n/` lleva un número con forma de número fiscal: el repo es público.
 * 2. `footer.legal_name_full` nombra a las tres entidades en todos los diccionarios.
 *
 * El error dice archivo y clave, nunca el valor.
 * Uso: tsx scripts/check-entidades.ts [carpeta]   (por defecto, src/i18n)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const CARPETA = resolve(process.argv[2] ?? 'src/i18n');
// Uno por país. Si se leen menos, el control estaría mirando de menos.
const MINIMO = 14;
const NOMBRE_LEGAL = 'footer.legal_name_full';
const ENTIDADES = ['Zymplo Inc.', 'Zymplo Brasil LTDA', 'Zymplo S.A.'];

// Los importes de la portada usan punto de miles y llegan a 8 dígitos: no entran en ninguna forma.
const NUMERO_FISCAL: [string, RegExp][] = [
  ['9 o más dígitos seguidos', /\d{9,}/],
  ['NIF', /(?<!\d)\d{3} \d{3} \d{3}(?!\d)/],
  ['CNPJ', /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/],
  ['CUIT', /(?<!\d)\d{2}-\d{8}-\d(?!\d)/],
  ['EIN', /(?<!\d)\d{2}-\d{7}(?!\d)/],
  ['RUC', /(?<!\d)\d{5,8}-\d(?!\d)/],
  ['RUT', /(?<!\d)\d{1,2}\.\d{3}\.\d{3}-[\dkK](?![\p{L}\d])/u],
  // Con el nombre del documento delante alcanzan menos dígitos y cualquier separador.
  ['número con rótulo fiscal', /\b(NIF|NIPC|CNPJ|RUC|EIN|CUIT|RUT|NIT|RFC)\b[\s:.#nº°]*\d(?:[ .\/-]?\d){4,}/i],
];

const hojas = (valor: unknown, ruta = '', salida = new Map<string, unknown>()) => {
  if (valor !== null && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) hojas(v, ruta ? `${ruta}.${k}` : k, salida);
  } else salida.set(ruta, valor);
  return salida;
};

const archivos = readdirSync(CARPETA).filter((f) => f.endsWith('.json')).sort();
const errores: string[] = [];
for (const archivo of archivos) {
  const claves = hojas(JSON.parse(readFileSync(join(CARPETA, archivo), 'utf8')));
  for (const [clave, valor] of claves) {
    const forma = NUMERO_FISCAL.find(([, patron]) => patron.test(String(valor)));
    if (forma) errores.push(`${archivo}: ${clave} lleva ${forma[0]}`);
  }
  const nombre = String(claves.get(NOMBRE_LEGAL) ?? '');
  for (const entidad of ENTIDADES) {
    if (!nombre.includes(entidad)) errores.push(`${archivo}: ${NOMBRE_LEGAL} no nombra a ${entidad}`);
  }
}

if (archivos.length < MINIMO || errores.length) {
  console.error(`\n🔴 check-entidades: ${archivos.length} diccionarios (mínimo ${MINIMO}) · ${errores.length} errores\n`);
  for (const e of errores.slice(0, 30)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-entidades: ${archivos.length} diccionarios · 0 números fiscales · las ${ENTIDADES.length} entidades en cada nombre legal`);
