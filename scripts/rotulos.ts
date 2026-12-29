/**
 * Los rótulos que la web no lleva (regla del 19-dic), en singular y en plural. Lo usan `check-pie` y `check-i18n`.
 *
 * No son rótulos:
 * - «demos» como verbo («la info que te demos»), que se reconoce por la palabra de adelante;
 * - la palabra dentro de una dirección `http(s)://`.
 * «demostración», «demonstrate» o «exemplar» son otras palabras y no entran.
 */
const VERBO = '(?<!(?<!\\p{L})(?:te|le|les|se|nos|que|nós) )';
export const PALABRA =
  `(?<![\\p{L}\\p{N}_])(?:${VERBO}demos|demo|ejemplos?|exemplos?|examples?)` +
  `(?<!https?:\\/\\/[^\\s"'<>]*)(?![\\p{L}\\p{N}_])`;
