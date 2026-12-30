/**
 * Superpone la web nueva (carpeta `web-nueva/`, un export estático ya armado) sobre lo que Astro dejó en `dist/`.
 *
 * Corre al final de `npm run build`, igual en Cloudflare Pages y en el servidor del dominio principal: los dos arman
 * este repo por su cuenta, así que lo que este paso escribe sale en los dos.
 *
 * Qué pone y dónde
 *   - `web-nueva/` es la exportación común (tutea). `web-nueva/voseo/` es la misma web exportada en voseo: en Argentina,
 *     Paraguay y Uruguay el español sale de ahí, así que habla de vos ya en el HTML. pt y en salen de la común.
 *     En esas páginas en español, `og:image` y `twitter:image` piden la imagen en voseo de su país.
 *   - En la raíz (`zymplo.com`): español sin prefijo (`/`, `/zymplo/`…), portugués en `/pt/…`, inglés en `/en/…`.
 *   - En la carpeta de cada país (`/py/`, `/br/`…): la MISMA web completa. El proxy de los subdominios de país antepone
 *     la carpeta del país a todo lo que se pide (`py.zymplo.com/_next/x` → `/py/_next/x`), así que cada carpeta
 *     necesita la web entera, con sus archivos, para funcionar sola. Los archivos que no cambian (JS, CSS, imágenes,
 *     videos, fuentes) son enlaces duros a la copia de la raíz cuando el disco los admite: no ocupan lugar de más.
 *   - Portugal (`/pt/`) comparte carpeta con el portugués de la raíz. Ahí manda la raíz: `pt.zymplo.com/` es la portada
 *     en portugués y las páginas sin prefijo de ese subdominio también están en portugués.
 *   - Brasil y Estados Unidos hablan otro idioma (`locale` de countries.ts: pt-BR, en-US). Su portada y sus páginas SIN prefijo
 *     (`br.zymplo.com/`, `/zymplo/`, `/zybiz/`…) salen del árbol de SU idioma del export (`pt/…`, `en/…`) y no del español: quien
 *     no ejecuta JavaScript (vista previa de WhatsApp, Facebook o X, buscadores sin render) tiene que ver portugués en `br.` e
 *     inglés en `us.`, con su `lang`, título, descripción, `og:locale` y `og:image`. Su idioma va SIN prefijo:
 *     `br.zymplo.com/` y `br.zymplo.com/zycall/` son la dirección propia (como hoy en Astro); `br.zymplo.com/pt/…` es otra puerta
 *     a lo mismo y declara la sin prefijo como canónica.
 *     El español de esos dos países vive en `/es/…` del MISMO anfitrión (`br.zymplo.com/es/zymplo/`, `us.zymplo.com/es/`): se copia
 *     el árbol `es/` del export a `{br,us}/es/…` (las 6 páginas con sus `.txt`; el resto, enlaces duros a la raíz) y cada página
 *     declara su propia dirección como canónica y `og:url`. Por eso `es-BR` y `es-US` entran al grupo de alternates (44 con los 14
 *     países). Sus enlaces internos siguen siendo los del export (sin prefijo, que en `br.`/`us.` es otro idioma): quien los lleva a
 *     `/es/…` es el guion del anfitrión (`web-nueva-anfitrion.ts`) al tocar, sin redirigir nunca. Límite: un buscador sin render
 *     ve en esas páginas los `href` del export. Ni la portada ni las páginas en español de `br.`/`us.` conservan la identidad de
 *     Astro (esa es de la portada del país, en su idioma): llevan la identidad del español del export, como las de la raíz.
 *   - La portada de cada país conserva lo que Astro tiene HOY en `dist/{cc}/index.html`: `<html lang>` regional (es-MX, pt-BR…),
 *     título, descripción, `og:title`, `og:description`, `og:locale` y los `twitter:` que repiten el título y la descripción. Se
 *     leen antes de reemplazar la portada y se escriben en los mismos tres lugares que la canónica (etiqueta del HTML, carga de
 *     React dentro del HTML y `.txt`). Si el título o la descripción de Astro traen una promesa vedada (nota fiscal, gratis,
 *     «para siempre», «sin tarjeta», cifras), no se copian: la portada queda con el texto de su idioma y el paso lo nombra.
 *     Portugal no tiene portada propia (su carpeta es el portugués del dominio principal): conserva el título de la raíz en portugués.
 *
 * Qué dirección declara cada página (canónica, og:url y grupo de idiomas/países)
 *   El export de Next declara todo contra `https://zymplo.com/…`, también las copias de país. Publicado así, las 14 portadas
 *   de país le dirían a Google «soy un duplicado de zymplo.com» y perderían su grupo de países. Por eso este paso reescribe,
 *   para cada página X (6 rutas) en cada idioma L (es, pt, en) y en cada anfitrión h:
 *     - La canónica y el `og:url` son los del propio anfitrión: URL(h, L, X) = `https://{h}/` + prefijo(L) + X, con
 *       prefijo `""`, `pt/`, `en/`. En la raíz h = `zymplo.com`; en un país h = `{cc}.zymplo.com`.
 *     - El grupo `<link rel="alternate" hreflang>` es el MISMO en todas las variantes de X: `es`, `pt`, `en` del dominio
 *       principal (el export traía `pt-BR`: se pasa a `pt`), por cada país cc ≠ pt `es-CC`, `pt-CC`, `en-CC` hacia
 *       URL(cc, L, X), el locale de Portugal (`pt-PT`) hacia el portugués del dominio principal, y `x-default` hacia
 *       URL(principal, es, X). Con los 14 países de `countries.ts`: 3 + 13×3 + 1 + 1 = 44 (hasta el 21-dic `es-BR` y `es-US`
 *       quedaban afuera porque no había página en español en esos países: eran 42). Incluye los 14 locales de `countries.ts` +
 *       `x-default`, que es lo que `check-seo.ts` exige a las portadas de Astro (ese candado corre ANTES y no ve las páginas nuevas).
 *     - En Brasil y Estados Unidos la página SIN prefijo es la del idioma del país y declara la dirección de ese idioma sin prefijo
 *       (`br.zymplo.com/zycall/` → canónica `https://br.zymplo.com/zycall/`; `br.zymplo.com/pt/zycall/` también declara esa) y su
 *       español está bajo `es/` (`br.zymplo.com/es/zycall/` → canónica `https://br.zymplo.com/es/zycall/`).
 *   Portugal NO entra al grupo y sus archivos NO se reescriben: `dist/pt/` ya es el portugués del dominio principal (los
 *   mismos archivos, enlazados), así que ahí manda la raíz y la canónica sigue siendo `https://zymplo.com/pt/…` (y
 *   `https://zymplo.com/en/…` para `dist/pt/en/`). Reescribirlos con la dirección de `pt.zymplo.com` cambiaría también el
 *   portugués del dominio principal, que es el mismo archivo.
 *
 *   La trampa de React: la misma canónica, los mismos alternates y el `og:url` también viajan DENTRO de la carga de React
 *   (`self.__next_f.push([1,"…"])` en el HTML y los `.txt` de cada página: `index.txt`, `__next._full.txt` y
 *   `__next.$d$lang…__PAGE__.txt`). Si sólo se cambia la etiqueta del HTML, al hidratar React busca en el <head> la que
 *   dice su carga, no la encuentra y agrega la vieja (duplicada) o repone el valor viejo. Por eso las cuatro etiquetas que
 *   React conoce (canónica + `es|pt|en|x-default` en la raíz, `es-CC|pt-CC|en-CC|x-default` en un país) y el `og:url` se
 *   reescriben igual en los tres lugares: etiqueta del HTML, carga dentro del HTML y `.txt` de esa página. El resto
 *   de los alternates del grupo va sólo como etiquetas estáticas del HTML. Cada cambio exige encontrar EXACTAMENTE una vez lo que
 *   espera: si el export cambia de forma, este paso termina con error y no publica. Tampoco toca nada que caiga dentro de
 *   una fila de texto con largo declarado (`T<hex>,`) de la carga: lo detecta y termina con error.
 *   Sólo los HTML y `.txt` de página pasan a ser archivos propios de cada país; todo lo demás sigue siendo enlace duro.
 *
 * Qué NO toca
 *   Todo lo que Astro armó queda igual, salvo las portadas (`/index.html` y la de cada país) y el mapa del sitio. El mapa conserva
 *   las portadas de los 13 países con dirección propia (`https://{cc}.zymplo.com/`) y suma las 18 páginas nuevas; sólo sale la de
 *   Portugal (`https://pt.zymplo.com/`), que declara `https://zymplo.com/pt/`, ya listada. Si un
 *   archivo de la web nueva cae sobre otro de Astro que no está en esa lista, este paso termina con error y no publica.
 *   Para poder demostrarlo deja `.web-nueva-manifiesto.json` (fuera de `dist/`) con la huella de cada archivo de Astro
 *   antes de superponer; `scripts/check-web-nueva.ts` vuelve a medir y compara.
 *
 * Cómo se actualiza la web nueva: se reemplaza la carpeta `web-nueva/` por un export nuevo, armado con
 * `EXPORTAR=1 NEXT_PUBLIC_BASE= NEXT_PUBLIC_SITIO=https://zymplo.com`.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { COUNTRY_SLUGS, WA_NUMBER, WA_NUMBER_BR, getCountry } from '../src/data/countries';
import { GUION_DEL_ANFITRION, MARCA_DEL_GUION } from './web-nueva-anfitrion';
import { PAISES_DE_VOS } from './voseo-de-las-paginas';
import { ARCHIVO as VISTA_PREVIA, PRODUCTOS, archivoDe, conVistaPrevia, generar } from './vista-previa';

const RAIZ = process.cwd();
const ORIGEN = join(RAIZ, 'web-nueva');
/** La segunda exportación, en voseo: sólo su árbol `es/` y los archivos de `_next/` que la común no trae. */
const ORIGEN_VOS = join(ORIGEN, 'voseo');
const DIST = join(RAIZ, 'dist');
const MANIFIESTO = join(RAIZ, '.web-nueva-manifiesto.json');

