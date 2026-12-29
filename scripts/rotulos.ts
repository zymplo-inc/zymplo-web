/**
 * Los rótulos que la web no lleva (regla del 19-dic), en singular y en plural. Lo usan `check-pie` y `check-i18n`.
 *
 * No son rótulos:
 * - «demos» como verbo («la info que te demos», «já demos baixa», «demos um jeito»). El plural cuenta sólo si está
 *   solo o como título: suelto, con dos puntos o signos al lado, «Demos en vivo», o nombrado como cosa
 *   («ver demos», «nuestras demos»). Con otra palabra pegada adelante o atrás, es una frase;
 * - la palabra dentro de una dirección `http(s)://`.
 * «demostración», «demonstrate» o «exemplar» son otras palabras y no entran.
 */
const VERBO = '(?<!(?<!\\p{L})(?:te|le|les|se|nos|que|nós) )';
const HUECO = '[ \\t\\u00a0]+';
// Palabras que, delante, hacen de «demos» un sustantivo.
const NOMBRA =
  '(?<![\\p{L}\\p{N}_])(?:las|los|as|os|unas|unos|umas|uns|mis|tus|sus|suas|seus|minhas|meus|nuestr[ao]s|noss[ao]s|' +
  'estas|estos|esas|esos|essas|esses|nuevas|nuevos|novas|novos|new|our|the|your|these|more|más|mais|all|free|live|' +
  'videos?|vídeos?|products?|producto|interactive|zymplo|ver|veja|vea|mirá|mira|miren|probá|prueba|experimente|' +
  'agendar|agendá|agende|pedir|pedí|watch|see|try|explore|book|de|sobre|con|com|with|of|\\p{N}+)';
// Después de una conjunción es sustantivo sólo si ahí termina el texto («Precios y demos»).
const CONJUNCION = '(?<![\\p{L}\\p{N}_])(?:y|e|and)';
// Lo que puede seguir a un título que empieza con «Demos».
const COMPLEMENTO =
  '(?:(?:en vivo|ao vivo|em vivo|en directo|en línea|online|on-line|gratis|grátis|gratuit\\p{L}*|free|live|' +
  'interactiv\\p{L}*|interativ\\p{L}*|disponibles|disponíveis|available|y|e|and)(?![\\p{L}\\p{N}_])|' +
  '(?:de|do|of) (?:producto|produto|product|v[ií]deo|zymplo))';
const DEMOS =
  `(?:(?<=${NOMBRA}${HUECO})demos` +
  `|(?<=${CONJUNCION}${HUECO})demos(?!${HUECO}\\p{L})` +
  `|(?<!\\p{L}${HUECO})demos(?!${HUECO}(?!${COMPLEMENTO})\\p{L}))`;
// Dentro de una dirección: un paréntesis que cierra sin haber abierto la termina.
const DIRECCION = 'https?:\\/\\/(?:[^\\s"\'<>()]|\\([^\\s"\'<>()]*\\)|\\()*';
export const PALABRA =
  `(?<![\\p{L}\\p{N}_])(?:${VERBO}${DEMOS}|demo|ejemplos?|exemplos?|examples?)` +
  `(?<!${DIRECCION})(?![\\p{L}\\p{N}_])`;
