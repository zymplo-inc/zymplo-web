/**
 * Encuentra las cifras escritas al lado de un rubro, un país o una herramienta, en cifras o en palabras (es, pt, en).
 * La usan `check-numero-de-rubros.ts` y `check-paises-y-herramientas.ts`; sus casos están en `cifras-escritas.test.ts`.
 *
 * Una frase que se escribe igual pero no es una cifra de alcance se anota en `excepciones-de-cifras.txt`, con su archivo y su motivo.
 *
 * Límites: no lee texto dentro de imágenes o videos, ni una cifra que el navegador arma al correr (`{n} países`).
 */
import { createHash } from 'node:crypto';

export type Clase = 'rubros' | 'paises' | 'herramientas';
export type Cifra = { hallado: string; valor: number | null };

const TIPOS = '(?:types|kinds)\\s+of\\s+(?:work|business(?:es)?|compan(?:y|ies)|trades|jobs)';
const TIPOS_ES_PT = 'tipos\\s+(?:\\p{L}+\\s+)?de\\s+(?:trabajos?|trabalhos?|negocios?|negócios?|actividad(?:es)?|atividades?|oficios?|ofícios?|empresas?)';
// Los nombres van en plural: así «1 type of work found», el contador del buscador, no cuenta.
const NOMBRES: Record<Clase, string> = {
  rubros: [
    'rubros', 'ramos', 'trades', 'oficios', 'ofícios', 'actividades', 'atividades', 'activities', 'profesiones', 'profissões', 'professions',
    'ocupaciones', 'ocupações', 'occupations', 'sectores', 'setores', 'sectors', 'categorías', 'categorias', 'categories', 'industries',
    'segmentos', 'segments', 'negocios', 'negócios', 'businesses', 'especialidades', 'specialties',
    'servicios', 'serviços', 'services', 'profesionales', 'profissionais', 'professionals',
    TIPOS, TIPOS_ES_PT,
  ].join('|'),
  paises: 'países|paises|countries|mercados|markets|naciones|nações|nations',
  herramientas: 'herramientas|ferramentas|tools|apps|productos|produtos|products',
};
// Los nombres en singular sólo cuentan pegados al número con un guion: «13-country coverage».
const SINGULAR: Record<Clase, string> = { rubros: 'trade|rubro', paises: 'country|market', herramientas: 'tool|app|product' };

// Basta con la última palabra del número: «doscientos sesenta y dos oficios» termina en «dos».
const EN_PALABRAS = [
  // es
  'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'diecis[eé]is',
  'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veinti\\p{L}+', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta',
  'noventa', 'cien', 'ciento', 'doscient[oa]s', 'trescient[oa]s', 'cuatrocient[oa]s', 'quinient[oa]s', 'seiscient[oa]s', 'setecient[oa]s',
  'ochocient[oa]s', 'novecient[oa]s', 'mil', 'docenas?', 'decenas?', 'veintena', 'treintena', 'cincuentena', 'cientos', 'centenar(?:es)?', 'miles', 'millar(?:es)?',
  // pt
  'dois', 'duas', 'três', 'quatro', 'sete', 'oito', 'nove', 'dez', 'treze', 'catorze', 'quatorze', 'dezesseis', 'dezasseis', 'dezessete',
  'dezassete', 'dezoito', 'dezenove', 'dezanove', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'oitenta', 'cem', 'cento',
  'duzent[oa]s', 'trezent[oa]s', 'quatrocent[oa]s', 'quinhent[oa]s', 'seiscent[oa]s', 'setecent[oa]s', 'oitocent[oa]s', 'novecent[oa]s',
  'dúzias?', 'dezenas?', 'vintena', 'centenas?', 'milhar(?:es)?',
  // en
  'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', '(?:thir|four|fif|six|seven|eigh|nine)teen',
  '(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-\\p{L}+)?', 'hundreds?', 'thousands?', 'dozens?',
].join('|');