/** Qué hace este paso con cada entrada de primer nivel del export. Una que no esté acá es un error: no se adivina. */
const PRIMER_NIVEL: Record<string, 'sin-prefijo' | 'igual' | 'no-va'> = {
  es: 'sin-prefijo',
  // La exportación en voseo entra aparte (paso 2a): su `_next/` se suma a la común y su `es/` va sólo a los países de vos.
  voseo: 'no-va',
  pt: 'igual',
  en: 'igual',
  _next: 'igual',
  media: 'igual',
  productos: 'igual',
  'icon.svg': 'igual',
  'apple-touch-icon.png': 'igual',
  // El mapa y robots.txt son los de Astro: el mapa se completa más abajo. El 404 del export (carpeta `404/` y `_not-found/`) no va; su `404.html` entra aparte (paso 3b).
  '404': 'no-va',
  '404.html': 'no-va',
  '_not-found': 'no-va',
  'sitemap.xml': 'no-va',
  // Los datos de las páginas de rubro: los lee `generar-rubros.ts` desde `web-nueva/`; no se publican.
  'rubros.json': 'no-va',
  'robots.txt': 'no-va',
};

/** Archivos de Astro que la web nueva reemplaza a propósito (rutas dentro de `dist/`). */
const REEMPLAZA = new Set<string>(['index.html', ...COUNTRY_SLUGS.map((s) => `${s}/index.html`)]);
// (`404.html` también se reemplaza, pero aparte: paso 3b, porque no es una página con dirección que reescribir.)
/** Archivos que ya están en `dist/` y se dejan como están (el de Astro es el mismo ícono). */
const SE_DEJA = new Set<string>(['apple-touch-icon.png']);

const aPosix = (p: string) => p.split(sep).join('/');
const huella = (ruta: string) => createHash('sha256').update(readFileSync(ruta)).digest('hex');

function recorrer(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const p = join(dir, nombre);
    return statSync(p).isDirectory() ? recorrer(p) : [p];
  });
}

function fallar(mensaje: string): never {
  console.error(`❌ superponer-web-nueva: ${mensaje}`);
  process.exit(1);
}

// ─── Direcciones: canónica, og:url y grupo de alternates ────────────────────────────────────────────────────────────

const SITIO = 'https://zymplo.com';
const IDIOMAS = ['es', 'pt', 'en'] as const;
type Idioma = (typeof IDIOMAS)[number];
const PREFIJO: Record<Idioma, string> = { es: '', pt: 'pt/', en: 'en/' };
/** Los países que entran al grupo de idiomas/países. Portugal no: su carpeta es el portugués del dominio principal. */
const PAISES_DEL_GRUPO = COUNTRY_SLUGS.filter((s) => s !== 'pt');
/**
 * País → su idioma, sólo para los que NO hablan español (`locale` de countries.ts: br → pt, us → en, pt → pt). En esos países la
 * portada y las páginas SIN prefijo salen del export en SU idioma (no del español): para quien no ejecuta JavaScript (vista previa
 * de WhatsApp, Facebook o X, buscadores sin render) `br.zymplo.com/` tiene que ser portugués y `us.zymplo.com/` inglés.
 */
