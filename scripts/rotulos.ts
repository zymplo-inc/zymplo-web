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
// Delante: con esto, «demos» es verbo. El artículo o posesivo en plural, y «más», no están: con ellos es sustantivo.
const PRONOMBRE = '(?:lo|la|o|a)';
export const ANTES_VERBAL = [
  'te|le|les|se|nos|que|nós',
  `(?:ya|já)(?: ${PRONOMBRE})?`,
  `(?:no|não|nunca|cuando|quando)(?: ${PRONOMBRE})?`,
  `si ${PRONOMBRE}`,
].join('|');
// Detrás: sólo cuando «demos» abre la frase (sin otra palabra delante), y sólo las formas que tienen un caso en
// `el-control-de-rotulos.test.mjs` o en una revisión. La palabra que sigue no convierte un título en verbo.
const DESPUES_VERBAL = ['um jeito', 'un paso', 'forma a', 'a conocer', 'juntos el'].join('|');
const ABRE_Y_ES_VERBO = `(?<![\\p{L}\\p{N}]${HUECO})demos${HUECO}(?:${DESPUES_VERBAL})(?!\\p{L})`;
// Dos verbos que valen sólo en la frase entera: con otra palabra detrás vuelven a frenar.
const FRASE_VERBAL = [
  `(?<=(?<!\\p{L})quanto mais${HUECO})demos(?=${HUECO}baixa(?!\\p{L}))`,
  `(?<=(?<!\\p{L})(?:podemos|podamos|queremos|debemos),${HUECO})demos(?=\\.(?![\\p{L}\\p{N}]))`,
].join('|');
const DEMOS = `(?!${FRASE_VERBAL})(?<!(?<!\\p{L})(?:${ANTES_VERBAL})${HUECO})(?!${ABRE_Y_ES_VERBO})demos`;
// Dentro de una dirección: un paréntesis que cierra sin haber abierto la termina.
const DIRECCION = 'https?:\\/\\/(?:[^\\s"\'<>()]|\\([^\\s"\'<>()]*\\)|\\()*';
export const PALABRA =
  `(?<![\\p{L}\\p{N}_])(?:${DEMOS}|demo|ejemplos?|exemplos?|examples?)` +
  `(?<!${DIRECCION})(?![\\p{L}\\p{N}_])`;

/** Saca la cursiva o negrita de guion bajo pegada a un rótulo («_Ejemplo_:»): el guion bajo cuenta como letra. */
const CURSIVA = /(?<![\p{L}\p{N}_])(_{1,2})((?:demos?|ejemplos?|exemplos?|examples?)[:：]?)\1(?![\p{L}\p{N}_])/giu;
export const sinCursiva = (s: string) => s.replace(CURSIVA, (_m, g: string, palabra: string) => `${'*'.repeat(g.length)}${palabra}${'*'.repeat(g.length)}`);
