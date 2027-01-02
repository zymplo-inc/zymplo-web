/**
 * Encuentra las cifras escritas al lado de un rubro, un país o una herramienta, en cifras o en palabras (es, pt, en).
 * La usan `check-numero-de-rubros.ts` y `check-paises-y-herramientas.ts`; sus casos están en `cifras-escritas.test.ts`.
 *
 * Límites: no lee texto dentro de imágenes o videos, ni una cifra que el navegador arma al correr (`{n} países`).
 */
import { createHash } from 'node:crypto';

export type Clase = 'rubros' | 'paises' | 'herramientas';
export type Cifra = { hallado: string; valor: number | null };

const TIPOS = '(?:types|kinds)\\s+of\\s+(?:work|business(?:es)?|trades|jobs)';
const TIPOS_ES_PT = 'tipos\\s+(?:\\p{L}+\\s+)?de\\s+(?:trabajos?|trabalhos?|negocios?|negócios?|actividad(?:es)?|atividades?|oficios?|ofícios?)';
// Los nombres van en plural: así «1 type of work found», el contador del buscador, no cuenta.
const NOMBRES: Record<Clase, string> = {
  rubros: [
    'rubros', 'ramos', 'trades', 'oficios', 'ofícios', 'actividades', 'atividades', 'activities', 'profesiones', 'profissões', 'professions',
    'ocupaciones', 'ocupações', 'occupations', 'sectores', 'setores', 'sectors', 'categorías', 'categorias', 'categories', 'industries',
    'segmentos', 'segments', 'negocios', 'negócios', 'businesses', 'especialidades', 'specialties',
    TIPOS, TIPOS_ES_PT,
  ].join('|'),
  paises: 'países|paises|countries',
  herramientas: 'herramientas|ferramentas|tools',
};

// Basta con la última palabra del número: «doscientos sesenta y dos oficios» termina en «dos».
const EN_PALABRAS = [
  // es
  'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'diecis[eé]is',
  'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veinti\\p{L}+', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta',
  'noventa', 'cien', 'ciento', 'doscient[oa]s', 'trescient[oa]s', 'cuatrocient[oa]s', 'quinient[oa]s', 'seiscient[oa]s', 'setecient[oa]s',
  'ochocient[oa]s', 'novecient[oa]s', 'mil', 'docenas?', 'decenas', 'cientos', 'centenares', 'miles', 'millares',
  // pt
  'dois', 'duas', 'três', 'quatro', 'sete', 'oito', 'nove', 'dez', 'treze', 'catorze', 'quatorze', 'dezesseis', 'dezasseis', 'dezessete',
  'dezassete', 'dezoito', 'dezenove', 'dezanove', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'oitenta', 'cem', 'cento',
  'duzent[oa]s', 'trezent[oa]s', 'quatrocent[oa]s', 'quinhent[oa]s', 'seiscent[oa]s', 'setecent[oa]s', 'oitocent[oa]s', 'novecent[oa]s',
  'dúzias', 'dezenas', 'centenas', 'milhares',
  // en
  'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', '(?:thir|four|fif|six|seven|eigh|nine)teen',
  '(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-\\p{L}+)?', 'hundreds?', 'thousands?', 'dozens?',
].join('|');

const ENTIDADES: Record<string, string> = { nbsp: ' ', thinsp: ' ', ensp: ' ', emsp: ' ', plus: '+', ast: '*', lowbar: '_', lpar: '(', rpar: ')', colon: ':',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', ccedil: 'ç', atilde: 'ã', otilde: 'õ', ecirc: 'ê', ocirc: 'ô' };
const ETIQUETAS = 'span|strong|b|em|i|mark|u|small|big|sup|sub|font|a|abbr|time|data|label|button|div|p|br|wbr|hr|h[1-6]|ul|ol|li|dl|dt|dd|table|tbody|tr|td|th|section|article|header|footer|main|aside|nav|figure|figcaption|blockquote|text|tspan';

/** El texto como se lee: sin entidades, sin etiquetas de texto o de bloque y sin las marcas de negrita. */
export function comoSeLee(texto: string): string {
  return texto
    .replace(/\\u003c/gi, '<')
    .replace(/\\u003e/gi, '>')
    .replace(/\\u00a0|\\xa0/gi, ' ')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (todo, n: string) => {
      const c = Number(n.startsWith('x') || n.startsWith('X') ? `0${n}` : n);
      return c <= 0x10ffff ? String.fromCodePoint(c) : todo;
    })
    .replace(/&([a-z]+);/gi, (todo, n: string) => ENTIDADES[n.toLowerCase()] ?? todo)
    .replace(/<!--[\s\S]{0,40}?-->/g, ' ')
    .replace(new RegExp(`</?(?:${ETIQUETAS})(?![\\w-])[^<>]*>`, 'gi'), ' ')
    .replace(/\*+|__+/g, ' ')
    // Un guion bajo solo es marca junto a un número («_262_»); se busca primero el número, que es mucho más rápido.
    .replace(/_(?=\d)(?<![\p{L}\p{N}]_)|(?<=\d)_(?![\p{L}\p{N}])/gu, ' ')
    .replace(/\s{2,}|[\u00a0\u2007\u2009\u202f]/g, ' ');
}

