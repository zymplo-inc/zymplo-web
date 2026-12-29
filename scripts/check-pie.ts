/**
 * Candado del pie. Corre al final de `npm run build`, sobre el `dist/` que sale publicado.
 *
 * Toda página con `<footer` lleva en él TikTok, X y © 2027, y ningún número fiscal ni ciudad.
 * Toda página bajo `legal/` tiene pie.
 * Las páginas de cookies, data-deletion, delete-account, support y dmca, que no identifican a las empresas en el
 * cuerpo, llevan antes del pie la línea que lleva a la Política de privacidad de su idioma.
 * Ninguna página puede salir bajo `testers/`: las hojas de pruebas nombran personas y no van en la web pública.
 * Ninguna página dice `demo`, `ejemplo`, `exemplo` ni `example`, ni sus plurales (`scripts/rotulos.ts`), en el texto que se ve ni en
 * `aria-label` y los demás atributos de `ATRIBUTOS` (en `value` y `content` no cuentan las rutas, los campos
 * ocultos, los correos y dominios de muestra ni los valores internos de botones, casillas y opciones con texto propio); tampoco las frases que se pintan después: en todos los `.js` y `.txt` y en los
 * `<script>` de los HTML se mira la palabra metida en una frase o usada como rótulo con dos puntos.
 * Tampoco dice «demostración», «demonstração» ni «demonstration», ni sus plurales, en ese mismo texto ni en el
 * JSON-LD. La única excepción es el término contable «Demonstração de Resultados», por valor exacto y con tope.
 * Lo mismo vale en lo compilado, aunque no se vea: todos los `.js` y `.txt` y las cargas `<script>` de los HTML
 * (ahí el término contable va sin tope). En los `.js` y `.txt` tampoco puede haber un texto que sea sólo «Demo»,
 * «Ejemplo» o «Example», ni en plural.
 * Uso: tsx scripts/check-pie.ts [carpeta]   (por defecto, dist)
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { ANTES_VERBAL, PALABRA, sinCursiva } from './rotulos';

const DIST = resolve(process.argv[2] ?? 'dist');
const EXIGIDO: [string, RegExp][] = [
  ['TikTok', /href="https:\/\/(?:www\.)?tiktok\.com\//],
  ['X', /href="https:\/\/(?:www\.)?x\.com\//],
  ['© 2027', /(?:©|&copy;|&#169;)\s*(?:<!-- -->\s*)*2027/],
];
// Las siglas y, por si alguien escribe el número pelado, las formas de CNPJ, EIN y RUC.
const FISCAL = /\b(?:EIN|CNPJ|RUC|DUNS|D-U-N-S)\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b|\b\d{2}-\d{7}\b|\b\d{8}-\d\b/;

// Las ciudades que traían los pies antes del pie único.
const CIUDAD = /\b(?:Fortaleza|San Lorenzo|Delaware)\b/i;

const LEGAL = /(^|\/)legal\//;
const CON_LINEA = /^((?:[^/]+\/)?)legal\/(?:cookies|data-deletion|delete-account|support|dmca)\/index\.html$/;
// 16 sitios × 4 documentos + 3 de dmca. Si salen menos, el control estaría mirando de menos.
const MINIMO_CON_LINEA = 67;
const LINEA: Record<string, [string, string]> = {
  es: ['Quién es responsable de los datos y cómo escribirnos:', 'Política de privacidad'],
  pt: ['Quem é responsável pelos dados e como falar com a gente:', 'Política de privacidade'],
  en: ['Who is responsible for your data and how to reach us:', 'Privacy Policy'],
};
const idiomaDe = (html: string) => html.match(/<html\b[^>]*\blang="([a-z]{2})/i)?.[1].toLowerCase() ?? '';

// Las webs no llevan rótulos de «ejemplo» ni de «demo» (regla del 19-dic).
const PROHIBIDA = new RegExp(PALABRA, 'giu');
// Lista cerrada de excepciones. Las seis son el «por ejemplo» de la prosa legal de cookies, que no rotula nada.
// Cada frase vale sólo en las páginas de cookies y una vez por página. Agregar otra exige cambiar además el número.
const EXCEPCIONES = [
  'por país (por ejemplo', 'son varias; por ejemplo,',
  'por país (por exemplo', 'são vários; por exemplo,',
  'country pages (for example', 'there are several; for example,',
];
const PAGINA_CON_EXCEPCION = /(^|\/)legal\/cookies(\.html|\/index\.html)$/;
// En el JS y en los `.txt` no hay marcado: se mira la palabra metida en una frase (con otra palabra al lado),
// que es como aparece un texto y no como aparece un nombre técnico (`demo:`, `data-demo-escenario`).
const EN_FRASE = new RegExp(`(?:\\p{L} ${PALABRA}(?![:-])|(?<![\\p{L}\\p{N}_.-])${PALABRA} \\p{L})`, 'giu');
// El rótulo con dos puntos («Ejemplo:», «*Ejemplo*:», «**Example:**», «Ejemplo：»). No lo es una clave de código:
// esa va pegada a un nombre, a `{`, a `,` o a `?` (`{demo:u}`, `example:"x"`, `t?demo:"b"`), y tampoco el ternario
// con espacios (`t ? examples : "b"`) ni la propiedad con valor de código (`{ demo: true }`).
const ANTES_DE_CLAVE = '(?<![\\p{L}\\p{N}_.$-])(?<![{,?])(?<!\\{\\s+)';
const NO_ES_CODIGO =
  `(?!(?<=\\? )\\p{L}+ : ["'\`])` +
  `(?!(?<=[{,]\\s*)\\p{L}+[ \\t]*:[ \\t]*(?:true|false|null|\\d+)\\s*[,}])`;
// Entre la palabra y los dos puntos, y detrás de ellos, puede ir formato: negrita o espacios, también los finos.
const FORMATO = '(?:[*~]|&nbsp;|&#160;|&thinsp;|&#8201;|&#8239;|[ \\t\\u00a0\\u2000-\\u200b\\u202f\\u205f])*';
const DOS_PUNTOS_COMO_ENTIDAD = '&#0*58;|&#x0*3a;|&colon;';
const CON_DOS_PUNTOS = new RegExp(
  `${ANTES_DE_CLAVE}${NO_ES_CODIGO}${PALABRA}${FORMATO}` +
    `(?:：|${DOS_PUNTOS_COMO_ENTIDAD}|:(?=\\s|["'\`<\\\\“”‘’«»„*~]|&nbsp;|&#160;|\\$\\{|$))`,
  'giu',
);
// Con algo que cierra en el medio («“Ejemplo”: …», «Ejemplo (WhatsApp): …»). Las comillas rectas no: son claves de JSON.
const CON_CIERRE = new RegExp(
  `(?:(?<=[“‘«\`])${PALABRA}[”’»\`]|${ANTES_DE_CLAVE}${PALABRA} \\([^()\\n]{1,30}\\)):(?=\\s|$)`,
  'giu',
);
// Sin espacio detrás («ejemplo:cobrar», «Ejemplo:¿cuánto?»): sólo si la palabra abre el texto o va después de un
// espacio, una comilla o un paréntesis.
const DOS_PUNTOS_PEGADOS = new RegExp(
  `(?<=^|[\\s"'\`>*~“‘«(])${NO_ES_CODIGO}${PALABRA}:(?=[\\p{L}\\p{N}¿¡(\\[—–\\p{Extended_Pictographic}])`,
  'giu',
);
// Una etiqueta HTML que se cierra justo ahí: su «>» no es el de un código.
const CIERRA_ETIQUETA = /<\/?[a-z][\w-]*(?:\s(?:[^<>"']|"[^"]*"|'[^']*')*)?\/?>$/i;
// Los nombres que valen detrás de «demo:» entre comillas: un evento, una clase o una llave. La lista es cerrada.
const NOMBRE_DE_CODIGO = /^(?:ready|change|flex|hidden|v\d+)["'`]/;
/** «demo:» y «example:» en minúscula también son nombres técnicos (eventos, clases, llaves, ternarios minificados). */
const esNombreTecnico = (s: string, m: RegExpMatchArray): boolean => {
  if (!/^(?:demo|example):$/.test(m[0])) return false;
  const antes = s.slice(Math.max(0, m.index! - 40), m.index);
  const despues = s.slice(m.index! + m[0].length, m.index! + m[0].length + 60);
  return (
    // Un texto que es sólo el nombre («"demo:ready"») o una clase detrás de otra («"sm:flex demo:hidden"»).
    ((/["'`]$/.test(antes) || /:[\w-]+ $/.test(antes)) && NOMBRE_DE_CODIGO.test(despues)) ||
    (/[\w$)\]]>$/.test(antes) && !CIERRA_ETIQUETA.test(s.slice(Math.max(0, m.index! - 2000), m.index)) && /^[\w$]{1,2}(?=[;,:)}\]]|$)/.test(despues)) ||
    /^(?:true|false|null)(?![\p{L}\p{N}_])/u.test(despues) ||
    /^[(\[\d]/.test(despues)
  );
};
// En un `.txt`, la palabra sola en su renglón también es un rótulo.
const RENGLON_SOLO = new RegExp(`^[\\s#*>-]*${PALABRA}[ \\t]*$`, 'gimu');
const CARGA_DE_LA_WEB_NUEVA = /(^|\/)_next\/.*\.js$|\.txt$/;
const NO_SON_PAGINAS = /(^|\/)(?:llms|robots|ai)\.txt$/;

