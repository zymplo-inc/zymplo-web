/**
 * Candado de las entidades legales en los diccionarios. Corre dentro de `npm run build`.
 *
 * 1. Ningún valor de `src/i18n/` lleva un número con forma de número fiscal: el repo es público.
 * 2. `footer.legal_name_full` nombra a las tres entidades en todos los diccionarios.
 * 3. No hay una cuarta: en los nombres legales, todo sufijo societario es de una de las tres; en el
 *    resto de los valores, lo mismo cuando el sufijo va pegado a un nombre propio.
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

const CLAVES_LEGALES = [NOMBRE_LEGAL, 'footer.legal_name_br', 'footer.brand_legal'];
// Lista cerrada, con o sin puntos. Las largas van antes que las que son su comienzo.
const SUFIJOS = [
  String.raw`S\.?\s?A\.?\s+de\s+C\.?\s?V`,
  String.raw`E\.?\s?I\.?\s?R\.?\s?E\.?\s?L\.?\s?I`,
  String.raw`E\.?\s?I\.?\s?R\.?\s?L`,
  String.raw`S\.?\s?A\.?\s?S`,
  String.raw`S\.?\s?R\.?\s?L`,
  String.raw`S\.?\s?A`,
  String.raw`S\/A`,
  String.raw`S\.?\s?L`,
  'Unipessoal', 'Inc', 'LLC', 'Corp', 'Ltda', 'Ltd', 'Lda', 'SpA', 'GmbH', 'MEI', 'ME',
];
const SUFIJO = new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:${SUFIJOS.join('|')})(?![\p{L}\p{N}_])`, 'giu');
const DE_LAS_TRES = /(?<![\p{L}\p{N}_])Zymplo\s+(?:Inc|Brasil\s+LTDA|S\.?A)$/iu;
// Palabra con alguna mayúscula pegada a lo que sigue (entre medio, sólo espacios, coma, comillas o paréntesis).
const NOMBRE_PROPIO = /(?<![\p{L}\p{N}_])[\p{L}\p{N}'’&.-]*\p{Lu}[\p{L}\p{N}'’&-]*\.?(?=[\s,"”»')]*$)/u;

const sociedadAjena = (valor: string, esLegal: boolean) =>
  [...valor.matchAll(SUFIJO)].some((m) => {
    const hasta = valor.slice(0, m.index + m[0].length);
    const propia = DE_LAS_TRES.exec(hasta);
    // «Grupo Zymplo S.A.» es otra sociedad.
    if (propia) return /\p{Lu}[\p{L}\p{N}'’&-]*[ \t\u00a0]+$/u.test(hasta.slice(0, propia.index));
    if (esLegal) return true;
    const antes = valor.slice(0, m.index);
    const nombre = NOMBRE_PROPIO.exec(antes);
    // Un punto entre la palabra y el sufijo corta la frase: no van pegados.
    if (!nombre || nombre[0].endsWith('.')) return false;
    // «spa» es el salón; la sociedad chilena se escribe «SpA».
    if (m[0] === 'spa' || m[0] === 'Spa') return false;
    if (!/^mei?$/i.test(m[0]) && m[0] !== 'SPA') return true;
    // «me», «MEI» y «SPA» también son palabras comunes: sólo en mayúsculas, y la palabra que abre la frase
    // («Sou MEI», «Para MEI») no cuenta como nombre si va sola.
    if (m[0] !== m[0].toUpperCase()) return false;
    const previo = antes.slice(0, nombre.index).trimEnd();
    return previo !== '' && !/[.!?·:¿¡]$/u.test(previo);
  });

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
    if (typeof valor === 'string' && sociedadAjena(valor, CLAVES_LEGALES.includes(clave))) {
      errores.push(`${archivo}: ${clave} nombra una sociedad que no es una de las ${ENTIDADES.length}`);
    }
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
console.log(`✅ check-entidades: ${archivos.length} diccionarios · 0 números fiscales · las ${ENTIDADES.length} entidades en cada nombre legal y ninguna otra sociedad`);
