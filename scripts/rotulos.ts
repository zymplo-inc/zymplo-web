/**
 * Los rótulos que la web no lleva (regla del 19-dic), en singular y en plural. Lo usan `check-pie` y `check-i18n`.
 *
 * No son rótulos:
 * - «demos» como verbo («la info que te demos», «já demos baixa», «demos um jeito», «si podemos, demos»). El plural
 *   cuenta siempre, salvo que las palabras de al lado lo hagan verbo: la lista está abajo y es corta a propósito,
 *   porque lo que no está en ella se frena;
 * - la palabra dentro de una dirección `http(s)://`.
 * «demostración», «demonstrate» o «exemplar» son otras palabras y no entran.
 */
const HUECO = '[ \\t\\u00a0]+';
// Delante: con esto, «demos» es verbo.
const ARTICULO_OBJETO = '(?:lo|los|la|las|o|os|a|as)';
const ANTES_VERBAL = [
  'te|le|les|se|nos|que|nós',
  `(?:ya|já)(?: ${ARTICULO_OBJETO})?`,
  `(?:no|não|nunca|cuando|quando)(?: ${ARTICULO_OBJETO})?`,
  `si ${ARTICULO_OBJETO}`,
  'en más|quanto mais',
  '(?:podemos|podamos|queremos|debemos),',
].join('|');
// Detrás: lo que sólo sigue a un verbo. «a» y «o» quedan fuera («Demos a tu medida», «demos o videos»).
const DESPUES_VERBAL = [
  'un|una|um|uma|el|la|los|las|lo|gracias|graças|baixa|conta|comienzo|início',
  'de (?:alta|baja|baixa)',
  'por (?:perdid|entreg|hech|feit|sentad|terminad)\\p{L}*',
  'as boas|os parabéns',
].join('|');
const DEMOS = `(?<!(?<!\\p{L})(?:${ANTES_VERBAL}) )demos(?!${HUECO}(?:${DESPUES_VERBAL})(?!\\p{L}))`;
// Dentro de una dirección: un paréntesis que cierra sin haber abierto la termina.
const DIRECCION = 'https?:\\/\\/(?:[^\\s"\'<>()]|\\([^\\s"\'<>()]*\\)|\\()*';
export const PALABRA =
  `(?<![\\p{L}\\p{N}_])(?:${DEMOS}|demo|ejemplos?|exemplos?|examples?)` +
  `(?<!${DIRECCION})(?![\\p{L}\\p{N}_])`;

/** Saca la cursiva o negrita de guion bajo pegada a un rótulo («_Ejemplo_:»): el guion bajo cuenta como letra. */
const CURSIVA = /(?<![\p{L}\p{N}_])(_{1,2})((?:demos?|ejemplos?|exemplos?|examples?)[:：]?)\1(?![\p{L}\p{N}_])/giu;
export const sinCursiva = (s: string) => s.replace(CURSIVA, (_m, g: string, palabra: string) => `${'*'.repeat(g.length)}${palabra}${'*'.repeat(g.length)}`);