const DEMOSTRACION = /(?<![\p{L}\p{N}_])(?:demostraci(?:ón|ones)|demonstra(?:ção|ções)|demonstrations?)(?![\p{L}\p{N}_])/giu;
// El estado contable, escrito así y en ningún otro caso. El tope es lo que hoy se publica: si sube, se decide.
const TERMINO_CONTABLE = 'Demonstração de Resultados';
const TOPE_CONTABLE = 16;

// El valor de texto «Demo», «Ejemplo» o «Example» a secas, con mayúscula. En minúscula es un nombre técnico (`"data-section":"demo"`).
const DEMO_SUELTO = /(["'])(?:Demos?|Ejemplos?|Exemplos?|Examples?)\\?\1/g;
/** Deshace los `\uXXXX`, `\u{X}`, `\xXX`, `\n`, `\t`, `\r`, `\f`, `\v` y `\b`, para que una palabra escapada, o pegada a un salto, no pase. */
const BLANCOS: Record<string, string> = { n: '\n', t: '\t', r: '\r', f: '\f', v: '\v', b: '\n' };
const sinEscapes = (s: string) =>
  s
    .replace(/\\+(?:u\{0*([0-9a-fA-F]{1,5})\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([ntrfvb]))/g, (_m, l, u, x, b) =>
      b ? BLANCOS[b] : String.fromCodePoint(parseInt(l ?? u ?? x, 16)),
    )
    .normalize('NFC');
/** El texto de un enlace (`?text=Hola%0AEjemplo%3A`). Una tira que no es UTF-8 queda como está. */
const sinPorcentajes = (s: string) =>
  s.replace(/(?:%[0-9a-fA-F]{2})+/g, (m) => {
    try {
      return decodeURIComponent(m);
    } catch {
      return m;
    }
  });
// El marcado de formato dentro de un texto («<b>Ejemplo</b>: …») no separa la palabra de sus dos puntos.
const MARCADO = /<\/(?:b|strong|i|em|u|span)>|<(?:b|strong|i|em|u|span)(?:\s[^<>]*)?>/gi;
/** Las «demostración» y sus formas en lo compilado, fuera del término contable. */
const enLoCompilado = (rel: string, s: string): string[] => {
  const limpio = sinEscapes(s).replaceAll(TERMINO_CONTABLE, ' ');
  return [...limpio.matchAll(DEMOSTRACION)].map(
    (m) => `${rel}: «${m[0]}» en lo compilado: «${limpio.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}»`,
  );
};

/**
 * Las palabras prohibidas metidas en una frase, en lo compilado. El texto se mira tres veces: como está, sin las
 * etiquetas de formato («<b>Ejemplo</b>: …») y con un espacio en su lugar («<b>Nuevo</b><span>Ejemplo: …»). Se suman
 * los aciertos.
 */
const enUnaFrase = (rel: string, s: string): string[] => {
  const plano = sinPorcentajes(sinEscapes(s));
  const aciertos = [plano, plano.replace(MARCADO, ''), plano.replace(MARCADO, ' ')].flatMap((vista) => {
    const limpio = sinCursiva(vista);
    return [
      ...limpio.matchAll(EN_FRASE),
      ...limpio.matchAll(CON_DOS_PUNTOS),
      ...limpio.matchAll(CON_CIERRE),
      ...[...limpio.matchAll(DOS_PUNTOS_PEGADOS)].filter((m) => !esNombreTecnico(limpio, m)),
    ].map((m) => `${rel}: «${limpio.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}»`);
  });
  return [...new Set(aciertos)];
};

/** Los valores de texto del JSON-LD de la página. Un bloque que no se puede leer se mira entero. */
const delJsonLd = (crudo: string): string[] => {
  const textos = (v: unknown): string[] =>
    typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(textos) : [];
  return [...crudo.matchAll(/<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].flatMap((m) => {
    try {
      return textos(JSON.parse(m[1]));
    } catch {
      return [m[1]];
    }
  });
};

// Los atributos que se leen o se muestran.
const ATRIBUTOS =
  /\s(aria-label|aria-placeholder|aria-description|aria-roledescription|aria-valuetext|title|alt|placeholder|label|data-placeholder|data-title|data-tooltip|data-label|value|content)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
// Una dirección: con esquema o barra al principio, o sin mayúsculas, espacios ni dos puntos («ejemplos/foto.png»).
const RUTA = /^(?:(?:[a-z][a-z+.-]*:\/\/|\.{0,2}\/)\S*|[^\s\p{Lu}:]+\/[^\s\p{Lu}:]*)$/u;
// Un correo o un dominio de muestra («you@example.com», «www.example.com», «com.example.app»).
// Sólo con una terminación de esta lista: «Ej.ejemplo» o «Ver.demos» no son dominios.
const TERMINACIONES = 'com|net|org|io|app|dev|ai|co|py|br|ar|mx|es|cl|bo|ec|pe|uy|us|cr|pt';
const CORREO_O_DOMINIO = new RegExp(`^(?:[\\w.%+-]+@)?(?:[\\p{L}\\p{N}-]+\\.)+(?:${TERMINACIONES})$`, 'u');

// El verbo con formato («Já <b>demos</b> baixa»): se le sacan las etiquetas para que no quede solo.
const VERBO_CON_FORMATO = new RegExp(`(?<=(?<!\\p{L})(?:${ANTES_VERBAL})\\s+)<(b|strong|i|em)>(demos)</\\1>(?=\\s+baixa(?!\\p{L}))`, 'giu');

/** El texto que se ve y el de los atributos de `ATRIBUTOS`, en trozos. */
const loQueSeLee = (crudo: string): string[] => {
  const html = crudo
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>/gi, (m) => (m === '<!-- -->' ? '' : ' '))
    .replace(VERBO_CON_FORMATO, '$2');
  // En un `datalist` lo que se ve es el `value`, aunque la opción tenga texto.
  const listas = [...html.matchAll(/<datalist\b[\s\S]*?(?:<\/datalist\s*>|$)/gi)].map((m) => [m.index, m.index + m[0].length]);
  const atributos: string[] = [];
  const texto = html.replace(/<[a-zA-Z/!](?:[^>"']|"[^"]*"|'[^']*')*>/g, (etiqueta, desde: number) => {
    const oculto = /\stype\s*=\s*["']?hidden\b/i.test(etiqueta);
    // En un botón, una casilla o una opción con texto propio y fuera de un `datalist`, el `value` en minúscula y de
    // una sola palabra es interno: no se ve.
    const opcionInterna =
      /^<option\b/i.test(etiqueta) &&
      /^\s*[^<\s]/.test(html.slice(desde + etiqueta.length)) &&
      !listas.some(([a, b]) => desde > a && desde < b);
    const interno = opcionInterna || /^<button\b|\stype\s*=\s*["']?(?:checkbox|radio)\b/i.test(etiqueta);
    for (const m of etiqueta.matchAll(ATRIBUTOS)) {
      const nombre = m[1].toLowerCase();
      const valor = m[2] ?? m[3] ?? m[4];
      if ((nombre === 'value' || nombre === 'content') && RUTA.test(valor)) continue;
      if ((nombre === 'value' || nombre === 'content' || nombre === 'placeholder') && CORREO_O_DOMINIO.test(valor)) continue;
      if (nombre === 'value' && (oculto || (interno && /^[a-z0-9_-]+$/.test(valor)))) continue;
      atributos.push(valor);
    }
    return '\n';
  });
  return [...texto.split('\n'), ...atributos].map((t) => sinCursiva(t).replace(/\s+/g, ' '));
};

if (!existsSync(DIST)) {
  console.error(`check-pie: no existe ${DIST}`);
  process.exit(1);
}

const archivos = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)]));
const paginas = (dir: string): string[] => archivos(dir).filter((f) => f.endsWith('.html'));

let conPie = 0;
const sinRedes: string[] = [];
const conFiscal: string[] = [];
const conCiudad: string[] = [];
const legalSinPie: string[] = [];
const sinLinea: string[] = [];
let conLinea = 0;
const deTesters: string[] = [];
for (const archivo of paginas(DIST)) {
  // Los <script> se quitan: las cargas de React repiten el texto del pie y no son el pie que se ve.
  const html = readFileSync(archivo, 'utf8').replace(/<script\b[\s\S]*?<\/script>|<!--(?! -->)[\s\S]*?-->/gi, ' ');
  const pies = html.match(/<footer\b[\s\S]*?<\/footer>/gi);
  const rel = relative(DIST, archivo).replaceAll('\\', '/');
  if (/(^|\/)testers\//i.test(rel)) deTesters.push(`${rel}: página de pruebas publicada`);

  const doc = rel.match(CON_LINEA);
  if (doc) {
    conLinea++;
    const idioma = idiomaDe(html);
    const [antes, enlace] = LINEA[idioma] ?? [];
    const destino = `${doc[1]}legal/privacy/`;
    // La línea cuenta sólo si está en el cuerpo, es decir antes del pie.
    const cuerpo = html.split(/<footer\b/i)[0];
    const linea = antes && new RegExp(`<p\\b[^>]*>\\s*${antes}\\s*<a\\b[^>]*\\shref="/${destino}"[^>]*>\\s*${enlace}\\s*</a>\\s*\\.\\s*</p>`);
    const archivoDestino = join(DIST, destino, 'index.html');
    if (!linea || !linea.test(cuerpo)) sinLinea.push(`${rel}: falta la línea con el enlace a /${destino} (${idioma || 'sin idioma'})`);
    else if (!existsSync(archivoDestino)) sinLinea.push(`${rel}: /${destino} no existe`);
    else if (idiomaDe(readFileSync(archivoDestino, 'utf8')) !== idioma) sinLinea.push(`${rel}: /${destino} está en otro idioma`);
  }

  if (!pies) {
    // Las redirecciones que escribe Astro (meta refresh) no son una página: no llevan pie.
    if (LEGAL.test(rel) && !/<meta\s+http-equiv="refresh"/i.test(html)) legalSinPie.push(`${rel}: página legal sin pie`);
    continue;
  }
  conPie++;
  const pie = pies.join(' ');
  const faltan = EXIGIDO.filter(([, re]) => !re.test(pie)).map(([nombre]) => nombre);
  if (faltan.length) sinRedes.push(`${rel}: el pie no trae ${faltan.join(', ')}`);
  const fiscal = pie.match(FISCAL);
  if (fiscal) conFiscal.push(`${rel}: el pie trae un número fiscal (${fiscal[0]})`);
  const ciudad = pie.match(CIUDAD);
  if (ciudad) conCiudad.push(`${rel}: el pie trae una ciudad (${ciudad[0]})`);
}

const conEjemplo: string[] = [];
let exceptuadas = 0;
let contables = 0;
let cargas = 0;
for (const archivo of archivos(DIST)) {
  const rel = relative(DIST, archivo).replaceAll('\\', '/');
  if (rel.endsWith('.html')) {
    const crudo = readFileSync(archivo, 'utf8');
    let trozos = loQueSeLee(crudo);
    for (const [, atributos, cuerpo] of crudo.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      // El JSON-LD se mira abajo por sus valores; acá sólo le falta la frase.
      if (!/application\/ld\+json/i.test(atributos)) conEjemplo.push(...enLoCompilado(rel, cuerpo));
      conEjemplo.push(...enUnaFrase(rel, cuerpo));
    }
    for (const t of [...trozos, ...delJsonLd(crudo)]) {
      const partes = t.normalize('NFC').split(TERMINO_CONTABLE);
      contables += partes.length - 1;
      for (const m of partes.join(' ').matchAll(DEMOSTRACION)) conEjemplo.push(`${rel}: «${m[0]}» en «${t.trim().slice(0, 100)}»`);
    }
    if (PAGINA_CON_EXCEPCION.test(rel)) {
      for (const frase of EXCEPCIONES) {
        const i = trozos.findIndex((t) => t.includes(frase));
        if (i < 0) continue;
        trozos[i] = trozos[i].replace(frase, ' ');
        exceptuadas++;
      }
    }
    for (const t of trozos) for (const m of t.matchAll(PROHIBIDA)) conEjemplo.push(`${rel}: «${m[0]}» en «${t.trim().slice(0, 100)}»`);
  } else if (/\.(?:js|txt)$/.test(rel)) {
    const s = readFileSync(archivo, 'utf8');
    conEjemplo.push(...enLoCompilado(rel, s));
    for (const m of s.matchAll(DEMO_SUELTO)) conEjemplo.push(`${rel}: «${m[0]}» como texto suelto`);
    conEjemplo.push(...enUnaFrase(rel, s));
    if (rel.endsWith('.txt')) for (const m of sinEscapes(s).matchAll(RENGLON_SOLO)) conEjemplo.push(`${rel}: «${m[0].trim()}» solo en su renglón`);
    if (CARGA_DE_LA_WEB_NUEVA.test(rel) && !NO_SON_PAGINAS.test(rel)) cargas++;
  }
}
// Una excepción que nadie usa sobra, y una lista más larga es una decisión: las dos cosas se dicen.
if (EXCEPCIONES.length !== 6) conEjemplo.push(`la lista de excepciones tiene ${EXCEPCIONES.length} frases y se fijó en 6`);
if (exceptuadas === 0 || cargas === 0) conEjemplo.push(`el control mira de menos: ${exceptuadas} excepciones usadas, ${cargas} cargas de la web nueva`);

if (contables > TOPE_CONTABLE) conEjemplo.push(`«${TERMINO_CONTABLE}» aparece ${contables} veces y el tope es ${TOPE_CONTABLE}`);

const listas = [conEjemplo, deTesters, sinRedes, conFiscal, conCiudad, legalSinPie, sinLinea];
if (conPie === 0 || conLinea < MINIMO_CON_LINEA || listas.some((l) => l.length)) {
  console.error(`\n🔴 check-pie: ${conEjemplo.length} con «demo», «ejemplo», «demostración» o sus formas en otro idioma · ${conPie} páginas con pie · ${deTesters.length} bajo testers/ · ${sinRedes.length} sin TikTok, X o © 2027 · ${conFiscal.length} con número fiscal · ${conCiudad.length} con ciudad · ${legalSinPie.length} legales sin pie · ${sinLinea.length} de ${conLinea} sin la línea de privacidad (mínimo ${MINIMO_CON_LINEA} páginas)\n`);
  for (const lista of listas) for (const e of lista.slice(0, 15)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-pie: ${conPie} páginas con pie · todas con TikTok, X y © 2027 · 0 con número fiscal · 0 con ciudad · 0 legales sin pie · 0 bajo testers/ · ${conLinea} con la línea de privacidad · 0 rótulos de ejemplo o demo · 0 «demostración» (${contables} de ${TOPE_CONTABLE} del término contable) (${exceptuadas} excepciones de prosa legal, ${cargas} cargas de la web nueva miradas)`);
