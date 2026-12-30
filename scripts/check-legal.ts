/**
 * Candado de las páginas legales sobre el borrado de datos. Corre al final de `npm run build`, sobre `dist/`.
 *
 *   1. Ninguna página legal pone un plazo de borrado ni años de conservación.
 *   2. Borrado, privacidad, cumplimiento y borrado de datos no prometen un aviso por escrito, ni que el borrado
 *      corre solo, ni que se borra todo.
 *   3. Cada una dice, en es, pt y en: que el pedido no asegura que el plan pago quede cancelado, que por correo se
 *      atiende a mano, cómo saber en qué está el pedido y que lo guardado sigue la ley del país, con su artículo.
 *
 * El aviso por escrito vuelve a las páginas cuando el código lo mande: ese cambio saca el control de `AVISO`.
 * Los textos están escritos acá a propósito: leerlos del mismo componente daría por bueno cualquier cambio.
 *
 * Uso: tsx scripts/check-legal.ts [carpeta]   (por defecto, dist)
 * Sale con 0 (bien), 1 (está mal) o 2 (no pude medir).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { LEGAL_COUNTRY_SLUGS } from '../src/data/countries';

const DIST = resolve(process.argv[2] ?? 'dist');

function noPude(motivo: string): never {
  console.error(`⚠️  check-legal: NO PUDE MEDIR · ${motivo}`);
  process.exit(2);
}
if (!existsSync(join(DIST, 'index.html'))) noPude(`no existe ${DIST}/index.html (correr el armado antes)`);

type Idioma = 'es' | 'pt' | 'en';
type Documento = 'delete-account' | 'data-deletion' | 'privacy' | 'compliance';

const BORRAR = /borr|elimin|suprim|apag|exclu|exclus|delet|remov|eras|anonim|anonym/i;
const NUMERO = String.raw`(?:\d+|quince|quinze|fifteen|treinta|trinta|thirty|noventa|ninety)`;
const PLAZO = new RegExp(String.raw`\b${NUMERO} (?:días|dias|days|horas|hours|semanas|weeks|meses|months)\b`, 'i');
const ANIOS = /\b(?:\d+|dos|dois|two|cinco|five|diez|dez|ten) (?:años?|anos?|years?)(?![\p{L}])/iu;
const EDAD = /\b(?:menor(?:es)?|mínim[oa]|minimum|under)\b/i;
const TODO = /permanentemente|definitivamente|permanently|todos (?:tus|sus) datos|todos os seus dados|all (?:of )?your data/i;
const AVISO = /por escrito|in writing|te lo confirmamos|te confirmamos|te confirma\b|confirm it to you/i;
const SOLO = /borrado automático|exclusão automática|automatic deletion/i;

const LEY: Record<Idioma, RegExp> = {
  es: /según la ley de tu país/i,
  pt: /conforme a lei do seu país/i,
  en: /according to the law of your country/i,
};
const PLAN: Record<Idioma, RegExp> = {
  es: /no asegura que (?:tu plan|un plan pago) quede cancelado.*support@zymplo\.com/i,
  pt: /não garante que (?:seu plano|um plano pago) seja cancelado.*support@zymplo\.com/i,
  en: /does not ensure that (?:your plan|a paid plan) is cancelled.*support@zymplo\.com/i,
};
const A_MANO: Record<Idioma, RegExp> = { es: /a mano/i, pt: /atendido manualmente/i, en: /handled by hand/i };
const ESTADO: Record<Idioma, RegExp> = {
  es: /para saber en qué está(?: el pedido)?, escribí a privacy@zymplo\.com/i,
  pt: /para saber em que pé está(?: o pedido)?, escreva para privacy@zymplo\.com/i,
  en: /to find out where (?:your request|it) stands, write to privacy@zymplo\.com/i,
};
const APP: Record<Idioma, RegExp> = {
  es: /desde la app o por WhatsApp/i,
  pt: /pelo app ou pelo WhatsApp/i,
  en: /in the app or on WhatsApp/i,
};
// Lo que además tiene que decir cada documento.
const PROPIO: Partial<Record<Documento, Record<Idioma, RegExp[]>>> = {
  'delete-account': {
    es: [
      /a los proveedores con movimientos les quedan el nombre y el documento; se borra el contacto/i,
      /se borran según los teléfonos que tienen charlas/i,
      /cuando el pedido se ejecuta, se borra/i,
      /cuando el pedido se ejecuta, se anonimiza/i,
      /el pedido por correo lo atiende a mano/i,
      /si lo pedís desde la app o por WhatsApp, queda la constancia/i,
    ],
    pt: [
      /dos fornecedores com movimentações ficam o nome e o documento; o contato é apagado/i,
      /são apagados pelos telefones que têm conversas/i,
      /quando o pedido é executado, são apagados/i,
      /quando o pedido é executado, são anonimizados/i,
      /o pedido por email é atendido manualmente por uma pessoa/i,
      /se você pedir pelo app ou pelo WhatsApp, fica o registro/i,
    ],
    en: [
      /suppliers with transactions keep their name and tax ID; their contact details are removed/i,
      /are removed by the phone numbers that have chats/i,
      /when the request is carried out, these are removed/i,
      /when the request is carried out, these are anonymised/i,
      /a request sent by email is handled by hand by a member/i,
      /if you ask in the app or on WhatsApp, we keep a record/i,
    ],
  },
  privacy: {
    es: [/datos de un menor, los borramos a mano en cuanto lo sabemos/i],
    pt: [/dados de um menor, nós os excluímos manualmente assim que soubermos/i],
    en: [/a minor's data, we delete it by hand as soon as we know/i],
  },
};
const DOCUMENTOS: Documento[] = ['delete-account', 'data-deletion', 'privacy', 'compliance'];
// Los países más las tres páginas del dominio principal. Si salen menos, el control estaría mirando de menos.
const MINIMO = LEGAL_COUNTRY_SLUGS.length + 3;

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const limpiar = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (todo, n) => ENTIDADES[n] ?? todo)
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:])/g, '$1')
    .trim();

// El título, la descripción y cada bloque del cuerpo, sin el pie.
const bloques = (html: string) => {
  const cuerpo = html.split(/<footer\b/i)[0].replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  const descripcion = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? '';
  return [descripcion, ...cuerpo.split(/<\/(?:p|li|h\d|td|tr|title)>/i)].map(limpiar).filter(Boolean);
};

const archivos = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)]));
const legales = archivos(DIST)
  .map((f) => relative(DIST, f).replaceAll('\\', '/'))
  .filter((r) => /(^|\/)legal\/[^/]+\/index\.html$/.test(r));
if (legales.length === 0) noPude(`no hay páginas bajo legal/ en ${DIST}`);

const problemas: string[] = [];
const miradas = new Map<Documento, Set<Idioma>>();
const cuantas = new Map<Documento, number>();

for (const ruta of legales) {
  const html = readFileSync(join(DIST, ruta), 'utf8');
  const partes = bloques(html);
  const falla = (que: string, bloque = '') => problemas.push(`${ruta}: ${que}${bloque ? ` · «${bloque.slice(0, 140)}»` : ''}`);

  for (const b of partes) {
    if (BORRAR.test(b) && PLAZO.test(b)) falla('plazo de borrado', b);
    if (ANIOS.test(b) && !EDAD.test(b)) falla('años de conservación', b);
  }

  const documento = DOCUMENTOS.find((d) => ruta.endsWith(`legal/${d}/index.html`));
  if (!documento) continue;
  const idioma = html.match(/<html\b[^>]*\blang="([a-z]{2})/i)?.[1].toLowerCase() as Idioma | undefined;
  if (!idioma || !(idioma in PLAN)) {
    falla('no tiene un idioma conocido en <html lang>');
    continue;
  }
  cuantas.set(documento, (cuantas.get(documento) ?? 0) + 1);
  miradas.set(documento, (miradas.get(documento) ?? new Set()).add(idioma));
  const texto = partes.join(' ');

  for (const b of partes) {
    if (AVISO.test(b)) falla('promete un aviso que hoy no sale', b);
    if (SOLO.test(b)) falla('dice que el borrado corre solo', b);
    if (BORRAR.test(b) && TODO.test(b)) falla('promete borrar todo o para siempre', b);
    if (LEY[idioma].test(b) && !/art\. 16, I\b/.test(b)) falla('falta el artículo de la ley (art. 16, I)', b);
    if (/\b15 (?:días|dias|days)\b/i.test(b) && !/art\. 19, II\b/.test(b)) falla('plazo sin artículo (art. 19, II)', b);
    if (/\b3 (?:días hábiles|dias úteis|business days)\b/i.test(b) && !/arts\. 6/.test(b)) falla('plazo sin artículo (arts. 6 y 9)', b);
  }

  if (!partes.some((b) => LEY[idioma].test(b))) falla('no dice que se conserva según la ley del país');
  if (!PLAN[idioma].test(texto)) falla('falta el aviso del plan pago');
  if (!A_MANO[idioma].test(texto)) falla('no dice que por correo se atiende a mano');
  if (!ESTADO[idioma].test(texto)) falla('no dice cómo saber en qué está el pedido');
  if (!APP[idioma].test(texto)) falla('no separa el pedido por la app o WhatsApp');
  for (const exigido of PROPIO[documento]?.[idioma] ?? []) if (!exigido.test(texto)) falla(`falta la frase ${exigido.source}`);
}

for (const d of DOCUMENTOS) {
  if ((cuantas.get(d) ?? 0) < MINIMO) problemas.push(`${d}: hay ${cuantas.get(d) ?? 0} páginas y tienen que ser ${MINIMO} o más`);
  for (const i of Object.keys(PLAN) as Idioma[]) if (!miradas.get(d)?.has(i)) problemas.push(`${d}: falta en ${i}`);
}

if (problemas.length) {
  console.error(`❌ check-legal: ${problemas.length} problemas`);
  for (const p of problemas.slice(0, 60)) console.error(`   ${p}`);
  process.exit(1);
}
const total = [...cuantas.values()].reduce((a, b) => a + b, 0);
console.log(
  `✅ check-legal: ${legales.length} páginas legales sin plazo de borrado ni años de conservación · ${total} de borrado y privacidad con sus avisos en es, pt y en`,
);
