/**
 * Candado de las promesas de producto. Corre al final de `npm run build`, sobre `dist/`.
 *
 *  1. Ningún archivo publicado dice que vender actualiza o descuenta el stock solo: en ningún país, idioma ni voz.
 *  2. La página de ZyBiz y sus demostraciones no nombran facturas a quien está en un país sin ruta de emisión
 *     (`PAISES_SIN_RUTA_DE_NOTA`) ni a quien eligió «otro país». `check-rubros.ts` mira lo mismo en las páginas de rubro.
 *
 * Si no encuentra lo que tiene que medir, termina con error: un 0 sin leer nada no es un 0.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PAISES_SIN_RUTA_DE_NOTA } from '../src/data/alcanceHoy';

const DIST = join(process.cwd(), 'dist');
const STOCK_SOLO =
  /(stock|inventario|existencias) se (actualizan?|descuentan?)|descuentan?( el| del)? (stock|inventario)|(estoque|inventário) se atualiza|baixa( o| do| no)? estoque|(stock|inventory) (updates|is updated)|updates? (the )?(stock|inventory)/i;
const FACTURAR = /factur|fatur|invoic|nota fiscal/i;
/** Países que la web trata sin emisión. Portugal lee como `otro`. */
const SIN_EMISION = [...PAISES_SIN_RUTA_DE_NOTA.filter((p) => p !== 'pt'), 'otro'];
/** Donde la palabra de factura de un país es «factura» (`{{comprobante}}` y `{{factura}}` la escriben sin nombrarla). */
const DICEN_FACTURA: Record<string, RegExp> = { us: /\{\{(comprobante|factura)\b/, ar: /\{\{factura\b/, otro: /\{\{factura\b/ };
/** Rótulos que no hablan de emitir: la clave interna de la escena y las cuentas de tarjeta por pagar. */
const NO_ES_EMITIR = new Set(['factura', 'fatura', 'invoice', 'Tarjetas y facturas', 'Cartões e faturas', 'Cards and bills']);

const todos = (dir: string): string[] =>
  readdirSync(join(DIST, dir), { withFileTypes: true }).flatMap((e) => {
    const ruta = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return todos(ruta);
    return /\.(html|txt|js|json)$/.test(e.name) ? [ruta] : [];
  });

/** Lo que `{{segun:py,br=…|*=…}}` le muestra a `pais`; cualquier otra cadena se lee tal cual. */
function loQueLee(cadena: string, pais: string): string {
  if (!cadena.startsWith('{{segun:') || !cadena.endsWith('}}')) return cadena;
  let resto = '';
  for (const parte of cadena.slice('{{segun:'.length, -2).split('|')) {
    const igual = parte.indexOf('=');
    const claves = parte.slice(0, igual).split(',').map((c) => c.trim());
    if (claves.includes(pais)) return parte.slice(igual + 1);
    if (claves.includes('*')) resto = parte.slice(igual + 1);
  }
  return resto;
}

const fallas = new Map<string, string[]>();
const anotar = (que: string, donde: string) => fallas.set(que, [...(fallas.get(que) ?? []), donde]);
let archivos = 0;
let diccionarios = 0;
let paginas = 0;
for (const ruta of todos('')) {
  const texto = readFileSync(join(DIST, ruta), 'utf8');
  archivos++;
  const stock = texto.match(STOCK_SOLO);
  if (stock) anotar(`dice que vender cambia el stock solo («${stock[0]}»)`, ruta);
  // Los guiones con las demostraciones de ZyBiz y los textos de su página.
  if (ruta.endsWith('.js') && (texto.includes('movie:{home:') || texto.includes('fiscalCondition') || texto.includes('fiscalNotice'))) {
    diccionarios++;
    for (const m of texto.matchAll(/(?<=[:[,(])(["`])((?:(?!\1)[^\\\n]|\\.)*?)\1/g)) {
      const cadena = m[2];
      // La respuesta del recibo niega ser factura; la de ZyBiz sólo se mira en sus rótulos de demostración y en la condición fiscal.
      if (NO_ES_EMITIR.has(cadena) || !texto.includes('movie:{home:')) continue;
      for (const pais of SIN_EMISION) {
        const leido = loQueLee(cadena, pais);
        if (FACTURAR.test(leido.replace(/\{\{[^{}]*\}\}/g, '')) || DICEN_FACTURA[pais]?.test(leido)) anotar(`le nombra facturas a quien está en ${pais} («${cadena.slice(0, 60)}»)`, ruta);
      }
    }
    for (const frase of ['La facturación fiscal depende', 'A emissão de documentos fiscais depende', 'Tax invoicing depends']) {
      // Suelta (sin el `segun` delante) la lee todo el mundo.
      if (new RegExp(`(?<!=)${frase}`).test(texto)) anotar(`trae «${frase}…» sin distinguir el país`, ruta);
    }
  }
  // El HTML armado de ZyBiz es el que se lee antes de que corra el guion: el de «otro país».
  if (/(^|\/)zybiz\/index\.html$/.test(ruta) && texto.includes('self.__next_f')) {
    paginas++;
    const visible = texto.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, ' ');
    const dice = visible.match(FACTURAR);
    if (dice) anotar(`nombra facturas antes de saber el país («${dice[0]}»)`, ruta);
  }
}

if (!archivos || !diccionarios || !paginas) fallas.set(`no se pudo medir (${archivos} archivos, ${diccionarios} guiones de ZyBiz, ${paginas} páginas de ZyBiz)`, ['dist/']);
if (fallas.size) {
  console.error('❌ check-promesas-producto: la web promete de más');
  for (const [que, donde] of [...fallas].slice(0, 40)) console.error(`   - ${donde.length} archivos: ${que} (${donde.slice(0, 3).join(', ')})`);
  process.exit(1);
}
console.log(`✅ check-promesas-producto: ${archivos} archivos sin stock que se actualice al vender · ${diccionarios} guiones y ${paginas} páginas de ZyBiz sin facturas para ${SIN_EMISION.join(', ')}`);