const IDIOMA_PROPIO: Record<string, Idioma> = {};
for (const s of COUNTRY_SLUGS) {
  const idioma = getCountry(s)!.locale.slice(0, 2);
  if (idioma === 'pt' || idioma === 'en') IDIOMA_PROPIO[s] = idioma;
}
/** Portugal (`locale` de countries.ts: pt-PT) no tiene archivos propios, pero su código sí se declara: apunta al portugués del dominio principal. */
const LOCALE_DE_PORTUGAL = getCountry('pt')!.locale;
/** Cada país del grupo tiene los tres idiomas (desde el 21-dic también br y us: su español está bajo `es/`). */
const ALTERNATES_ESPERADOS = 3 + PAISES_DEL_GRUPO.length * IDIOMAS.length + 1 + 1;

/** `pais` = '' es el dominio principal. `x` = '' (la portada) o 'zycall/'. */
const anfitrion = (pais: string) => (pais ? `https://${pais}.zymplo.com` : SITIO);
/**
 * En el anfitrión de un país con idioma propio (br: pt, us: en) ese idioma va SIN prefijo: `br.zymplo.com/` y `br.zymplo.com/zycall/` son la
 * dirección propia; `/pt/…` es otra puerta a lo mismo. Ahí el español NO puede ir sin prefijo (es otro idioma): va en `es/`.
 */
const prefijoDe = (pais: string, idioma: Idioma) => {
  const propio = pais && pais !== 'pt' ? IDIOMA_PROPIO[pais] : undefined;
  if (!propio) return PREFIJO[idioma];
  return idioma === propio ? '' : idioma === 'es' ? 'es/' : PREFIJO[idioma];
};
const urlDe = (pais: string, idioma: Idioma, x: string) => `${anfitrion(pais)}/${prefijoDe(pais, idioma)}${x}`;

type Alternate = { codigo: string; href: string };

/**
 * La dirección que declaran `es` y `x-default`. En la portada, `https://zymplo.com/` responde 302 (reparte a cada persona a su país): un
 * enlace de idioma que apunta a una redirección no le sirve al buscador. Ahí van a la portada en español de un país que responde 200
 * (Paraguay, `py.zymplo.com`). En los productos, `zymplo.com/<producto>/` ya es una página en español, y se queda.
 */
const esDeLaPagina = (x: string) => (x === '' ? 'https://py.zymplo.com/' : urlDe('', 'es', x));

/** El grupo completo de la página `x`: igual para todas sus variantes (anfitrión e idioma). */
function grupoDe(x: string): Alternate[] {
  const grupo: Alternate[] = [
    ...IDIOMAS.map((i) => ({ codigo: i, href: i === 'es' ? esDeLaPagina(x) : urlDe('', i, x) })),
    ...PAISES_DEL_GRUPO.flatMap((cc) => IDIOMAS.map((i) => ({ codigo: `${i}-${cc.toUpperCase()}`, href: urlDe(cc, i, x) }))),
    { codigo: LOCALE_DE_PORTUGAL, href: urlDe('', 'pt', x) },
    { codigo: 'x-default', href: esDeLaPagina(x) },
  ];
  if (grupo.length !== ALTERNATES_ESPERADOS || new Set(grupo.map((a) => a.codigo)).size !== grupo.length) fallar(`el grupo de alternates de «${x}» no da ${ALTERNATES_ESPERADOS} códigos distintos`);
  return grupo;
}

/** Los cuatro alternates que React conoce de la página de un anfitrión, en el orden de su carga. */
function deReact(grupo: Alternate[], pais: string): Alternate[] {
  const cc = pais.toUpperCase();
  const codigos = pais ? [...IDIOMAS.map((i) => `${i}-${cc}`), 'x-default'] : ['es', 'pt', 'en', 'x-default'];
  return codigos.map((c) => grupo.find((a) => a.codigo === c) ?? fallar(`el grupo no trae «${c}»`));
}

/** Lo que el export de Next trae hoy (todo contra el dominio principal, `pt-BR` en vez de `pt`). */
function delExport(idioma: Idioma, x: string) {
  return {
    canonica: urlDe('', idioma, x),
    alternates: [
      { codigo: 'es', href: urlDe('', 'es', x) },
      { codigo: 'pt-BR', href: urlDe('', 'pt', x) },
      { codigo: 'en', href: urlDe('', 'en', x) },
      { codigo: 'x-default', href: urlDe('', 'es', x) },
    ] as Alternate[],
  };
}

// ─── La identidad de la portada de cada país (lang, título, descripción, og:locale) ────────────────────────────────────