const ENTIDADES: Record<string, string> = { times: '×', nbsp: ' ', thinsp: ' ', ensp: ' ', emsp: ' ', plus: '+', ast: '*', lowbar: '_', lpar: '(', rpar: ')', colon: ':',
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
const NUMERO = `${DIGITOS}|(?:${EN_PALABRAS})(?![\\p{L}])`;
// «Meus serviços» es el nombre de una pantalla: «nos dois Meus serviços» no cuenta nada.
const POSESIVO = '(?!(?:meus|minhas|mis|my)(?![\\p{L}]))';
// Número, como mucho una palabra en el medio («262 distintos oficios», «cientos de oficios») o dos unidas («excellent and useful»)
// y el nombre. Entre el número y lo que sigue puede haber «+», «×», el paréntesis que lo repite («trece (13)») o «and one».
const DELANTE = new RegExp(
  `${ANTES}(${NUMERO})(?!-)\\)?(?:\\s+(?:and|y|e)\\s+(?:one|uno?|um))?(?:\\s*×\\s*|\\s*\\+?\\s+)(?:\\p{L}+\\s+(?:and|y|e)\\s+\\p{L}+\\s+|${POSESIVO}\\p{L}+(?:\\s*\\+)?\\s+)?$`,
  'iu',
);
// El otro orden: «Rubros: 262», «oficios (262)», «Trades covered: 262», «Countries: thirteen». En palabras, sólo si es todo el valor.
const DETRAS = new RegExp(
  `^(?:\\s+\\p{L}+)?\\s*[:(]\\s*\\+?(${DIGITOS}(?![\\p{N}\\p{L}])|(?:${EN_PALABRAS})(?=\\s*(?:$|[).,;!?|·<"'\\n])))`,
  'iu',
);
// «262-rubros», «13-country coverage» y «5 en 1». Igual que arriba: se busca lo que va detrás y después se mira el número.
const CON_GUION = (Object.keys(NOMBRES) as Clase[]).reduce(
  (m, c) => ((m[c] = new RegExp(`-(?:${NOMBRES[c]}|${SINGULAR[c]})(?![\\p{L}_])`, 'giu')), m),
  {} as Record<Clase, RegExp>,
);
// «5 en 1», «5-in-1»: dice cuántas herramientas son sin nombrarlas. «2 en 1 minuto» es un plazo.
const EN_UNO = new RegExp(
  `(?:-(?:en|em|in)-|\\s(?:en|em|in)\\s+)(?:1(?![\\p{N}\\p{L}]|[.,:]\\d)|(?:uno|um|one)(?![\\p{L}]))(?!\\s+(?:segundos?|seconds?|minutos?|minutes?|horas?|hours?|d[ií]as?|days?|semanas?|weeks?|mes|meses|mês|months?)(?![\\p{L}]))`,
  'giu',
);
const PEGADO = new RegExp(`${ANTES}(${NUMERO})$`, 'iu');

// Muchas páginas de dist/ son copias idénticas: cada contenido se lee una vez.
const VISTOS = new Map<string, Cifra[]>();

export type Excepcion = { frase: string; archivo: string; motivo: string };

/** Una excepción por línea: `frase exacta | archivo de dist/ | motivo`. Las líneas vacías y las que empiezan con `#` no cuentan. */
export function leerExcepciones(texto: string): Excepcion[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((linea) => {
      const [frase, archivo, motivo, ...sobra] = linea.split('|').map((c) => c.trim());
      if (!frase || !archivo || !motivo || sobra.length) throw new Error(`excepción mal escrita (frase | archivo | motivo): ${linea}`);
      return { frase, archivo, motivo };
    });
}

/** La frase entera, no un pedazo de otra: «27 países» no cubre «127 países». */
const comoFrase = (frase: string): RegExp => {
  const letras = comoSeLee(frase).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?<![\\p{L}\\p{N}]|\\p{N}[.,])${letras}(?![\\p{L}\\p{N}]|[.,]\\p{N})`, 'gu');
};

export const apareceEn = (texto: string, frase: string): boolean => comoSeLee(texto).search(comoFrase(frase)) >= 0;

/** Las cifras de `clase` que dice el texto, sin las de las frases `exentas`. `valor` es `null` cuando está escrita en palabras. */
export function cifrasEn(texto: string, clase: Clase, exentas: string[] = []): Cifra[] {
  const huella = [clase, ...exentas, createHash('sha1').update(texto).digest('base64')].join('\n');
  let salida = VISTOS.get(huella);
  if (!salida) VISTOS.set(huella, (salida = buscar(exentas.reduce((t, f) => t.replace(comoFrase(f), ' ¤ '), comoSeLee(texto)), clase)));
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
    const detras = DETRAS.exec(leido.slice(fin, fin + 48));
    const empiezaPalabra = !/[\p{L}\p{N}_./-]/u.test(leido[i - 1] ?? '');
    if (detras && empiezaPalabra && detras[1] !== '0') anotar(m[0] + detras[0], detras[1]);
  }
  const pegados = clase === 'herramientas' ? [CON_GUION[clase], EN_UNO] : [CON_GUION[clase]];
  for (const re of pegados)
    for (const m of leido.matchAll(re)) {
      const d = PEGADO.exec(leido.slice(Math.max(0, m.index! - 24), m.index));
      if (d && d[1] !== '0' && !(re === EN_UNO && d[1] === '1')) anotar(d[1] + m[0], d[1]);
    }
  return salida;
}
