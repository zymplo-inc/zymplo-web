/**
 * Candado de los diccionarios. Corre dentro de `npm run build`.
 *
 * Todo diccionario de `src/i18n/` tiene todas las claves de la unión de todos, y ningún valor vacío.
 * Las listas cuentan por posición (`hero.rotate.3`): una lista más corta que la de otro diccionario es una clave que falta.
 * Además: ningún valor dice «demo», «ejemplo», «exemplo» ni «example», y donde no hay ruta de emisión
 * (es-ar, en-us, pt-pt · `PAISES_SIN_RUTA_DE_NOTA`) ningún valor nombra factura ni nota fiscal.
 * Un país con el contenido de otro: dos diccionarios no pueden tener exactamente los mismos valores, y
 * `footer.made_in` termina con el país del nombre del archivo.
 * Uso: tsx scripts/check-i18n.ts [carpeta]   (por defecto, src/i18n)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const CARPETA = resolve(process.argv[2] ?? 'src/i18n');
// Espacios, ignorables de Unicode (ancho cero, guion opcional, marcas de dirección) y el braille en blanco U+2800:
// un valor hecho sólo de esto está vacío. Con texto real al lado, sigue siendo válido.
const INVISIBLES = /[\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]/gu;
// Lista exacta, uno por país: ni uno de menos ni uno de más.
const ESPERADOS = [
  'en-us', 'es-ar', 'es-bo', 'es-cl', 'es-co', 'es-cr', 'es-ec',
  'es-es', 'es-mx', 'es-pe', 'es-py', 'es-uy', 'pt-br', 'pt-pt',
].map((n) => `${n}.json`);

// Palabra entera, sin distinguir mayúsculas: la web no lleva esos rótulos (D-WEB-DEMO-1).
const ROTULO = /(?<![\p{L}\p{N}_])(demo|ejemplo|exemplo|example)(?![\p{L}\p{N}_])/iu;

// Argentina, Estados Unidos y Portugal no tienen ruta de emisión (`src/data/alcanceHoy.ts`, D-C1751).
const SIN_NOTA = ['es-ar.json', 'en-us.json', 'pt-pt.json'];
// Raíces, para que entren también «faturei», «faturar» o «faturação».
const FACTURA = /factur|fatur|invoic|nota fiscal/i;
// Lista cerrada: textos que ya estaban en la base y que no prometen emitir. Va el valor exacto, así
// que cambiar el texto también pone rojo. Para agregar una hay que subir a la vista el tope de abajo.
const YA_ESTABAN: Record<string, string> = {
  // Pregunta del usuario sobre cuánto vendió (en la base, una posición antes en la lista).
  'es-ar.json:hero.demo_lines.17.text': '¿Cuánto facturé hoy?',
  // Preguntas del formulario sobre el negocio del visitante; Zymplo no ofrece nada ahí.
  'es-ar.json:microbiz_score.label_billing': '¿Cuánto facturas al mes?',
  'es-ar.json:microbiz_score.label_hours': 'Horas/semana cobrando o facturando?',
  'en-us.json:microbiz_score.label_hours': 'Hours/week chasing or invoicing?',
  'pt-pt.json:microbiz_score.label_billing': 'Quanto fatura por mês?',
  'pt-pt.json:microbiz_score.label_hours': 'Horas/semana cobrando ou faturando?',
};
const TOPE_YA_ESTABAN = 6;

// Pares de países que pueden tener exactamente los mismos valores. Lista cerrada, hoy vacía: ninguno de
// los 91 pares de los 14 diccionarios es idéntico. Para agregar uno se escribe por qué, como
// ['es-aa.json', 'es-bb.json'], y hay que subir a la vista el tope de abajo.
const PARES_IGUALES: ReadonlyArray<readonly [string, string]> = [];
const TOPE_PARES_IGUALES = 0;

// `footer.made_in` firma cada diccionario con su país («… · Bolivia»).
const CLAVE_PAIS = 'footer.made_in';
const PAIS: Record<string, string> = {
  'en-us.json': 'USA', 'es-ar.json': 'Argentina', 'es-bo.json': 'Bolivia', 'es-cl.json': 'Chile',
  'es-co.json': 'Colombia', 'es-cr.json': 'Costa Rica', 'es-ec.json': 'Ecuador', 'es-es.json': 'España',
  'es-mx.json': 'México', 'es-pe.json': 'Perú', 'es-py.json': 'Paraguay', 'es-uy.json': 'Uruguay',
  'pt-br.json': 'Brasil', 'pt-pt.json': 'Portugal',
};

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

const leidos = diccionarios.map(([archivo]) => archivo);
const archivos = [
  ...ESPERADOS.filter((f) => !leidos.includes(f)).map((f) => `falta el diccionario ${f}`),
  ...leidos.filter((f) => !ESPERADOS.includes(f)).map((f) => `sobra el diccionario ${f}`),
];
const faltan: string[] = [];
const vacios: string[] = [];
const rotulos: string[] = [];
const promesas: string[] = [];
for (const [archivo, claves] of diccionarios) {
  for (const clave of union) if (!claves.has(clave)) faltan.push(`${archivo}: falta ${clave}`);
  for (const [clave, valor] of claves) {
    if (valor === null || (typeof valor === 'string' && !valor.replace(INVISIBLES, ''))) vacios.push(`${archivo}: ${clave} está vacía`);
    if (typeof valor !== 'string') continue;
    if (ROTULO.test(valor)) rotulos.push(`${archivo}: ${clave} dice «${valor}»`);
    if (SIN_NOTA.includes(archivo) && FACTURA.test(valor) && YA_ESTABAN[`${archivo}:${clave}`] !== valor) {
      promesas.push(`${archivo}: ${clave} nombra factura donde no se emite: «${valor}»`);
    }
  }
}

// Una excepción cuya clave ya no existe es una entrada muerta: se saca de la lista.
for (const entrada of Object.keys(YA_ESTABAN)) {
  const [archivo, clave] = entrada.split(':');
  if (!diccionarios.find(([f]) => f === archivo)?.[1].has(clave)) {
    promesas.push(`YA_ESTABAN nombra una clave que no existe: ${entrada}`);
  }
}

if (Object.keys(YA_ESTABAN).length > TOPE_YA_ESTABAN) {
  promesas.push(`la lista YA_ESTABAN creció: ${Object.keys(YA_ESTABAN).length} (tope ${TOPE_YA_ESTABAN})`);
}

// Mismos valores en las mismas claves, sin importar el orden en que estén escritas.
const iguales: string[] = [];
const huella = (claves: Map<string, unknown>) => JSON.stringify([...claves].sort(([a], [b]) => (a < b ? -1 : 1)));
const huellas = diccionarios.map(([archivo, claves]) => [archivo, huella(claves)] as const);
const admitidos = new Set(PARES_IGUALES.map((par) => [...par].sort().join(' y ')));
const hallados = new Set<string>();
for (const [i, [a, ha]] of huellas.entries()) {
  for (const [b, hb] of huellas.slice(i + 1)) {
    if (ha !== hb) continue;
    hallados.add(`${a} y ${b}`);
    if (!admitidos.has(`${a} y ${b}`)) iguales.push(`${a} y ${b} tienen exactamente los mismos valores`);
  }
}
for (const par of admitidos) {
  if (!hallados.has(par)) iguales.push(`PARES_IGUALES nombra un par que no es idéntico: ${par}`);
}
if (PARES_IGUALES.length > TOPE_PARES_IGUALES) {
  iguales.push(`la lista PARES_IGUALES creció: ${PARES_IGUALES.length} (tope ${TOPE_PARES_IGUALES})`);
}

const ajenos: string[] = [];
for (const [archivo, claves] of diccionarios) {
  if (PAIS[archivo] && !String(claves.get(CLAVE_PAIS)).endsWith(`· ${PAIS[archivo]}`)) {
    ajenos.push(`${archivo}: ${CLAVE_PAIS} no termina con el país del archivo`);
  }
}

if (archivos.length || faltan.length || vacios.length || rotulos.length || promesas.length || iguales.length || ajenos.length) {
  console.error(`\n🔴 check-i18n: ${diccionarios.length} diccionarios (esperados ${ESPERADOS.length}) · ${archivos.length} de más o de menos · ${union.size} claves en la unión · ${faltan.length} faltantes · ${vacios.length} vacías · ${rotulos.length} con rótulo · ${promesas.length} promesas de factura · ${iguales.length} de pares iguales · ${ajenos.length} con otro país\n`);
  for (const lista of [archivos, faltan, vacios, rotulos, promesas, iguales, ajenos]) for (const e of lista.slice(0, 15)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-i18n: ${diccionarios.length} diccionarios · ${union.size} claves cada uno · 0 faltantes · 0 vacías · 0 con rótulo · 0 promesas de factura · 0 pares iguales fuera de la lista · 0 con otro país`);