/** Lo que dice una página de sí misma: el idioma del <html>, el título, la descripción y el `og:locale` (el `lang` no viaja en todos los `.txt`). */
type Identidad = { lang?: string; titulo: string; descripcion: string; locale: string };
/** Promesas que ninguna portada puede hacer (nota fiscal, gratis para siempre, sin tarjeta, cifras de usuarios): si una de Astro la trae, no se copia. */
const PROMESA_VEDADA = /nota\s+fiscal|nota-fiscal|gr[aá]t(?:is|uit)|free\s+forever|para\s+siempre|para\s+sempre|sin\s+tarjeta|sem\s+cart[aã]o|no\s+credit\s+card|\d{2,}/i;
const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'" };
/** Lo que Astro escribió dentro de un atributo o un <title>, ya sin escapar. Una entidad que no conozca es un error: no se adivina. */
function desescapar(texto: string, de: string): string {
  const limpio = texto.replace(/&(#?[a-z0-9]+);/gi, (_, e: string) => ENTIDADES[e.toLowerCase()] ?? fallar(`${de}: la entidad &${e}; no se sabe escribir`));
  if (/[&<>"\\\u0000-\u001f\u2028\u2029]/.test(limpio)) fallar(`${de}: el texto «${limpio.slice(0, 60)}» trae un carácter que este paso no sabe escribir en las tres formas (HTML, carga dentro del HTML y .txt)`);
  return limpio;
}
/** Un texto como lo escribe Next dentro de un atributo del HTML. */
const escHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const J = (t: string) => JSON.stringify(t);

/** Los trozos de la carga de React (sin escapar) que dicen la identidad. `lang` sólo en las cargas que traen el <html>. */
function jsonDeIdentidad(i: Identidad): Record<string, string> {
  return {
    titulo: `["$","title","0",{"children":${J(i.titulo)}}]`,
    descripcion: `{"name":"description","content":${J(i.descripcion)}}`,
    ogTitulo: `{"property":"og:title","content":${J(i.titulo)}}`,
    ogDescripcion: `{"property":"og:description","content":${J(i.descripcion)}}`,
    locale: `{"property":"og:locale","content":${J(i.locale)}}`,
    twTitulo: `{"name":"twitter:title","content":${J(i.titulo)}}`,
    twDescripcion: `{"name":"twitter:description","content":${J(i.descripcion)}}`,
    ...(i.lang === undefined ? {} : { lang: `["$","html",null,{"lang":${J(i.lang)},"suppressHydrationWarning"` }),
  };
}
/** Las etiquetas del HTML tal como las escribe Next. */
function htmlDeIdentidad(i: Identidad): Record<string, string> {
  return {
    titulo: `<title>${escHtml(i.titulo)}</title>`,
    descripcion: `<meta name="description" content="${escHtml(i.descripcion)}"/>`,
    ogTitulo: `<meta property="og:title" content="${escHtml(i.titulo)}"/>`,
    ogDescripcion: `<meta property="og:description" content="${escHtml(i.descripcion)}"/>`,
    locale: `<meta property="og:locale" content="${escHtml(i.locale)}"/>`,
    twTitulo: `<meta name="twitter:title" content="${escHtml(i.titulo)}"/>`,
    twDescripcion: `<meta name="twitter:description" content="${escHtml(i.descripcion)}"/>`,
    ...(i.lang === undefined ? {} : { lang: `<html lang="${escHtml(i.lang)}"` }),
  };
}
/** La identidad que dice una carga de React ya sin escapar. Cada pieza debe estar exactamente una vez (el `lang`, una o ninguna). */
function identidadDeLaCarga(flujo: string, de: string): Identidad {
  const una = (re: RegExp, nombre: string, opcional = false): string | undefined => {
    const m = [...flujo.matchAll(re)];
    if (m.length === 0 && opcional) return undefined;
    if (m.length !== 1) fallar(`${de}: la carga de React trae ${m.length} veces ${nombre} (se espera 1)`);
    return JSON.parse(m[0][1]) as string;
  };
  const cadena = String.raw`("(?:[^"\\]|\\.)*")`;
  return {
    lang: una(new RegExp(String.raw`\["\$","html",null,\{"lang":${cadena},"suppressHydrationWarning"`, 'g'), 'el lang del <html>', true),
    titulo: una(new RegExp(String.raw`\["\$","title","0",\{"children":${cadena}\}\]`, 'g'), 'el título') as string,
    descripcion: una(new RegExp(String.raw`\{"name":"description","content":${cadena}\}`, 'g'), 'la descripción') as string,
    locale: una(new RegExp(String.raw`\{"property":"og:locale","content":${cadena}\}`, 'g'), 'el og:locale') as string,
  };
}

/** Lo que Astro tiene hoy en la portada de un país: es lo que se conserva. */
type PortadaDeAstro = Identidad & { lang: string; omitida?: string };
function leerPortadaDeAstro(slug: string, html: string): PortadaDeAstro {
  const de = `dist/${slug}/index.html (Astro)`;
  const cabeza = html.slice(0, html.indexOf('</head>'));
  const unica = (re: RegExp, nombre: string): string => {
    const m = [...cabeza.matchAll(re)];
    if (m.length !== 1) fallar(`${de}: trae ${m.length} veces ${nombre} (se espera 1)`);
    return desescapar(m[0][1], `${de} · ${nombre}`);
  };
  const meta = (atributo: string, nombre: string) => unica(new RegExp(`<meta ${atributo}="${nombre}" content="([^"]*)"\\s*/?>`, 'g'), nombre);
  const titulo = unica(/<title>([^<]*)<\/title>/g, 'el título');
  const descripcion = meta('name', 'description');
  for (const [nombre, valor, esperado] of [
    ['og:title', meta('property', 'og:title'), titulo],
    ['og:description', meta('property', 'og:description'), descripcion],
    ['twitter:title', meta('name', 'twitter:title'), titulo],
    ['twitter:description', meta('name', 'twitter:description'), descripcion],
  ] as const)
    if (valor !== esperado) fallar(`${de}: ${nombre} no es igual a ${nombre.endsWith('title') ? 'el título' : 'la descripción'}: no se sabe cuál conservar`);
  const portada: PortadaDeAstro = { lang: unica(/<html\b[^>]*\slang="([^"]*)"/g, 'el lang del <html>'), titulo, descripcion, locale: meta('property', 'og:locale') };
  const vedada = PROMESA_VEDADA.exec(`${titulo} ${descripcion}`);
  if (vedada) portada.omitida = vedada[0];
  return portada;
}

// Las etiquetas del HTML tal como las escribe Next, y los mismos objetos dentro de la carga de React.
const etiquetaCanonica = (href: string) => `<link rel="canonical" href="${href}"/>`;
const etiquetaAlternate = (a: Alternate) => `<link rel="alternate" hrefLang="${a.codigo}" href="${a.href}"/>`;
const etiquetaOg = (href: string) => `<meta property="og:url" content="${href}"/>`;
const jsonAlternate = (indice: number, a: Alternate) => `["$","link","${indice}",{"rel":"alternate","hrefLang":"${a.codigo}","href":"${a.href}"}]`;
/** De la canónica al último alternate de React: `{"rel":"canonical",…}],["$","link","4",…],…,["$","link","7",…]`. */
const jsonBloque = (canonica: string, alternates: Alternate[]) =>
  `{"rel":"canonical","href":"${canonica}"}],${alternates.map((a, i) => jsonAlternate(4 + i, a)).join(',')}`;
const jsonOg = (href: string) => `{"property":"og:url","content":"${href}"}`;
/** La misma cadena como va escrita dentro de un `"…"` del HTML (las comillas escapadas). */
const escapada = (json: string) => JSON.stringify(json).slice(1, -1);

/** Cambia `viejo` por `nuevo` exigiendo que `viejo` aparezca EXACTAMENTE una vez. No usa `replace` (el `$` de la carga). */
function cambiarUna(texto: string, viejo: string, nuevo: string, donde: string): string {
  const i = texto.indexOf(viejo);
  if (i < 0) fallar(`${donde}: no encuentro lo que espero (el export cambió de forma): ${viejo.slice(0, 90)}…`);
  if (texto.indexOf(viejo, i + 1) >= 0) fallar(`${donde}: lo que espero aparece más de una vez: ${viejo.slice(0, 90)}…`);
  return texto.slice(0, i) + nuevo + texto.slice(i + viejo.length);
}

// ─── La carga de React: filas, y qué cae dentro de una fila de texto con largo declarado ────────────────────────────

type Fila = { id: string; tipo: 'J' | 'T'; ini: number; fin: number; datos: number };
const ES_HEX = (b: number) => (b >= 0x30 && b <= 0x39) || (b >= 0x61 && b <= 0x66);
/** Primer carácter de las filas que declaran su largo en bytes (`T` texto y los arreglos binarios de React). */
const CON_LARGO = new Set('TAOoUSsLlGgMmVB'.split('').map((c) => c.charCodeAt(0)));

/** Parte una carga de React en filas: `id:payload\n`, o `id:T<hex>,<hex bytes>` sin salto de línea. Termina con error si no entiende. */
function filasDe(buf: Buffer, de: string): Fila[] {
  const filas: Fila[] = [];
  let i = 0;
  while (i < buf.length) {
    let j = i;
    while (j < buf.length && ES_HEX(buf[j])) j++;
    if (buf[j] !== 0x3a) fallar(`${de}: la carga de React tiene una fila ilegible en el byte ${i}`);
    const id = buf.toString('latin1', i, j);
    j++;
    let k = j + 1;
    while (CON_LARGO.has(buf[j]) && k < buf.length && ES_HEX(buf[k])) k++;
    if (CON_LARGO.has(buf[j]) && buf[k] === 0x2c && k > j + 1) {
      const fin = k + 1 + parseInt(buf.toString('latin1', j + 1, k), 16);
      if (buf[j] !== 0x54 || fin > buf.length) fallar(`${de}: la fila «${id}» declara un largo que este paso no sabe medir`);
      filas.push({ id, tipo: 'T', ini: i, fin, datos: k + 1 });
      i = fin;
    } else {
      const salto = buf.indexOf(0x0a, j);
      const fin = salto < 0 ? buf.length : salto + 1;
      filas.push({ id, tipo: 'J', ini: i, fin, datos: j });
      i = fin;
    }
  }
  return filas;
}

/** La carga de React que viaja dentro del HTML: lo que dicen los `self.__next_f.push([1,"…"])` puestos uno detrás de otro. */
function flujoDelHtml(html: string): Buffer {
  let flujo = '';
  for (const m of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)) {
    const empuje = JSON.parse(m[1]) as [number, string?];
    if (empuje[0] === 1 && typeof empuje[1] === 'string') flujo += empuje[1];
  }
  return Buffer.from(flujo, 'utf8');
}

/** Que cada cadena a cambiar aparezca una vez en la carga y que esa fila NO sea de texto con largo declarado. */
function comprobarFilas(flujo: Buffer, cadenas: string[], de: string): void {
  const filas = filasDe(flujo, de);
  for (const cadena of cadenas) {
    const aguja = Buffer.from(cadena, 'utf8');
    const i = flujo.indexOf(aguja);
    if (i < 0) fallar(`${de}: la carga de React no trae lo que espero: ${cadena.slice(0, 90)}…`);
    if (flujo.indexOf(aguja, i + 1) >= 0) fallar(`${de}: la carga de React trae más de una vez: ${cadena.slice(0, 90)}…`);
    const fila = filas.find((f) => f.ini <= i && i < f.fin);
    if (!fila || fila.tipo !== 'J') fallar(`${de}: «${cadena.slice(0, 60)}…» cae dentro de una fila de texto con largo declarado (T<hex>,) de la carga de React. No se toca a ciegas: hay que cambiar también su largo.`);
  }
}

/** La forma de una carga: qué filas trae y, de las de texto con largo declarado, su contenido. Al reescribir NO debe cambiar. */
function formaDe(flujo: Buffer, de: string): string {
  const filas = filasDe(flujo, de);
  const textos = filas.filter((f) => f.tipo === 'T').map((f) => createHash('sha256').update(flujo.subarray(f.ini, f.fin)).digest('hex'));
  return `${filas.map((f) => `${f.id}${f.tipo}`).join(',')}|${textos.join(',')}`;
}

// ─── Las páginas del export ─────────────────────────────────────────────────────────────────────────────────────────

/** Una pieza del export que declara su dirección: el HTML de una página o uno de sus `.txt` de React. */
type Pagina = { idioma: Idioma; x: string; texto: string; esHtml: boolean; forma: string; identidad?: Identidad };

/** Idioma y ruta de la página que dice un archivo, visto desde la raíz de un sitio (`pt/zycall/index.html` → pt, `zycall/`). */
function ubicar(destino: string): { idioma: Idioma; x: string } {
  const carpetas = destino.split('/').slice(0, -1);
  const idioma: Idioma = carpetas[0] === 'pt' ? 'pt' : carpetas[0] === 'en' ? 'en' : 'es';
  const resto = idioma === 'es' ? carpetas : carpetas.slice(1);
  return { idioma, x: resto.length ? `${resto.join('/')}/` : '' };
}

/** Lo que reemplaza cada archivo de página, en el HTML (tres etiquetas + dos trozos de la carga) o en un `.txt` (los dos trozos). */
function cambiosDe(pg: Pagina, pais: string) {
  const grupo = grupoDe(pg.x);
  const viejo = delExport(pg.idioma, pg.x);
  const canonica = urlDe(pais, pg.idioma, pg.x);
  return {
    grupo,
    canonica,
    viejo,
    bloqueViejo: jsonBloque(viejo.canonica, viejo.alternates),
    bloqueNuevo: jsonBloque(canonica, deReact(grupo, pais)),
    ogViejo: jsonOg(viejo.canonica),
    ogNuevo: jsonOg(canonica),
  };
}

/** Las cadenas de la carga de React que se cambian: sirven para comprobar que no caen dentro de una fila de largo declarado. */
function cadenasDeLaCarga(pg: Pagina): string[] {
  const c = cambiosDe(pg, '');
  return [c.bloqueViejo, c.ogViejo, ...(pg.identidad ? Object.values(jsonDeIdentidad(pg.identidad)) : [])];
}

/**
 * En los países de vos, `og:image` y `twitter:image` piden la imagen en voseo de SU país (`ar.zymplo.com/…`, que sirve
 * `dist/ar/…`). La dirección que trae la exportación (`zymplo.com/es/…`) es la de la imagen común, que tutea.
 */
function conImagenDelPais(t: string, pg: Pagina, pais: string, de: string): string {
  for (const [atributo, nombre, archivo] of [['property', 'og:image', 'opengraph-image'], ['name', 'twitter:image', 'twitter-image']]) {
    const base = `${SITIO}/es/${pg.x}${archivo}?`;
    const vistas = new Set([...pg.texto.matchAll(new RegExp(`${base.replace(/[.?]/g, '\\$&')}[\\w-]+`, 'g'))].map((m) => m[0]));
    if (vistas.size !== 1) fallar(`${de}: trae ${vistas.size} direcciones de ${nombre} (se espera 1)`);
    const [comun] = vistas;
    const delPais = comun.replace(`${SITIO}/es/`, `${anfitrion(pais)}/`);
    const json = (href: string) => `{"${atributo}":"${nombre}","content":"${href}"}`;
    if (pg.esHtml) {
      const etiqueta = (href: string) => `<meta ${atributo}="${nombre}" content="${href}"/>`;
      t = cambiarUna(t, etiqueta(comun), etiqueta(delPais), `${de} · etiqueta ${nombre}`);
      t = cambiarUna(t, escapada(json(comun)), escapada(json(delPais)), `${de} · carga de React (${nombre})`);
    } else t = cambiarUna(t, json(comun), json(delPais), `${de} · carga de React (${nombre})`);
  }
  return t;
}

/** El texto de la página tal como queda en el anfitrión `pais` ('' = el dominio principal). `de` = para los mensajes. */
function reescribir(pg: Pagina, pais: string, de: string, nueva?: Identidad): string {
  const c = cambiosDe(pg, pais);
  let t = pg.texto;
  if (pg.esHtml) {
    t = cambiarUna(t, etiquetaCanonica(c.viejo.canonica), etiquetaCanonica(c.canonica), `${de} · etiqueta canonical`);
    t = cambiarUna(t, c.viejo.alternates.map(etiquetaAlternate).join(''), c.grupo.map(etiquetaAlternate).join(''), `${de} · etiquetas alternate`);
    t = cambiarUna(t, etiquetaOg(c.viejo.canonica), etiquetaOg(c.canonica), `${de} · etiqueta og:url`);
    t = cambiarUna(t, escapada(c.bloqueViejo), escapada(c.bloqueNuevo), `${de} · carga de React (canonical y alternates)`);
    t = cambiarUna(t, escapada(c.ogViejo), escapada(c.ogNuevo), `${de} · carga de React (og:url)`);
  } else {
    t = cambiarUna(t, c.bloqueViejo, c.bloqueNuevo, `${de} · carga de React (canonical y alternates)`);
    t = cambiarUna(t, c.ogViejo, c.ogNuevo, `${de} · carga de React (og:url)`);
  }
  const deVos = PAISES_DE_VOS.includes(pais) && pg.idioma === 'es';
  if (deVos) t = conImagenDelPais(t, pg, pais, de);
  // En las páginas de producto, `og:image` y `twitter:image` son la imagen que se lee achicada (scripts/vista-previa.ts), no la de la exportación.
  t = conVistaPrevia(t, deVos ? 'voseo/es' : pg.idioma, pg.x);
  // La portada de un país conserva lo que Astro tenía: idioma regional, título, descripción y og:locale, en los mismos tres lugares.
  if (nueva && pg.identidad) {
    const viejaHtml = htmlDeIdentidad(pg.identidad);
    const nuevaHtml = htmlDeIdentidad({ ...nueva, lang: nueva.lang ?? pg.identidad.lang });
    const viejaJson = jsonDeIdentidad(pg.identidad);
    const nuevaJson = jsonDeIdentidad({ ...nueva, lang: pg.identidad.lang === undefined ? undefined : nueva.lang });
    for (const campo of Object.keys(viejaJson)) {
      if (pg.esHtml) {
        t = cambiarUna(t, viejaHtml[campo], nuevaHtml[campo], `${de} · etiqueta ${campo}`);
        t = cambiarUna(t, escapada(viejaJson[campo]), escapada(nuevaJson[campo]), `${de} · carga de React (${campo})`);
      } else t = cambiarUna(t, viejaJson[campo], nuevaJson[campo], `${de} · carga de React (${campo})`);
    }
  }
  return t;
}

if (!existsSync(ORIGEN)) fallar('no existe la carpeta web-nueva/');
if (!existsSync(join(DIST, 'index.html'))) fallar('dist/ no tiene index.html: este paso corre después de `astro build`');
for (const s of COUNTRY_SLUGS) if (!existsSync(join(DIST, s, 'index.html'))) fallar(`dist/${s}/index.html no existe: la lista de países cambió`);

// 1 · La huella de todo lo que armó Astro, antes de tocar nada.
const antes: Record<string, string> = {};
for (const archivo of recorrer(DIST)) antes[aPosix(relative(DIST, archivo))] = huella(archivo);

// 1b · Lo que dicen hoy las portadas de país de Astro (título, descripción, idioma regional, og:locale): se lee ANTES de reemplazarlas.
//      Portugal no tiene portada propia: su carpeta es el portugués del dominio principal.
const portadasDeAstro = new Map<string, PortadaDeAstro>();
for (const s of COUNTRY_SLUGS) if (s !== 'pt') portadasDeAstro.set(s, leerPortadaDeAstro(s, readFileSync(join(DIST, s, 'index.html'), 'utf8')));
const portadasOmitidas = [...portadasDeAstro].filter(([, v]) => v.omitida).map(([s, v]) => `${s} («${v.omitida}»)`);

// 2 · Dónde cae cada archivo del export, visto desde la raíz de un sitio.
type Pieza = { origen: string; destino: string; deEspanol: boolean; pagina?: Pagina };
const piezas: Pieza[] = [];
for (const archivo of recorrer(ORIGEN)) {
  const rel = aPosix(relative(ORIGEN, archivo));
  const [primero, ...resto] = rel.split('/');
  const regla = PRIMER_NIVEL[primero];
  if (!regla) fallar(`el export trae «${primero}» y este paso no sabe dónde va (agregalo a PRIMER_NIVEL)`);
  if (regla === 'no-va') continue;
  piezas.push({ origen: archivo, destino: regla === 'sin-prefijo' ? resto.join('/') : rel, deEspanol: regla === 'sin-prefijo' });
}
if (!piezas.some((p) => p.destino === 'index.html')) fallar('el export no trae es/index.html');

// 2a · La exportación en voseo: su `_next/` nuevo va con el resto; su `es/` queda aparte, para los países de vos.
if (!existsSync(join(ORIGEN_VOS, 'es', 'index.html'))) fallar('no existe web-nueva/voseo/es/: falta la exportación en voseo (scripts/reexportar-web-nueva.sh)');
const enVoseo: Pieza[] = [];
for (const archivo of recorrer(ORIGEN_VOS)) {
  const rel = aPosix(relative(ORIGEN_VOS, archivo));
  const [primero, ...resto] = rel.split('/');
  if (primero === 'es') enVoseo.push({ origen: archivo, destino: resto.join('/'), deEspanol: true });
  else if (primero !== '_next') fallar(`web-nueva/voseo/ trae «${primero}»: sólo lleva es/ y _next/`);
  else if (piezas.some((p) => p.destino === rel)) fallar(`«${rel}» está en las dos exportaciones: web-nueva/voseo/ sólo lleva lo que la común no trae`);
  else piezas.push({ origen: archivo, destino: rel, deEspanol: false });
}
// 2a bis · Las imágenes de vista previa de las páginas de producto entran como piezas del export: se publican junto a cada página.
const dibujadas = await generar();
for (const x of Object.keys(PRODUCTOS)) {
  const destino = `${x}${VISTA_PREVIA}`;
  piezas.push({ origen: archivoDe('es', x), destino, deEspanol: true });
  for (const idioma of ['pt', 'en'] as const) piezas.push({ origen: archivoDe(idioma, x), destino: `${idioma}/${destino}`, deEspanol: false });
  enVoseo.push({ origen: archivoDe('voseo/es', x), destino, deEspanol: true });
}
console.log(`vista-previa: ${dibujadas.length} imágenes dibujadas (${dibujadas.map((d) => `${d.carpeta}/${d.x.slice(0, -1)} ${d.bytes} B`).join(', ')})`);
const delEspanol = piezas.filter((p) => p.deEspanol).map((p) => p.destino).sort();
if (delEspanol.join() !== enVoseo.map((p) => p.destino).sort().join()) fallar('las dos exportaciones no traen los mismos archivos en es/: se re-arman juntas');

// 2b · Cuáles son páginas (HTML, o `.txt` de React con la canónica o el og:url) y que sus cadenas se puedan cambiar con seguridad.
for (const p of [...piezas, ...enVoseo]) {
  const esHtml = p.destino.endsWith('.html');
  if (!esHtml && !p.destino.endsWith('.txt')) continue;
  const bytes = readFileSync(p.origen);
  const texto = bytes.toString('utf8');
  if (!esHtml && !/"rel":"canonical"|"property":"og:url"/.test(texto)) continue;
  if (!Buffer.from(texto, 'utf8').equals(bytes)) fallar(`${p.destino} no es UTF-8 válido: no se reescribe`);
  const flujo = esHtml ? flujoDelHtml(texto) : bytes;
  p.pagina = { ...ubicar(p.destino), texto, esHtml, forma: formaDe(flujo, p.destino) };
  if (p.pagina.x === '') p.pagina.identidad = identidadDeLaCarga(flujo.toString('utf8'), p.destino);
  comprobarFilas(flujo, cadenasDeLaCarga(p.pagina), p.destino);
}
const htmlSinPagina = [...piezas, ...enVoseo].filter((p) => p.destino.endsWith('.html') && !p.pagina);
if (htmlSinPagina.length > 0) fallar(`HTML del export sin dirección que reescribir: ${htmlSinPagina[0].destino}`);

function conGuion(html: string, de: string): string {
  const i = html.indexOf('<head>');
  if (i < 0) fallar(`${de} no tiene <head>`);
  return `${html.slice(0, i + 6)}<script>${GUION_DEL_ANFITRION}</script>${html.slice(i + 6)}`;
}

/** Lo que se escribe para una pieza de página en el anfitrión `pais`. Comprueba que la carga de React siga entera. */
function paginaPara(p: Pieza, pais: string, de: string, identidad?: Identidad): string {
  const pg = p.pagina as Pagina;
  const nuevo = reescribir(pg, pais, de, identidad);
  if (formaDe(pg.esHtml ? flujoDelHtml(nuevo) : Buffer.from(nuevo, 'utf8'), de) !== pg.forma) fallar(`${de}: al reescribir cambió la forma de la carga de React (sus filas o un texto de largo declarado)`);
  return pg.esHtml ? conGuion(nuevo, de) : nuevo;
}

// 3 · La raíz.
const escritos = new Set<string>();
const reemplazados: string[] = [];
let copiados = 0;
let reescritosEnRaiz = 0;
for (const p of piezas) {
  if (p.destino in antes) {
    if (SE_DEJA.has(p.destino)) continue;
    if (!REEMPLAZA.has(p.destino)) fallar(`«${p.destino}» ya existe en dist/ y la web nueva lo pisaría`);
    reemplazados.push(p.destino);
  }
  if (escritos.has(p.destino)) fallar(`dos archivos del export caen en «${p.destino}»`);
  const destino = join(DIST, p.destino);
  mkdirSync(dirname(destino), { recursive: true });
  if (p.pagina) {
    writeFileSync(destino, paginaPara(p, '', p.destino));
    reescritosEnRaiz++;
  } else copyFileSync(p.origen, destino);
  escritos.add(p.destino);
  copiados++;
}

// 3b · La página de «no encontrada»: la del export (`app/global-not-found.tsx`, en los tres idiomas y con el tema claro/oscuro) reemplaza a la
//      de Astro, que sólo está en portugués y manda a «Zymplo Brasil». Va sólo en la raíz: es el `404.html` que sirve Cloudflare Pages.
const NO_ENCONTRADA = join(ORIGEN, '404.html');
if (!existsSync(NO_ENCONTRADA)) fallar('el export no trae 404.html (la página de «no encontrada» en los tres idiomas)');
if (!('404.html' in antes)) fallar('dist/ no trae el 404.html de Astro que la web nueva reemplaza');
copyFileSync(NO_ENCONTRADA, join(DIST, '404.html'));
reemplazados.push('404.html');

// 4 · La carpeta de cada país: enlaces duros a la copia de la raíz (o copia, si el disco no los admite) para todo lo que no
//     cambia; las páginas (HTML y `.txt` de React) son archivos propios, con la dirección del país. Portugal: todo enlazado a la raíz.
let enlazados = 0;
let propios = 0;
let conIdiomaPropio = 0;
let conIdentidadDeAstro = 0;
let espanolEnPaisDeOtroIdioma = 0;
let duros = true;
const piezaDe = new Map(piezas.map((p) => [p.destino, p]));
const piezaEnVoseo = new Map(enVoseo.map((p) => [p.destino, p]));
let deLaExportacionEnVoseo = 0;
/** Enlace duro de `fuente` en `destino` (o copia, si el disco no los admite). */
function enlazarOCopiar(fuente: string, destino: string): void {
  if (existsSync(destino)) rmSync(destino);
  if (duros) {
    try {
      linkSync(fuente, destino);
    } catch {
      duros = false;
    }
  }
  if (!duros) copyFileSync(fuente, destino);
}
for (const pais of COUNTRY_SLUGS) {
  const propio = pais !== 'pt' ? IDIOMA_PROPIO[pais] : undefined;
  for (const p0 of piezas) {
    // Portugal comparte carpeta con el portugués de la raíz: ahí no entra el español sin prefijo.
    if (pais === 'pt' && p0.deEspanol) continue;
    // Brasil y Estados Unidos: su español no va sin prefijo (esa es la página de su idioma) sino en `es/…` de su propio anfitrión,
    // con su propia canónica; la identidad es la del español del export (la de Astro es de la portada del país, en su idioma).
    if (propio && p0.deEspanol) {
      const relEs = `${pais}/es/${p0.destino}`;
      if (escritos.has(relEs) || relEs in antes) fallar(`«${relEs}» ya existe y el español de ${pais} lo pisaría`);
      const destinoEs = join(DIST, relEs);
      mkdirSync(dirname(destinoEs), { recursive: true });
      if (p0.pagina) {
        if (existsSync(destinoEs)) rmSync(destinoEs);
        writeFileSync(destinoEs, paginaPara(p0, pais, relEs));
        propios++;
      } else {
        enlazarOCopiar(join(DIST, p0.destino), destinoEs);
        enlazados++;
      }
      escritos.add(relEs);
      espanolEnPaisDeOtroIdioma++;
    }
    // En un país con idioma propio (br, us) lo que va SIN prefijo sale del árbol de su idioma (`pt/…`, `en/…`) y no del español.
    let p = propio && p0.deEspanol ? (piezaDe.get(`${propio}/${p0.destino}`) ?? fallar(`el export no trae ${propio}/${p0.destino}, que es la copia de «${p0.destino}» en ${pais}`)) : p0;
    if (p !== p0) conIdiomaPropio++;
    // Argentina, Paraguay y Uruguay: el español sale de la exportación en voseo.
    const deVos = p0.deEspanol && PAISES_DE_VOS.includes(pais);
    if (deVos) {
      p = piezaEnVoseo.get(p0.destino) as Pieza;
      deLaExportacionEnVoseo++;
    }
    const rel = `${pais}/${p0.destino}`;
    if (escritos.has(rel)) fallar(`«${rel}» ya lo escribió la raíz y un país lo pisaría`);
    if (rel in antes) {
      if (!REEMPLAZA.has(rel)) fallar(`«${rel}» ya existe en dist/ y la web nueva lo pisaría`);
      reemplazados.push(rel);
    }
    const destino = join(DIST, rel);
    mkdirSync(dirname(destino), { recursive: true });
    if (existsSync(destino)) rmSync(destino);
    if (p.pagina && pais !== 'pt') {
      const portada = p0.deEspanol && p.pagina.x === '' ? portadasDeAstro.get(pais) : undefined;
      const identidad = portada && !portada.omitida ? { lang: portada.lang, titulo: portada.titulo, descripcion: portada.descripcion, locale: portada.locale } : undefined;
      if (identidad) conIdentidadDeAstro++;
      writeFileSync(destino, paginaPara(p, pais, rel, identidad));
      propios++;
      continue;
    }
    // Lo de voseo que no es página (imágenes para compartir) no está en la raíz: se copia desde su exportación.
    if (deVos) {
      copyFileSync(p.origen, destino);
      propios++;
      continue;
    }
    enlazarOCopiar(join(DIST, p.destino), destino);
    enlazados++;
  }
}

// 5 · El mapa del sitio: entran las páginas de la web nueva y las portadas de país se quedan (cada una declara su propia dirección).
//     Sólo sale la de Portugal: `pt.zymplo.com/` es el portugués del dominio principal y declara `https://zymplo.com/pt/`, que ya está en el mapa.
const mapaDeAstro = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const mapaNuevo = readFileSync(join(ORIGEN, 'sitemap.xml'), 'utf8');
const bloques = (xml: string) => xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
const lugar = (bloque: string) => /<loc>([^<]+)<\/loc>/.exec(bloque)?.[1] ?? '';
const nuevos = bloques(mapaNuevo);
if (nuevos.length === 0) fallar('web-nueva/sitemap.xml no trae ninguna página');
const lugaresNuevos = new Set(nuevos.map(lugar));
const sinDireccionPropia = new Set(['https://pt.zymplo.com/']);
const quedan = bloques(mapaDeAstro).filter((b) => !lugaresNuevos.has(lugar(b)) && !sinDireccionPropia.has(lugar(b)));
const cierre = mapaDeAstro.lastIndexOf('</urlset>');
const apertura = mapaDeAstro.indexOf('<url>');
if (cierre < 0 || apertura < 0) fallar('dist/sitemap.xml no tiene la forma esperada');
writeFileSync(join(DIST, 'sitemap.xml'), `${mapaDeAstro.slice(0, apertura)}${[...nuevos, ...quedan].join('\n')}\n</urlset>\n`);

// 5b · El canal propio de Brasil, ya en el HTML. El export trae el número general (`wa.me/<general>`) en todos los enlaces de chat y la
//      web lo cambia al cargar; quien no corre JavaScript (buscadores, vistas previas de WhatsApp, Facebook o X) veía el general.
//      Sólo se toca el atributo `href` de las etiquetas del HTML de `br/` (no la carga de React ni los `.txt`: no cambian de largo ni de
//      forma). Se borra el archivo antes de escribirlo: si fuera un enlace duro, escribir encima cambiaría también la copia de la raíz.
let canalesDeBrasil = 0;
{
  const general = `href="https://wa.me/${WA_NUMBER}?`;
  const propio = `href="https://wa.me/${WA_NUMBER_BR}?`;
  for (const archivo of recorrer(join(DIST, 'br')).filter((a) => a.endsWith('.html'))) {
    const html = readFileSync(archivo, 'utf8');
    if (!html.includes(general)) continue;
    unlinkSync(archivo);
    writeFileSync(archivo, html.split(general).join(propio));
    canalesDeBrasil++;
  }
  if (canalesDeBrasil === 0) fallar('ninguna página de br/ trae el canal general de WhatsApp: el export cambió de forma y el canal propio de Brasil no se pudo poner');
}

// 6 · El manifiesto para el candado.
writeFileSync(
  MANIFIESTO,
  JSON.stringify({ marca: MARCA_DEL_GUION, antes, reemplazados: [...new Set(reemplazados)].sort(), lugaresNuevos: [...lugaresNuevos].sort(), portadas: Object.fromEntries(portadasDeAstro), sinDireccionPropia: [...sinDireccionPropia] }, null, 1),
);

console.log(
  `superponer-web-nueva: ${copiados} archivos en la raíz (${reescritosEnRaiz} de página con su grupo de ${ALTERNATES_ESPERADOS} alternates) · ` +
    `${enlazados} enlazados y ${propios} propios (páginas con su canónica) en ${COUNTRY_SLUGS.length} países (${duros ? 'enlaces duros' : 'copias'}; ${deLaExportacionEnVoseo} del español de ${PAISES_DE_VOS.join(', ')} salen de la exportación en voseo; ${conIdiomaPropio} sin prefijo salen del idioma propio del país; ${espanolEnPaisDeOtroIdioma} archivos del español bajo es/ en ${Object.keys(IDIOMA_PROPIO).filter((s) => s !== 'pt').join(' y ')}) · ` +
    `${new Set(reemplazados).size} portadas de Astro reemplazadas (${conIdentidadDeAstro / 4} con el idioma, título y descripción que ya tenían${portadasOmitidas.length ? `; SIN copiar por promesa vedada: ${portadasOmitidas.join(', ')}` : ''}) · mapa: ${nuevos.length} páginas nuevas, ${quedan.length} de Astro`,
);