const ANTES = '(?<![\\p{L}\\p{N}_.,/#-])';
const DIGITOS = '\\d{1,3}(?:[.,]\\d{3})+|\\d+';
/** Números que citan una norma o un año: «Art. 5 actividades», «En 2026 actividades económicas». */
const CITA = /(?:\b(?:art|arts|artículo|artigo|article|resolução|resolución|resolution|ley|lei|decreto|portaria)\.?\s*(?:n[º°.o]\s*)?|§\s*)$/iu;
const PREPOSICION = /(?<![\p{L}])(?:en|em|in|desde|since)\s+$/iu;
// En portugués «dos» es «de los» («um dos países»): sólo es el número detrás de estas palabras o de un signo.
const DOS = /(?:^|[.,;:!?¡¿(>"'·|—–\n]|(?<![\p{L}])(?:en|los|las|son|hay|de|con|tus|sus|estos|nuestros|hasta|desde|y|que|solo|sólo))\s*$/iu;

/** Contadores de uso, no cifras de alcance: «5 actividades pendientes», «2 types of business accounts». */
const CONTADOR = /^\s+(?:pendientes|pendentes|pending|scheduled|agendad[ao]s|accounts)(?![\p{L}])/iu;
// Se parte del nombre y se mira alrededor: recorrer dist/ buscando desde cada número tarda quince veces más.
const NOMBRE = (Object.keys(NOMBRES) as Clase[]).reduce(
  (m, c) => ((m[c] = new RegExp(`(?:${NOMBRES[c]})(?![\\p{L}_-])`, 'giu')), m),
  {} as Record<Clase, RegExp>,
);
// Número, como mucho una palabra en el medio («262 distintos oficios», «cientos de oficios») y el nombre.
const DELANTE = new RegExp(`${ANTES}(${DIGITOS}|(?:${EN_PALABRAS})(?![\\p{L}-]))\\s*\\+?\\s+(?:\\p{L}+(?:\\s*\\+)?\\s+)?$`, 'iu');
// El otro orden: «Rubros: 262», «oficios (262)».
const DETRAS = new RegExp(`^\\s*[:(]\\s*\\+?(${DIGITOS})(?![\\p{N}\\p{L}])`, 'u');

// Muchas páginas de dist/ son copias idénticas: cada contenido se lee una vez.
const VISTOS = new Map<string, Cifra[]>();

/** Las cifras de `clase` que dice el texto. `valor` es `null` cuando está escrita en palabras. */
export function cifrasEn(texto: string, clase: Clase): Cifra[] {
  const huella = clase + createHash('sha1').update(texto).digest('base64');
  let salida = VISTOS.get(huella);
  if (!salida) VISTOS.set(huella, (salida = buscar(comoSeLee(texto), clase)));
  return salida;
}

function buscar(leido: string, clase: Clase): Cifra[] {
  const salida: Cifra[] = [];
  const anotar = (hallado: string, n: string) =>
    salida.push({ hallado: hallado.replace(/\s+/g, ' ').trim(), valor: /^\d/.test(n) ? Number(n.replace(/[.,]/g, '')) : null });
  for (const m of leido.matchAll(NOMBRE[clase])) {
    const i = m.index!;
    const fin = i + m[0].length;
    const antes = leido.slice(Math.max(0, i - 80), i);
    const d = DELANTE.exec(antes);
    if (d) {
      const n = d[1];
      const previo = antes.slice(Math.max(0, d.index - 24), d.index);
      const cita = /^\d/.test(n) && (CITA.test(previo) || (/^(?:19|20)\d\d$/.test(n) && PREPOSICION.test(previo)));
      // «0 activities» es un contador vacío.
      const vale = !cita && n !== '0' && !CONTADOR.test(leido.slice(fin, fin + 16)) && (n.toLowerCase() !== 'dos' || DOS.test(previo));
      if (vale) anotar(antes.slice(d.index) + m[0], n);
    }
    const detras = DETRAS.exec(leido.slice(fin, fin + 24));
    const empiezaPalabra = !/[\p{L}\p{N}_./-]/u.test(leido[i - 1] ?? '');
    if (detras && empiezaPalabra && detras[1] !== '0') anotar(m[0] + detras[0], detras[1]);
  }
  return salida;
}
