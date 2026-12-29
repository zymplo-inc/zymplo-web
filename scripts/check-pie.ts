/**
 * Candado del pie. Corre al final de `npm run build`, sobre el `dist/` que sale publicado.
 *
 * Toda página con `<footer` lleva en él TikTok, X y © 2027, y ningún número fiscal ni ciudad.
 * Toda página bajo `legal/` tiene pie.
 * Las páginas de cookies, data-deletion, delete-account, support y dmca, que no identifican a las empresas en el
 * cuerpo, llevan antes del pie la línea que lleva a la Política de privacidad de su idioma.
 * Ninguna página puede salir bajo `testers/`: las hojas de pruebas nombran personas y no van en la web pública.
 * Ninguna página dice `demo`, `ejemplo`, `exemplo` ni `example` (palabra entera) en el texto que se ve ni en
 * `aria-label`, `title` o `alt`; tampoco las frases que React pinta después (JS y `.txt` de la web nueva).
 * Uso: tsx scripts/check-pie.ts [carpeta]   (por defecto, dist)
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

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
const PROHIBIDA = /(?<![\p{L}\p{N}_])(?:demo|ejemplo|exemplo|example)(?![\p{L}\p{N}_])/giu;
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
const EN_FRASE = /(?:\p{L} (?:demo|ejemplo|exemplo|example)(?![\p{L}\p{N}_:-])|(?<![\p{L}\p{N}_.-])(?:demo|ejemplo|exemplo|example) \p{L})/giu;
// Un rótulo de una sola palabra: la cadena entera es la palabra. No cuenta la clave (`"demo":`), y en
// minúscula y sin puntuación sólo cuenta si va en una propiedad que se ve; lo demás es un nombre técnico.
const PALABRA_SOLA = /(["'`])\s*(demo|ejemplo|exemplo|example)\s*([:.!?…]*)\s*\1(?!\s*:)/giu;
const PROPIEDAD_VISIBLE = /(?<![\p{L}\p{N}_-])(?:label|title|children|aria-label|ariaLabel|alt|placeholder|text)["'`]?\s*:\s*\[?\s*$/u;
const rotulosSueltos = (s: string) => [...s.matchAll(PALABRA_SOLA)].filter((m) =>
  /^\p{Lu}/u.test(m[2]) || m[3] !== '' || PROPIEDAD_VISIBLE.test(s.slice(Math.max(0, m.index - 20), m.index)));
const CARGA_DE_LA_WEB_NUEVA = /(^|\/)_next\/.*\.js$|\.txt$/;
const NO_SON_PAGINAS = /(^|\/)(?:llms|robots|ai)\.txt$/;

/** El texto que se ve y el de `aria-label`, `title` y `alt`, en trozos. */
const loQueSeLee = (crudo: string): string[] => {
  const html = crudo.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>/gi, (m) => (m === '<!-- -->' ? '' : ' '));
  const atributos: string[] = [];
  const texto = html.replace(/<[a-zA-Z/!](?:[^>"']|"[^"]*"|'[^']*')*>/g, (etiqueta) => {
    for (const m of etiqueta.matchAll(/\s(?:aria-label|title|alt)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) atributos.push(m[1] ?? m[2] ?? m[3]);
    return '\n';
  });
  return [...texto.split('\n'), ...atributos].map((t) => t.replace(/\s+/g, ' '));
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
let cargas = 0;
for (const archivo of archivos(DIST)) {
  const rel = relative(DIST, archivo).replaceAll('\\', '/');
  if (rel.endsWith('.html')) {
    let trozos = loQueSeLee(readFileSync(archivo, 'utf8'));
    if (PAGINA_CON_EXCEPCION.test(rel)) {
      for (const frase of EXCEPCIONES) {
        const i = trozos.findIndex((t) => t.includes(frase));
        if (i < 0) continue;
        trozos[i] = trozos[i].replace(frase, ' ');
        exceptuadas++;
      }
    }
    for (const t of trozos) for (const m of t.matchAll(PROHIBIDA)) conEjemplo.push(`${rel}: «${m[0]}» en «${t.trim().slice(0, 100)}»`);
  } else if (CARGA_DE_LA_WEB_NUEVA.test(rel) && !NO_SON_PAGINAS.test(rel)) {
    cargas++;
    const s = readFileSync(archivo, 'utf8');
    for (const m of [...s.matchAll(EN_FRASE), ...rotulosSueltos(s)]) conEjemplo.push(`${rel}: «${s.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}»`);
  }
}
// Una excepción que nadie usa sobra, y una lista más larga es una decisión: las dos cosas se dicen.
if (EXCEPCIONES.length !== 6) conEjemplo.push(`la lista de excepciones tiene ${EXCEPCIONES.length} frases y se fijó en 6`);
if (exceptuadas === 0 || cargas === 0) conEjemplo.push(`el control mira de menos: ${exceptuadas} excepciones usadas, ${cargas} cargas de la web nueva`);

const listas = [conEjemplo, deTesters, sinRedes, conFiscal, conCiudad, legalSinPie, sinLinea];
if (conPie === 0 || conLinea < MINIMO_CON_LINEA || listas.some((l) => l.length)) {
  console.error(`\n🔴 check-pie: ${conEjemplo.length} con «demo», «ejemplo», «exemplo» o «example» · ${conPie} páginas con pie · ${deTesters.length} bajo testers/ · ${sinRedes.length} sin TikTok, X o © 2027 · ${conFiscal.length} con número fiscal · ${conCiudad.length} con ciudad · ${legalSinPie.length} legales sin pie · ${sinLinea.length} de ${conLinea} sin la línea de privacidad (mínimo ${MINIMO_CON_LINEA} páginas)\n`);
  for (const lista of listas) for (const e of lista.slice(0, 15)) console.error('  · ' + e);
  process.exit(1);
}
console.log(`✅ check-pie: ${conPie} páginas con pie · todas con TikTok, X y © 2027 · 0 con número fiscal · 0 con ciudad · 0 legales sin pie · 0 bajo testers/ · ${conLinea} con la línea de privacidad · 0 rótulos de ejemplo o demo (${exceptuadas} excepciones de prosa legal, ${cargas} cargas de la web nueva miradas)`);
