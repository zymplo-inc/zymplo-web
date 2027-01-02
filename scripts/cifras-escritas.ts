/**
 * Encuentra las cifras escritas al lado de un rubro, un país o una herramienta, en cifras o en palabras (es, pt, en).
 * La usan `check-numero-de-rubros.ts` y `check-paises-y-herramientas.ts`; sus casos están en `cifras-escritas.test.ts`.
 *
 * Límites: no lee texto dentro de imágenes o videos, ni una cifra que el navegador arma al correr (`{n} países`).
 */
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
    .replace(/\*+|__+|(?<![\p{L}\p{N}])_(?=\d)|(?<=\d)_(?![\p{L}\p{N}])/gu, ' ')
    .replace(/[\u00a0\u2007\u2009\u202f]/g, ' ');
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
// Para no recorrer en vano los archivos que no nombran nada de esa clase.
const NOMBRA = (Object.keys(NOMBRES) as Clase[]).reduce((m, c) => ((m[c] = new RegExp(NOMBRES[c], 'iu')), m), {} as Record<Clase, RegExp>);

const EXPRESIONES = (Object.keys(NOMBRES) as Clase[]).reduce(
  (m, clase) => {
    const nombre = `(?:${NOMBRES[clase]})(?![\\p{L}_-])`;
    // Número, como mucho una palabra en el medio («262 distintos oficios», «cientos de oficios») y el nombre.
    m[clase] = [
      new RegExp(`${ANTES}(?<n>${DIGITOS}|(?:${EN_PALABRAS})(?![\\p{L}-]))\\s*\\+?\\s+(?:\\p{L}+(?:\\s*\\+)?\\s+)?${nombre}`, 'giu'),
      // El otro orden: «Rubros: 262», «oficios (262)».
      new RegExp(`(?<![\\p{L}\\p{N}_./-])(?:${NOMBRES[clase]})\\s*[:(]\\s*\\+?(?<n>${DIGITOS})(?![\\p{N}\\p{L}])`, 'giu'),
    ];
    return m;
  },
  {} as Record<Clase, RegExp[]>,
);

/** Las cifras de `clase` que dice el texto. `valor` es `null` cuando está escrita en palabras. */
export function cifrasEn(texto: string, clase: Clase): Cifra[] {
  const leido = comoSeLee(texto);
  const salida: Cifra[] = [];
  if (!NOMBRA[clase].test(leido)) return salida;
  for (const re of EXPRESIONES[clase]) {
    for (const m of leido.matchAll(re)) {
      const n = m.groups!.n;
      const previo = leido.slice(Math.max(0, m.index! - 24), m.index!);
      if (n.toLowerCase() === 'dos' && !DOS.test(previo)) continue;
      const esCifra = /^\d/.test(n);
      // «0 activities» es un contador vacío.
      if (n === '0' || CONTADOR.test(leido.slice(m.index! + m[0].length, m.index! + m[0].length + 16))) continue;
      if (esCifra && m[0].startsWith(n) && (CITA.test(previo) || (/^(?:19|20)\d\d$/.test(n) && PREPOSICION.test(previo)))) continue;
      salida.push({ hallado: m[0].replace(/\s+/g, ' '), valor: esCifra ? Number(n.replace(/[.,]/g, '')) : null });
    }
  }
  return salida;
}
