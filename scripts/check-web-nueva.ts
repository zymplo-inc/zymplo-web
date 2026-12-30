/**
 * Candado de la web nueva. Corre después de `superponer-web-nueva.ts` y vuelve a medir `dist/` desde cero.
 *
 * `check-seo.ts` corre ANTES de la superposición y mira las páginas de Astro; no ve las de la web nueva. Este candado
 * las mira con las mismas listas prohibidas y además prueba que la superposición no rompió nada de lo que ya estaba:
 *
 *   1. Cada página de la web nueva está en la raíz y en la carpeta de cada país, con el guion del anfitrión una sola vez.
 *   2. Su dirección es la de SU anfitrión: la canónica y el `og:url` son exactamente los de su anfitrión y su ruta (el
 *      dominio principal, o el propio país; Portugal comparte archivo con la raíz y conserva los de la raíz), aparecen una
 *      sola vez y no nombran ningún dominio de prueba. Cada página trae el grupo completo de `alternate hreflang`
 *      (es, pt, en del principal; es-CC, pt-CC, en-CC de cada país menos Portugal; el locale de Portugal hacia el portugués del
 *      principal; x-default: 44, también `es-BR` y `es-US`), con los 14 locales de countries.ts + x-default sin faltar ninguno (lo que `check-seo.ts` exige en las
 *      portadas de Astro y no ve acá), sin códigos repetidos y con cada dirección apuntando a un archivo que existe en `dist/`. Y lo que dice la carga de React (dentro del HTML y en
 *      los `.txt` de la página) coincide con las etiquetas: si no, al hidratar React repone el valor viejo o lo duplica.
 *      Y cada página sale en SU idioma sin ejecutar JavaScript: `<html lang>`, `og:locale`, título, `og:image` y descripción son
 *      los del export en el idioma de su país (Brasil y Portugal en portugués, Estados Unidos en inglés, los demás en español).
 *      Brasil y Estados Unidos tienen además su español bajo `es/` (`br.zymplo.com/es/zymplo/`): las 6 páginas con sus `.txt`, en español
 *      (`<html lang>`, título, `og:locale` del export en español), y cada una declara SU propia dirección (`https://br.zymplo.com/es/zymplo/`)
 *      como canónica y `og:url`, en las tres formas (etiqueta, carga de React dentro del HTML y `.txt`).
 *      La portada de cada país (menos Portugal, que no tiene portada propia) conserva el `lang` regional, el título, la descripción
 *      y el `og:locale` que Astro tenía (el manifiesto los trae), en las etiquetas, en la carga de React del HTML y en los `.txt`;
 *      `lang` y `og:locale` son los de countries.ts, el título empieza con la marca y el nombre del país (sin bandera), y los 13 títulos y las 13 descripciones
 *      son distintos entre sí y distintos de los de la raíz (que las 14 portadas no colapsen a las de una sola página).
 *   3. No trae cifras ni números prohibidos (las mismas listas de `check-seo.ts`) ni las firmas anteriores al eslogan oficial
 *      (las de `FIRMAS_VIEJAS`), ni en el HTML ni en la carga de React de sus `.txt`.
 *   4. Todo enlace interno termina en barra (o es un archivo) y existe, en la raíz y visto desde cada país con las
 *      mismas reglas del proxy de los subdominios; todo archivo que la página pide (`/_next/`, `/media/`…) existe, también
 *      sus `<script src>`, los trozos que nombra la carga de React y los que ese JavaScript carga después.
 *      En ar, py y uy, `og:image` y `twitter:image` son la imagen en voseo de su país (grupo 2).
 *   5. La copia de cada país es igual a la de la raíz: lo que no es página, byte a byte (mismo inodo o mismo sha256); las
 *      páginas (HTML y `.txt` de React), iguales salvo la canónica, el `og:url` y los alternates, que se comparan tras
 *      normalizarlos (en Portugal, byte a byte). En Brasil y Estados Unidos lo SIN prefijo se compara con la copia de su idioma, y
 *      su español bajo `es/` con el de la raíz.
 *   6. El mapa del sitio tiene las páginas nuevas y las portadas de los 13 países con dirección propia, no tiene la de Portugal
 *      (declara `https://zymplo.com/pt/`, ya listada) y no repite ninguna dirección.
 *   7. Lo de Astro quedó byte a byte igual, salvo las portadas que se reemplazan a propósito y el mapa.
 *   8. El archivo de prueba del 21-dic ya no está.
 *   9. La carga de React de cada página reescrita conserva su forma: las mismas filas y, byte a byte, las filas de texto con
 *      largo declarado (`T<hex>,`) del export.
 *  10. El guion del anfitrión de cada página es el vigente, no navega por su cuenta (ni `location.replace`/`assign`, ni `reload`, ni
 *      `history`) y se EJECUTA contra un documento de mentira: en `br.`, `us.` y `zymplo.com.br`, «Español» (y todo enlace de una
 *      página `/es/…`) queda en `/es/<página>/`, «Português»/«English» vuelven a su dirección, y en el dominio principal y los demás
 *      países (Portugal incluido) no cambia nada.
 *
 * Sale con 1 al primer grupo que falle, diciendo cuál y con hasta 12 ejemplos.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { COUNTRY_SLUGS, WA_NUMBER, WA_NUMBER_BR, getCountry } from '../src/data/countries';
import { NUMEROS_PROHIBIDOS } from '../src/data/numerosProhibidos';
import ESLOGAN from '../src/data/eslogan.json';
import { runInNewContext } from 'node:vm';
import { DOMINIOS_DE_PAIS, GUION_DEL_ANFITRION, MARCA_DEL_GUION } from './web-nueva-anfitrion';
import { DESCRIPCION_EN_VOSEO, PAISES_DE_VOS, SLOGAN_DE_TU, SLOGAN_DE_VOS } from './voseo-de-las-paginas';
import { ARCHIVO as VISTA_PREVIA, PRODUCTOS, archivoDe, conVistaPrevia, direccionNueva } from './vista-previa';

const RAIZ = process.cwd();
const ORIGEN = join(RAIZ, 'web-nueva');
/** La exportación en voseo: de ahí sale el español de los países de vos. */
const ORIGEN_VOS = join(ORIGEN, 'voseo');
const origenDe = (pais: string, idioma: Idioma) => (idioma === 'es' && PAISES_DE_VOS.includes(pais) ? ORIGEN_VOS : ORIGEN);
const DIST = join(RAIZ, 'dist');
const MANIFIESTO = join(RAIZ, '.web-nueva-manifiesto.json');
const SITIO = 'https://zymplo.com';

/** Lo mismo que rechaza `check-seo.ts`. */
const CIFRAS_PROHIBIDAS = ['12.847', '12,847'];
/**
 * Las firmas anteriores al eslogan de src/data/eslogan.json: no pueden volver a ninguna página ni a su carga de React.
 * «Tu mundo. Más simple.» y sus versiones pt y en se vedan por D-ESLOGAN-2: riesgo de marca en México.
 */
const FIRMAS_VIEJAS = [
  'Tu mundo. Más simple.', 'Seu mundo. Mais simples.', 'Your world. Made simple.', 'Your world. Simpler.',
  'Tu negocio, por WhatsApp.', 'Seu negócio, pelo WhatsApp.', 'Your business, on WhatsApp.',
  'Tu vida, más simple.', 'Sua vida, mais simples.', 'Your life, simpler.',
].filter((f) => !Object.values(ESLOGAN).includes(f));
const DOMINIOS_DE_PRUEBA = ['rediseno.zymplo.com', 'localhost', '127.0.0.1', '.pages.dev', '.vercel.app'];

/**
 * Lo que el proxy de los subdominios de país NO reescribe (`py.zymplo.com/legal/x` va a `/legal/x`, no a `/py/legal/x`).
 * Es una copia de su lista, para comprobar los enlaces igual que él los resuelve. Lo demás lleva la carpeta del país.
 */
const COMPARTIDO = ['/brand/', '/.well-known/', '/_astro/', '/emoji/', '/social/', '/videos/', '/legal/', '/pt/legal/', '/en/legal/', '/app/', '/lab/', '/icons/', '/fonts/', '/images/', '/preview/'];

// ─── Direcciones esperadas (se calculan acá, aparte de lo que escribió la superposición) ────────────────────────────

const IDIOMAS = ['es', 'pt', 'en'] as const;
type Idioma = (typeof IDIOMAS)[number];
const PREFIJO: Record<Idioma, string> = { es: '', pt: 'pt/', en: 'en/' };
/** Los países del grupo de idiomas/países: todos menos Portugal, cuya carpeta es el portugués del dominio principal. */
const PAISES_DEL_GRUPO = COUNTRY_SLUGS.filter((s) => s !== 'pt');
/** País → su idioma, sólo si NO es el español (`locale` de countries.ts): br → pt, pt → pt, us → en. Su portada y sus páginas sin prefijo salen en ese idioma. */
const IDIOMA_PROPIO: Record<string, Idioma> = {};
for (const s of COUNTRY_SLUGS) {
  const idioma = getCountry(s)!.locale.slice(0, 2);
  if (idioma === 'pt' || idioma === 'en') IDIOMA_PROPIO[s] = idioma;
}
/** Los 14 locales de countries.ts (los mismos que exige `check-seo.ts` en las portadas de Astro): todos tienen que estar en el grupo, más `x-default`. */
const LOCALES = COUNTRY_SLUGS.map((s) => getCountry(s)!.locale);
/** Los tres idiomas en cada país del grupo (desde el 21-dic también br y us: su español está bajo `es/`): 3 + 13×3 + 1 + 1 = 44. */
const ALTERNATES_ESPERADOS = 3 + PAISES_DEL_GRUPO.length * IDIOMAS.length + 1 + 1;
/** En qué idioma sale una página del export en la carpeta `pais` ('' = raíz): las SIN prefijo (es) salen en el idioma propio del país. Portugal: la raíz (ya es pt). */
const idiomaDeLaCopia = (pais: string, idioma: Idioma): Idioma => (idioma === 'es' && pais ? (IDIOMA_PROPIO[pais] ?? 'es') : idioma);
const anfitrion = (pais: string) => (pais ? `https://${pais}.zymplo.com` : SITIO);
/** En el anfitrión de un país con idioma propio (br: pt, us: en) ese idioma va SIN prefijo (`br.zymplo.com/` es su portada y su dirección) y el español va en `es/`. */
const prefijoDe = (pais: string, idioma: Idioma) => {
  const propio = pais && pais !== 'pt' ? IDIOMA_PROPIO[pais] : undefined;
  if (!propio) return PREFIJO[idioma];
  return idioma === propio ? '' : idioma === 'es' ? 'es/' : PREFIJO[idioma];
};
const urlDe = (pais: string, idioma: Idioma, x: string) => `${anfitrion(pais)}/${prefijoDe(pais, idioma)}${x}`;
/** El anfitrión cuya dirección declara la carpeta `pais` ('' = raíz): Portugal declara la del dominio principal. */
const quienDeclara = (pais: string) => (pais === 'pt' ? '' : pais);

type Alternate = { codigo: string; href: string };
/**
 * La dirección que declaran `es` y `x-default`. En la portada, `https://zymplo.com/` responde 302 (reparte a cada persona a su país): un
 * enlace de idioma que apunta a una redirección no le sirve al buscador. Ahí van a la portada en español de un país que responde 200
 * (Paraguay, `py.zymplo.com`). En los productos, `zymplo.com/<producto>/` ya es una página en español, y se queda.
 */
const esDeLaPagina = (x: string) => (x === '' ? 'https://py.zymplo.com/' : urlDe('', 'es', x));
function grupoEsperado(x: string): Alternate[] {
  return [
    ...IDIOMAS.map((i) => ({ codigo: i, href: i === 'es' ? esDeLaPagina(x) : urlDe('', i, x) })),
    ...PAISES_DEL_GRUPO.flatMap((cc) => IDIOMAS.map((i) => ({ codigo: `${i}-${cc.toUpperCase()}`, href: urlDe(cc, i, x) }))),
    // Portugal no tiene archivos propios (su carpeta es el portugués del principal): su locale apunta a esa página.
    { codigo: getCountry('pt')!.locale, href: urlDe('', 'pt', x) },
    { codigo: 'x-default', href: esDeLaPagina(x) },
  ];
}
/** Los códigos de los cuatro alternates que React conoce de las páginas de la carpeta `pais`. */
function codigosDeReact(pais: string): string[] {
  const dueno = quienDeclara(pais);
  return dueno ? [...IDIOMAS.map((i) => `${i}-${dueno.toUpperCase()}`), 'x-default'] : ['es', 'pt', 'en', 'x-default'];
}

/** Qué archivo de `dist/` sirve una dirección del grupo (null si no es de un dominio de Zymplo). */
function archivoDeUrl(href: string): string | null {
  const m = /^https:\/\/(?:([a-z]{2})\.)?zymplo\.com(\/[^?#]*)$/.exec(href);
  if (!m) return null;
  const pais = m[1] ?? '';
  if (pais && !(COUNTRY_SLUGS as readonly string[]).includes(pais)) return null;
  const base = pais ? join(DIST, pais) : DIST;
  return m[2].endsWith('/') ? join(base, m[2], 'index.html') : join(base, m[2]);
}

// ─── Lectura de etiquetas y de la carga de React ────────────────────────────────────────────────────────────────────

const aPosix = (p: string) => p.split(sep).join('/');
const huella = (ruta: string) => createHash('sha256').update(readFileSync(ruta)).digest('hex');
const esArchivo = (p: string) => existsSync(p) && statSync(p).isFile();

function recorrer(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const p = join(dir, nombre);
    return statSync(p).isDirectory() ? recorrer(p) : [p];
  });
}

/** Lo que Next escribe dentro de un atributo, ya sin escapar. */
const decodificar = (t: string) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");

const atributos = (etiqueta: string): Record<string, string> => Object.fromEntries([...etiqueta.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), m[2]]));

/** Lo que declara el <head> escrito en el HTML (sin mirar los guiones). */
function etiquetasDelHtml(sinGuiones: string) {
  const links = [...sinGuiones.matchAll(/<link\b[^>]*>/g)].map((m) => atributos(m[0]));
  const metas = [...sinGuiones.matchAll(/<meta\b[^>]*>/g)].map((m) => atributos(m[0]));
  return {
    canonicas: links.filter((a) => a.rel === 'canonical').map((a) => a.href ?? ''),
    og: metas.filter((a) => a.property === 'og:url').map((a) => a.content ?? ''),
    alternates: links.filter((a) => a.rel === 'alternate' && 'hreflang' in a).map((a) => ({ codigo: a.hreflang, href: a.href ?? '' })) as Alternate[],
    // El idioma que declara la página: <html lang>, <title>, og:locale, og:image y description.
    idioma: {
      lang: /<html\b[^>]*\slang="([^"]*)"/.exec(sinGuiones)?.[1] ?? '',
      titulo: decodificar(/<title>([^<]*)<\/title>/.exec(sinGuiones)?.[1] ?? ''),
      locale: metas.find((a) => a.property === 'og:locale')?.content ?? '',
      imagen: metas.find((a) => a.property === 'og:image')?.content ?? '',
      twImagen: metas.find((a) => a.name === 'twitter:image')?.content ?? '',
      descripcion: decodificar(metas.find((a) => a.name === 'description')?.content ?? ''),
      ogTitulo: decodificar(metas.find((a) => a.property === 'og:title')?.content ?? ''),
      ogDescripcion: decodificar(metas.find((a) => a.property === 'og:description')?.content ?? ''),
      twTitulo: decodificar(metas.find((a) => a.name === 'twitter:title')?.content ?? ''),
      twDescripcion: decodificar(metas.find((a) => a.name === 'twitter:description')?.content ?? ''),
    },
  };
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

/** Lo que declara una carga de React (ya sin escapar). */
function metadatosDeLaCarga(flujo: string) {
  return {
    canonicas: [...flujo.matchAll(/\{"rel":"canonical","href":"([^"]*)"\}/g)].map((m) => m[1]),
    og: [...flujo.matchAll(/\{"property":"og:url","content":"([^"]*)"\}/g)].map((m) => m[1]),
    alternates: [...flujo.matchAll(/\{"rel":"alternate","hrefLang":"([^"]*)","href":"([^"]*)"\}/g)].map((m) => ({ codigo: m[1], href: m[2] })) as Alternate[],
    // Idioma, título, descripción y og:locale que dice la carga (`lang` sólo en las cargas que traen el <html>).
    identidad: {
      lang: unaCadena(flujo, String.raw`\["\$","html",null,\{"lang":("(?:[^"\\]|\\.)*"),"suppressHydrationWarning"`),
      titulo: unaCadena(flujo, String.raw`\["\$","title","0",\{"children":("(?:[^"\\]|\\.)*")\}\]`),
      descripcion: unaCadena(flujo, String.raw`\{"name":"description","content":("(?:[^"\\]|\\.)*")\}`),
      locale: unaCadena(flujo, String.raw`\{"property":"og:locale","content":("(?:[^"\\]|\\.)*")\}`),
      ogTitulo: unaCadena(flujo, String.raw`\{"property":"og:title","content":("(?:[^"\\]|\\.)*")\}`),
      ogDescripcion: unaCadena(flujo, String.raw`\{"property":"og:description","content":("(?:[^"\\]|\\.)*")\}`),
      twTitulo: unaCadena(flujo, String.raw`\{"name":"twitter:title","content":("(?:[^"\\]|\\.)*")\}`),
      twDescripcion: unaCadena(flujo, String.raw`\{"name":"twitter:description","content":("(?:[^"\\]|\\.)*")\}`),
    } as Record<string, string | undefined>,
  };
}
/** La primera cadena JSON que dice el patrón (con un grupo), ya sin escapar; undefined si no está. */
function unaCadena(flujo: string, patron: string): string | undefined {
  const m = new RegExp(patron).exec(flujo);
  return m ? (JSON.parse(m[1]) as string) : undefined;
}

type Fila = { id: string; tipo: 'J' | 'T'; ini: number; fin: number };
const ES_HEX = (b: number) => (b >= 0x30 && b <= 0x39) || (b >= 0x61 && b <= 0x66);
const CON_LARGO = new Set('TAOoUSsLlGgMmVB'.split('').map((c) => c.charCodeAt(0)));
/** Parte una carga de React en filas (`id:payload\n` o `id:T<hex>,<hex bytes>`). Devuelve null si no la entiende. */
function filasDe(buf: Buffer): Fila[] | null {
  const filas: Fila[] = [];
  let i = 0;
  while (i < buf.length) {
    let j = i;
    while (j < buf.length && ES_HEX(buf[j])) j++;
    if (buf[j] !== 0x3a) return null;
    const id = buf.toString('latin1', i, j);
    j++;
    let k = j + 1;
    while (CON_LARGO.has(buf[j]) && k < buf.length && ES_HEX(buf[k])) k++;
    if (CON_LARGO.has(buf[j]) && buf[k] === 0x2c && k > j + 1) {
      const fin = k + 1 + parseInt(buf.toString('latin1', j + 1, k), 16);
      if (buf[j] !== 0x54 || fin > buf.length) return null;
      filas.push({ id, tipo: 'T', ini: i, fin });
      i = fin;
    } else {
      const salto = buf.indexOf(0x0a, j);
      const fin = salto < 0 ? buf.length : salto + 1;
      filas.push({ id, tipo: 'J', ini: i, fin });
      i = fin;
    }
  }
  return filas;
}
/** Qué filas trae una carga y el contenido de las de texto con largo declarado (null si no se entiende). */
function formaDe(flujo: Buffer): string | null {
  const filas = filasDe(flujo);
  if (!filas) return null;
  const textos = filas.filter((f) => f.tipo === 'T').map((f) => createHash('sha256').update(flujo.subarray(f.ini, f.fin)).digest('hex'));
  return `${filas.map((f) => `${f.id}${f.tipo}`).join(',')}|${textos.join(',')}`;
}

/** Los alternates de la carga de React uno detrás de otro (cuatro, o tres en un país sin español): `["$","link","4",{…}],["$","link","5",{…}],…`. */
const UNIDAD_ALTERNATE_DE_REACT = String.raw`\[\\?"\$\\?",\\?"link\\?",\\?"\d+\\?",\{\\?"rel\\?":\\?"alternate\\?",\\?"hrefLang\\?":\\?"[^"\\]*\\?",\\?"href\\?":\\?"[^"\\]*\\?"\}\]`;
const UNIDAD_ALTERNATE_DE_REACT_SEGUIDAS = new RegExp(`${UNIDAD_ALTERNATE_DE_REACT}(?:,${UNIDAD_ALTERNATE_DE_REACT})*`, 'g');

/** Quita lo único que puede cambiar entre la raíz y un país: canónica, og:url y alternates (en las etiquetas y en la carga). */
/**
 * Brasil lleva su canal propio ya en el HTML (paso 5b de `superponer-web-nueva.ts`): para compararlo con el de la raíz se le devuelve el general.
 * Y se exige lo que el paso promete: ninguna página de `br/` conserva un enlace de chat con el número general ni queda sin el de Brasil.
 */
const ENLACE_GENERAL = `href="https://wa.me/${WA_NUMBER}?`;
const ENLACE_DE_BRASIL = `href="https://wa.me/${WA_NUMBER_BR}?`;
const sinCanalPropio = (html: string, pais: string) => {
  if (pais !== 'br') return html;
  if (html.includes(ENLACE_GENERAL)) anotar('5b · canal de Brasil', 'una página de br/ conserva un enlace de chat con el número general');
  return html.split(ENLACE_DE_BRASIL).join(ENLACE_GENERAL);
};
const normalizar = (t: string) =>
  t
    .replace(/<link rel="canonical" href="[^"]*"\/>/g, '<link rel="canonical" href="@"/>')
    .replace(/<meta property="og:url" content="[^"]*"\/>/g, '<meta property="og:url" content="@"/>')
    .replace(/(?:<link rel="alternate" hrefLang="[^"]*" href="[^"]*"\/>)+/g, '<!--alternates-->')
    .replace(/\{\\?"rel\\?":\\?"canonical\\?",\\?"href\\?":\\?"[^"\\]*\\?"\}/g, '@canonica-de-react@')
    .replace(UNIDAD_ALTERNATE_DE_REACT_SEGUIDAS, '@alternates-de-react@')
    .replace(/\{\\?"property\\?":\\?"og:url\\?",\\?"content\\?":\\?"[^"\\]*\\?"\}/g, '@og-de-react@')
    // La identidad (idioma regional, título, descripción, og:locale, twitter): la portada de cada país conserva la de Astro; se mide aparte (grupo 2).
    .replace(/<html lang="[^"]*"/g, '<html lang="@"')
    .replace(/<title>[^<]*<\/title>/g, '<title>@</title>')
    .replace(/<meta (name|property)="(description|og:title|og:description|og:locale|twitter:title|twitter:description)" content="[^"]*"\/>/g, '<meta $1="$2" content="@"/>')
    .replace(/\[\\?"\$\\?",\\?"title\\?",\\?"0\\?",\{\\?"children\\?":\\?"[^"\\]*\\?"\}\]/g, '@titulo-de-react@')
    .replace(/\{\\?"(name|property)\\?":\\?"(description|og:title|og:description|og:locale|twitter:title|twitter:description)\\?",\\?"content\\?":\\?"[^"\\]*\\?"\}/g, '{@$2@}')
    .replace(/\\?"lang\\?":\\?"[^"\\]*\\?"(?=,\\?"suppressHydrationWarning)/g, '@lang-de-react@');

/** Una canónica o un `og:url` del dominio principal escritos como los de la carga de React (con o sin comillas escapadas). */
const VIEJA_DEL_PRINCIPAL = /(?:rel\\?":\\?"canonical\\?",\\?"href|property\\?":\\?"og:url\\?",\\?"content)\\?":\\?"https:\/\/zymplo\.com\//;

const fallas: Record<string, string[]> = {};
const anotar = (grupo: string, detalle: string) => (fallas[grupo] ??= []).push(detalle);

if (!existsSync(MANIFIESTO)) {
  console.error('❌ check-web-nueva: falta .web-nueva-manifiesto.json (¿corrió superponer-web-nueva.ts?)');
  process.exit(1);
}
type PortadaDeAstro = { lang: string; titulo: string; descripcion: string; locale: string; omitida?: string };
const manifiesto = JSON.parse(readFileSync(MANIFIESTO, 'utf8')) as {
  marca: string;
  antes: Record<string, string>;
  reemplazados: string[];
  lugaresNuevos: string[];
  portadas?: Record<string, PortadaDeAstro>;
  sinDireccionPropia?: string[];
};

// Las páginas de la web nueva: dónde quedan vistas desde la raíz de un sitio, su canónica en el dominio principal y los `.txt` de React
// que traen sus etiquetas (los que dicen `"rel":"canonical"` en el export).
type Pagina = { ruta: string; x: string; canonica: string; idioma: Idioma; txt: string[] };
const paginas: Pagina[] = [];
for (const idioma of IDIOMAS) {
  for (const archivo of recorrer(join(ORIGEN, idioma))) {
    if (!archivo.endsWith('index.html')) continue;
    const dentro = aPosix(relative(join(ORIGEN, idioma), archivo)); // «index.html» o «zymplo/index.html»
    const ruta = idioma === 'es' ? dentro : `${idioma}/${dentro}`;
    const x = dentro.replace(/index\.html$/, '');
    const carpeta = join(archivo, '..');
    const txt = readdirSync(carpeta)
      .filter((n) => n.endsWith('.txt') && readFileSync(join(carpeta, n), 'utf8').includes('"rel":"canonical"'))
      .sort();
    paginas.push({ ruta, x, canonica: urlDe('', idioma, x), idioma, txt });
  }
}
if (paginas.length !== 18) anotar('0 · cantidad de páginas', `el export trae ${paginas.length} páginas y se esperan 18 (6 por idioma)`);
for (const pagina of paginas) {
  const nombres = pagina.txt;
  if (nombres.length < 3 || !nombres.includes('index.txt') || !nombres.includes('__next._full.txt')) anotar('0 · cantidad de páginas', `${pagina.ruta}: sus .txt de React con la canónica son ${nombres.length} y se esperan index.txt, __next._full.txt y el de la página`);
}
if (new Set(grupoEsperado('').map((a) => a.codigo)).size !== ALTERNATES_ESPERADOS) anotar('0 · cantidad de páginas', `el grupo de alternates no da ${ALTERNATES_ESPERADOS} códigos distintos`);

/** Todos los archivos que la superposición debió dejar, vistos desde la raíz de un sitio. */
const piezas: { destino: string; deEspanol: boolean }[] = [];
for (const archivo of recorrer(ORIGEN)) {
  const rel = aPosix(relative(ORIGEN, archivo));
  const [primero, ...resto] = rel.split('/');
  if (['404', '404.html', '_not-found', 'sitemap.xml', 'robots.txt', 'rubros.json'].includes(primero)) continue;
  // De la exportación en voseo, en todos los sitios sólo va su `_next/`; su `es/` se compara aparte (grupo 5).
  if (primero === 'voseo') {
    if (resto[0] === '_next') piezas.push({ destino: resto.join('/'), deEspanol: false });
    continue;
  }
  piezas.push({ destino: primero === 'es' ? resto.join('/') : rel, deEspanol: primero === 'es' });
}
/** Los archivos que declaran la dirección de una página (el HTML y sus `.txt`), vistos desde la raíz de un sitio. */
const archivosDePagina = new Set<string>();
const carpetaDe = (p: Pagina) => `${PREFIJO[p.idioma]}${p.x}`;
for (const p of paginas) for (const nombre of ['index.html', ...p.txt]) archivosDePagina.add(`${carpetaDe(p)}${nombre}`);

/** ¿Existe en `dist/` lo que un navegador pide como `ruta` (empieza con «/») estando en el sitio `pais` ('' = raíz)? */
function existeParaElNavegador(pais: string, ruta: string): boolean {
  const limpia = ruta.split('#')[0].split('?')[0];
  const compartido = COMPARTIDO.some((p) => limpia.startsWith(p));
  const base = pais && !compartido ? join(DIST, pais) : DIST;
  const p = join(base, decodeURIComponent(limpia));
  return limpia.endsWith('/') ? esArchivo(join(p, 'index.html')) : esArchivo(p);
}

/** Compara lo que declara una carga de React contra lo esperado (la misma regla para el HTML y para cada `.txt`). */
function compararCarga(donde: string, carga: ReturnType<typeof metadatosDeLaCarga>, pais: string, canonica: string, grupo: Alternate[], esperada: Esperada) {
  const g = '2 · carga de React';
  if (carga.canonicas.length !== 1) anotar(g, `${donde}: trae ${carga.canonicas.length} canónicas en la carga (se espera 1)`);
  else if (carga.canonicas[0] !== canonica) anotar(g, `${donde}: la carga dice canónica «${carga.canonicas[0]}» y se espera «${canonica}»`);
  if (carga.og.length !== 1) anotar(g, `${donde}: trae ${carga.og.length} og:url en la carga (se espera 1)`);
  else if (carga.og[0] !== canonica) anotar(g, `${donde}: la carga dice og:url «${carga.og[0]}» y se espera «${canonica}»`);
  const codigos = carga.alternates.map((a) => a.codigo);
  const esperados = codigosDeReact(pais);
  if (codigos.join(',') !== esperados.join(',')) anotar(g, `${donde}: la carga trae los alternates «${codigos.join(',')}» y se esperan «${esperados.join(',')}»`);
  for (const a of carga.alternates) {
    const e = grupo.find((x) => x.codigo === a.codigo);
    if (e && e.href !== a.href) anotar(g, `${donde}: la carga dice «${a.codigo}» → «${a.href}» y se espera «${e.href}»`);
  }
  // Idioma, título, descripción y og:locale de la carga: los mismos que las etiquetas (si no, React los repone o los duplica al hidratar).
  for (const campo of CAMPOS_DE_IDENTIDAD) {
    const dicho = carga.identidad[campo];
    if (dicho === undefined) anotar(g, `${donde}: la carga no trae ${campo}`);
    else if (dicho !== esperada[campo]) anotar(g, `${donde}: la carga dice ${campo} «${dicho.slice(0, 50)}» y se espera «${esperada[campo].slice(0, 50)}»`);
  }
  if (carga.identidad.lang !== undefined && carga.identidad.lang !== esperada.lang) anotar(g, `${donde}: la carga dice lang «${carga.identidad.lang}» y se espera «${esperada.lang}»`);
}
type Esperada = ReturnType<typeof etiquetasDelHtml>['idioma'];
const CAMPOS_DE_IDENTIDAD = ['titulo', 'descripcion', 'locale', 'ogTitulo', 'ogDescripcion', 'twTitulo', 'twDescripcion'] as const;

const sitios = ['', ...COUNTRY_SLUGS];
let paginasMiradas = 0;
let enlacesMirados = 0;
let archivosPedidos = 0;
let alternatesMirados = 0;
let cargasMiradas = 0;
let formasIguales = 0;
const formaDelExport = new Map<string, string | null>();
const idiomaDelExport = new Map<string, ReturnType<typeof etiquetasDelHtml>['idioma']>();
let idiomasMirados = 0;
const portadasMedidas = new Map<string, { titulo: string; descripcion: string }>();

// Las copias que debe haber de cada página en cada sitio: la de siempre y, en br y us, el español bajo `es/` (desde el 21-dic: ahí lo SIN prefijo
// es el idioma del país, así que el español vive en `/es/…` del mismo anfitrión, con su propia canónica).
const copias: { pais: string; pagina: Pagina; rel: string; bajoEs: boolean }[] = [];
for (const pais of sitios) {
  for (const pagina of paginas) {
    // Portugal comparte carpeta con el portugués de la raíz: ahí no hay páginas en español.
    if (pais === 'pt' && pagina.idioma === 'es') continue;
    copias.push({ pais, pagina, rel: pais ? `${pais}/${pagina.ruta}` : pagina.ruta, bajoEs: false });
    if (pais && pais !== 'pt' && IDIOMA_PROPIO[pais] && pagina.idioma === 'es') copias.push({ pais, pagina, rel: `${pais}/es/${pagina.ruta}`, bajoEs: true });
  }
}
const espanolBajoEsMirado = new Set<string>();
/** Cada texto distinto del guion del anfitrión que traen las páginas, con la primera página donde apareció. */
const guionesVistos = new Map<string, string>();

/** Sitio → los trozos de `_next/` que sus páginas piden. */
const trozosPedidos = new Map<string, Set<string>>();
function pedirTrozo(pais: string, ruta: string, quien: string) {
  const limpia = ruta.split('#')[0].split('?')[0];
  const cola = trozosPedidos.get(pais) ?? new Set<string>();
  trozosPedidos.set(pais, cola);
  if (cola.has(limpia)) return;
  cola.add(limpia);
  if (!existeParaElNavegador(pais, limpia)) anotar('4 · enlaces y archivos que no existen', `${quien}: pide «${limpia}», que no existe en ${pais || 'la raíz'}`);
}

/**
 * ar, py y uy: la imagen para compartir es la de la exportación en voseo, servida desde su país. Se mira en la etiqueta,
 * en la carga de React del HTML y en sus `.txt`; la imagen común, que tutea, no puede estar.
 */
function comprobarImagenes(rel: string, html: string, pagina: Pagina, pais: string) {
  const g = '2 · imagen en voseo';
  const cargas = [flujoDelHtml(html).toString('utf8'), ...pagina.txt.map((n) => join(DIST, rel.replace(/index\.html$/, n))).filter(esArchivo).map((a) => readFileSync(a, 'utf8'))];
  const metas = [...html.replace(/<script\b[\s\S]*?<\/script>/g, '').matchAll(/<meta\b[^>]*>/g)].map((m) => atributos(m[0]));
  const producto = PRODUCTOS[pagina.x];
  for (const [atributo, nombre, archivo] of [['property', 'og:image', producto ? VISTA_PREVIA : 'opengraph-image'], ['name', 'twitter:image', producto ? VISTA_PREVIA : 'twitter-image']]) {
    const esperada = `${anfitrion(pais)}/${pagina.x}${archivo}?`;
    const declaradas = [
      metas.filter((a) => a[atributo] === nombre).map((a) => a.content ?? ''),
      ...cargas.map((c) => [...c.matchAll(new RegExp(`\\{"${atributo}":"${nombre}","content":"([^"]*)"\\}`, 'g'))].map((m) => m[1])),
    ];
    for (const lista of declaradas) {
      if (lista.length !== 1 || !lista[0].startsWith(esperada)) anotar(g, `${rel}: ${nombre} es «${lista.join(' | ')}» y se espera la imagen en voseo «${esperada}…»`);
    }
    const publicada = join(DIST, pais, pagina.x, archivo);
    const dibujada = archivo === VISTA_PREVIA;
    const enVoseo = dibujada ? archivoDe('voseo/es', pagina.x) : join(ORIGEN_VOS, 'es', pagina.x, archivo);
    if (!esArchivo(publicada) || huella(publicada) !== huella(enVoseo)) anotar(g, `${rel}: ${pais}/${pagina.x}${archivo} no es la imagen de la exportación en voseo`);
    // La imagen dibujada sólo cambia en voseo si su título cambia: «Ventas y compras» se lee igual.
    if (dibujada && !producto.titulo['voseo/es']) continue;
    if (huella(enVoseo) === huella(dibujada ? archivoDe('es', pagina.x) : join(ORIGEN, 'es', pagina.x, archivo))) anotar(g, `voseo/es/${pagina.x}${archivo} es la misma imagen que la común, que tutea`);
  }
}

for (const { pais, pagina, rel, bajoEs } of copias) {
  const archivo = join(DIST, rel);
  if (!esArchivo(archivo)) {
    anotar('1 · páginas en su lugar', `falta ${rel}`);
    continue;
  }
  paginasMiradas++;
  if (bajoEs) espanolBajoEsMirado.add(rel);
  const html = readFileSync(archivo, 'utf8');

  const veces = html.split(`/*${MARCA_DEL_GUION}*/`).length - 1;
  if (veces !== 1) anotar('1 · guion del anfitrión', `${rel}: aparece ${veces} veces (se espera 1)`);
  else if (!html.includes(`<head><script>/*${MARCA_DEL_GUION}*/`)) anotar('1 · guion del anfitrión', `${rel}: no está al principio del <head>`);
  else {
    // El guion de la página es EXACTAMENTE el vigente (el que corrige «Español» en br y us), y los distintos que haya se prueban en el grupo 10.
    const cuerpo = /<head><script>(\/\*zy-anfitrion-[^<]*?)<\/script>/.exec(html)?.[1] ?? '';
    if (cuerpo !== GUION_DEL_ANFITRION) anotar('1 · guion del anfitrión', `${rel}: el guion de la página no es el vigente de web-nueva-anfitrion.ts`);
    guionesVistos.set(cuerpo, guionesVistos.get(cuerpo) ?? rel);
  }

  // La página del export que es la fuente de esta copia (en br y us, lo SIN prefijo sale del idioma del país) y la dirección que declara:
  // la de su anfitrión (Portugal: la del dominio principal).
  const idiomaFuente = bajoEs ? 'es' : idiomaDeLaCopia(pais, pagina.idioma);
  const canonica = urlDe(quienDeclara(pais), idiomaFuente, pagina.x);
  const grupo = grupoEsperado(pagina.x);
  const sinGuiones = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
  const etiquetas = etiquetasDelHtml(sinGuiones);

  if (etiquetas.canonicas.length !== 1) anotar('2 · canónica', `${rel}: trae ${etiquetas.canonicas.length} canónicas (se espera 1)`);
  else if (etiquetas.canonicas[0] !== canonica) anotar('2 · canónica', `${rel}: «${etiquetas.canonicas[0]}» y se espera «${canonica}»`);
  if (etiquetas.og.length !== 1) anotar('2 · og:url', `${rel}: trae ${etiquetas.og.length} og:url (se espera 1)`);
  else if (etiquetas.og[0] !== canonica) anotar('2 · og:url', `${rel}: «${etiquetas.og[0]}» y se espera «${canonica}»`);
  for (const d of DOMINIOS_DE_PRUEBA) if (html.includes(d)) anotar('2 · dominios de prueba', `${rel}: nombra «${d}»`);

  // El idioma de la página: el de su país y, ademas, el mismo que el de la página del export de la que sale (lang, título, og:locale, og:image y description).
  const exportFuente = join(origenDe(pais, idiomaFuente), idiomaFuente, pagina.x, 'index.html');
  if (!idiomaDelExport.has(exportFuente)) idiomaDelExport.set(exportFuente, etiquetasDelHtml(readFileSync(exportFuente, 'utf8').replace(/<script\b[\s\S]*?<\/script>/g, '')).idioma);
  let idiomaEsperado = idiomaDelExport.get(exportFuente) as Esperada;
  const dicho = etiquetas.idioma;
  // La portada de un país (`py.zymplo.com/`) conserva lo que Astro tiene: idioma regional, título, descripción y og:locale (Portugal no tiene portada propia).
  const esPortada = pais !== '' && pais !== 'pt' && pagina.idioma === 'es' && pagina.x === '' && !bajoEs;
  if (esPortada) {
    const de = manifiesto.portadas?.[pais];
    const pais_ = getCountry(pais)!;
    if (!de) anotar('2 · portada de país', `${rel}: el manifiesto no trae la portada de Astro de ${pais}`);
    else if (!de.omitida) {
      idiomaEsperado = { ...idiomaEsperado, lang: de.lang, titulo: de.titulo, descripcion: de.descripcion, locale: de.locale, ogTitulo: de.titulo, ogDescripcion: de.descripcion, twTitulo: de.titulo, twDescripcion: de.descripcion };
      // Aparte de lo que dice el manifiesto: el idioma regional es el de countries.ts y el título empieza con la marca y el nombre del país, sin bandera
      // y sin las frases que la casa no puede prometer («…cobra», «…te avisa cuando…»).
      if (dicho.lang !== pais_.locale) anotar('2 · portada de país', `${rel}: <html lang="${dicho.lang}"> y el país es «${pais_.locale}»`);
      if (dicho.locale !== pais_.locale.replace('-', '_')) anotar('2 · portada de país', `${rel}: og:locale «${dicho.locale}» y el país es «${pais_.locale.replace('-', '_')}»`);
      if (!dicho.titulo.startsWith(`Zymplo ${pais_.name} · `) || dicho.titulo.includes(pais_.flag)) anotar('2 · portada de país', `${rel}: el título «${dicho.titulo.slice(0, 60)}» no es el del país (debe empezar con «Zymplo ${pais_.name} · » y no llevar bandera)`);
      for (const [donde, texto] of [['título', dicho.titulo], ['descripción', dicho.descripcion]] as const) {
        if (/\bcobra\b|\bcollects\b|te avisa (cuando|quando)|pings you when/i.test(texto)) anotar('2 · portada de país', `${rel}: ${donde} con una frase que no se puede prometer: «${texto.slice(0, 80)}»`);
      }
    }
    portadasMedidas.set(pais, { titulo: dicho.titulo, descripcion: dicho.descripcion });
  }
  // Argentina, Paraguay y Uruguay: lo que se lee sin JavaScript en la descripción y en el slogan va en voseo; el resto, en tú.
  const deVos = PAISES_DE_VOS.includes(pais) && idiomaFuente === 'es';
  const par = deVos ? DESCRIPCION_EN_VOSEO[pagina.x] : undefined;
  if (par) idiomaEsperado = { ...idiomaEsperado, descripcion: par[1], ogDescripcion: par[1], twDescripcion: par[1] };
  if (deVos) {
    idiomaEsperado = { ...idiomaEsperado, imagen: idiomaEsperado.imagen.replace(`${SITIO}/es/`, `${anfitrion(pais)}/`) };
    comprobarImagenes(rel, html, pagina, pais);
  }
  // En las páginas de producto, `og:image` y `twitter:image` son la dibujada: la misma carpeta que la del export, otro archivo y su huella.
  if (PRODUCTOS[pagina.x]) idiomaEsperado = { ...idiomaEsperado, imagen: direccionNueva(idiomaEsperado.imagen, deVos ? 'voseo/es' : idiomaFuente, pagina.x) };
  if (idiomaFuente === 'es') {
    const [si, no] = deVos ? [SLOGAN_DE_VOS, SLOGAN_DE_TU] : [SLOGAN_DE_TU, SLOGAN_DE_VOS];
    for (const texto of [html, ...pagina.txt.map((n) => readFileSync(join(DIST, rel.replace(/index\.html$/, n)), 'utf8'))]) {
      if (no.some((forma) => texto.includes(forma))) anotar('2 · voseo', `${rel}: el slogan de los datos estructurados no es el de su país`);
    }
    if (!si.some((forma) => html.includes(forma))) anotar('2 · voseo', `${rel}: falta el slogan de los datos estructurados de su país`);
  }
  if (!dicho.lang.toLowerCase().startsWith(idiomaFuente)) anotar('2 · idioma de la página', `${rel}: <html lang="${dicho.lang}"> y la página debe salir en «${idiomaFuente}»`);
  if (!dicho.locale.toLowerCase().startsWith(`${idiomaFuente}_`)) anotar('2 · idioma de la página', `${rel}: og:locale «${dicho.locale}» y la página debe salir en «${idiomaFuente}»`);
  for (const campo of ['lang', 'titulo', 'locale', 'imagen', 'descripcion', 'ogTitulo', 'ogDescripcion', 'twTitulo', 'twDescripcion'] as const) {
    if (dicho[campo] !== idiomaEsperado[campo]) anotar('2 · idioma de la página', `${rel}: ${campo} «${dicho[campo].slice(0, 50)}» y ${esPortada ? 'la portada de Astro' : `el export en ${idiomaFuente}`} dice «${idiomaEsperado[campo].slice(0, 50)}»`);
  }
  if (PRODUCTOS[pagina.x] && dicho.twImagen !== idiomaEsperado.imagen) anotar('2 · idioma de la página', `${rel}: twitter:image «${dicho.twImagen}» y se espera la dibujada «${idiomaEsperado.imagen}»`);
  idiomasMirados++;

  // El grupo de alternates: completo, sin códigos repetidos, cada uno a su dirección y a un archivo que existe.
  const codigos = etiquetas.alternates.map((a) => a.codigo);
  // Y los 14 locales de countries.ts + x-default, sin faltar ninguno (lo que `check-seo.ts` exige en las portadas de Astro y no puede ver acá).
  for (const l of [...LOCALES, 'x-default']) if (!codigos.includes(l)) anotar('2 · los 14 locales', `${rel}: falta el locale «${l}»`);
  if (codigos.length !== ALTERNATES_ESPERADOS) anotar('2 · grupo de alternates', `${rel}: trae ${codigos.length} alternates y se esperan ${ALTERNATES_ESPERADOS}`);
  for (const c of new Set(codigos.filter((c, i) => codigos.indexOf(c) !== i))) anotar('2 · grupo de alternates', `${rel}: el código «${c}» está repetido`);
  for (const e of grupo) {
    const hay = etiquetas.alternates.filter((a) => a.codigo === e.codigo);
    if (hay.length === 0) anotar('2 · grupo de alternates', `${rel}: falta «${e.codigo}»`);
    else if (hay.every((a) => a.href !== e.href)) anotar('2 · grupo de alternates', `${rel}: «${e.codigo}» apunta a «${hay[0].href}» y se espera «${e.href}»`);
  }
  for (const a of etiquetas.alternates) {
    if (!grupo.some((e) => e.codigo === a.codigo)) anotar('2 · grupo de alternates', `${rel}: sobra el código «${a.codigo}»`);
    alternatesMirados++;
    const destino = archivoDeUrl(a.href);
    if (!destino || !esArchivo(destino)) anotar('2 · alternates sin archivo', `${rel}: «${a.codigo}» → «${a.href}» no es un archivo de dist/`);
  }

  // La carga de React dentro del HTML: lo mismo que las etiquetas, una sola vez, y nada viejo en una copia de país.
  const flujo = flujoDelHtml(html);
  compararCarga(rel, metadatosDeLaCarga(flujo.toString('utf8')), pais, canonica, grupo, idiomaEsperado);
  cargasMiradas++;
  if ((html.match(/rel\\?":\\?"canonical/g) ?? []).length !== 1) anotar('2 · carga de React', `${rel}: la carga trae la canónica ${(html.match(/rel\\?":\\?"canonical/g) ?? []).length} veces (se espera 1)`);
  if (pais && pais !== 'pt' && VIEJA_DEL_PRINCIPAL.test(html)) anotar('2 · carga de React', `${rel}: queda una canónica u og:url de https://zymplo.com/ dentro de una copia de país`);

  // Lo mismo en cada `.txt` de la página, y la forma de la carga (sus filas y sus textos de largo declarado) igual a la del export.
  const idiomaDe = idiomaFuente;
  const exportHtml = join(origenDe(pais, idiomaDe), idiomaDe, pagina.x, 'index.html');
  if (!formaDelExport.has(exportHtml)) formaDelExport.set(exportHtml, formaDe(flujoDelHtml(readFileSync(exportHtml, 'utf8'))));
  const formaHtml = formaDe(flujo);
  if (formaHtml === null || formaHtml !== formaDelExport.get(exportHtml)) anotar('9 · forma de la carga de React', `${rel}: la carga de React ya no tiene la forma del export (filas o textos de largo declarado)`);
  else formasIguales++;
  for (const nombre of pagina.txt) {
    const relTxt = `${rel.replace(/index\.html$/, '')}${nombre}`;
    const archivoTxt = join(DIST, relTxt);
    if (!esArchivo(archivoTxt)) {
      anotar('1 · páginas en su lugar', `falta ${relTxt}`);
      continue;
    }
    const bytes = readFileSync(archivoTxt);
    const texto = bytes.toString('utf8');
    compararCarga(relTxt, metadatosDeLaCarga(texto), pais, canonica, grupo, idiomaEsperado);
    cargasMiradas++;
    if ((texto.match(/"rel":"canonical"/g) ?? []).length !== 1) anotar('2 · carga de React', `${relTxt}: trae la canónica ${(texto.match(/"rel":"canonical"/g) ?? []).length} veces (se espera 1)`);
    if (pais && pais !== 'pt' && VIEJA_DEL_PRINCIPAL.test(texto)) anotar('2 · carga de React', `${relTxt}: queda una canónica u og:url de https://zymplo.com/ dentro de una copia de país`);
    for (const firma of FIRMAS_VIEJAS) if (texto.includes(firma)) anotar('3 · firma vieja', `${relTxt}: trae la firma de antes «${firma}»`);
    const origenTxt = join(origenDe(pais, idiomaDe), idiomaDe, pagina.x, nombre);
    if (!formaDelExport.has(origenTxt)) formaDelExport.set(origenTxt, formaDe(readFileSync(origenTxt)));
    const forma = formaDe(bytes);
    if (forma === null || forma !== formaDelExport.get(origenTxt)) anotar('9 · forma de la carga de React', `${relTxt}: la carga de React ya no tiene la forma del export (filas o textos de largo declarado)`);
    else formasIguales++;
  }

  for (const cifra of CIFRAS_PROHIBIDAS) if (html.includes(cifra)) anotar('3 · cifras prohibidas', `${rel}: trae una cifra de la lista`);
  for (const firma of FIRMAS_VIEJAS) if (html.includes(firma)) anotar('3 · firma vieja', `${rel}: trae la firma de antes «${firma}»`);
  for (const numero of NUMEROS_PROHIBIDOS) if (html.includes(numero)) anotar('3 · números prohibidos', `${rel}: trae un número de la lista (no se imprime)`);

  // La voz del eslogan en toda la página (título y texto): vos en los países de vos, tú en el resto del español.
  if (idiomaFuente === 'es') {
    const [si, no] = (PAISES_DE_VOS.includes(pais) ? [ESLOGAN.es_voseo, ESLOGAN.es] : [ESLOGAN.es, ESLOGAN.es_voseo]).map((e) => e.split('.')[0]);
    if (!sinGuiones.includes(si)) anotar('2 · voseo', `${rel}: no dice «${si}» sin ejecutar JavaScript`);
    if (sinGuiones.includes(no)) anotar('2 · voseo', `${rel}: dice «${no}», la voz de otro país`);
  }

  // Los `<script src>`: se leen de la etiqueta que abre cada guion, sin mirar lo que hay adentro.
  for (const m of html.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script>/g)) {
    const src = decodificar(/\ssrc="([^"]*)"/.exec(m[1])?.[1] ?? '');
    if (!src.startsWith('/') || src.startsWith('//')) continue;
    archivosPedidos++;
    pedirTrozo(pais, src, rel);
  }
  // Y los trozos que nombra la carga de React (dentro del HTML y en sus `.txt`).
  for (const texto of [html, ...pagina.txt.map((n) => join(DIST, rel.replace(/index\.html$/, n))).filter(esArchivo).map((a) => readFileSync(a, 'utf8'))]) {
    for (const m of texto.matchAll(/\/_next\/static\/chunks\/[^"'\\\s?#<>]+\.(?:js|css)/g)) pedirTrozo(pais, m[0], rel);
  }

  // En lo que queda, sólo se miran los atributos de etiquetas; el texto de los guiones incrustados no cuenta.
  for (const m of sinGuiones.matchAll(/\s(href|src|poster)="(\/[^"]*)"/g)) {
    const destino = m[2].replace(/&amp;/g, '&');
    if (destino.startsWith('//')) continue;
    const limpia = destino.split('#')[0].split('?')[0];
    const esPagina = m[1] === 'href' && !/\.[a-z0-9]+$/i.test(limpia) && !limpia.startsWith('/_next/');
    if (esPagina) {
      enlacesMirados++;
      if (!limpia.endsWith('/')) anotar('4 · enlaces sin barra final', `${rel}: «${limpia}» (en un subdominio de país termina en una página que no existe)`);
    } else archivosPedidos++;
    if (!existeParaElNavegador(pais, destino)) anotar('4 · enlaces y archivos que no existen', `${rel}: «${limpia}» no existe en ${pais || 'la raíz'}`);
  }
  for (const m of sinGuiones.matchAll(/\ssrc[sS]et="([^"]*)"/g)) {
    for (const parte of m[1].split(',')) {
      const destino = parte.trim().split(/\s+/)[0];
      if (!destino.startsWith('/')) continue;
      archivosPedidos++;
      if (!existeParaElNavegador(pais, destino)) anotar('4 · enlaces y archivos que no existen', `${rel}: «${destino}» (srcset) no existe en ${pais || 'la raíz'}`);
    }
  }
}

// 4 · (cierre) Lo que el JavaScript pedido va a buscar después (carga diferida): en cada sitio, siguiendo de trozo en trozo.
const referenciasDe = new Map<string, string[]>();
for (const [pais, cola] of trozosPedidos) {
  for (const ruta of cola) {
    // `cola` es un Set: lo que se agrega mientras se recorre también se recorre.
    if (!ruta.endsWith('.js') || !existeParaElNavegador(pais, ruta)) continue;
    const archivo = join(DIST, pais, ruta);
    const { dev, ino } = statSync(archivo);
    const clave = `${dev}:${ino}`;
    if (!referenciasDe.has(clave)) referenciasDe.set(clave, [...readFileSync(archivo, 'utf8').matchAll(/["'](static\/chunks\/[^"'\\\s]+\.(?:js|css))["']/g)].map((m) => `/_next/${m[1]}`));
    for (const otro of referenciasDe.get(clave)!) pedirTrozo(pais, otro, ruta);
  }
}

// 2 · (cierre) Las portadas de los países no colapsan a una sola: cada una con su título y su descripción, distintos entre sí y de los de la raíz.
{
  const g = '2 · portada de país';
  const porTitulo = new Map<string, string[]>();
  const porDescripcion = new Map<string, string[]>();
  for (const [pais, v] of portadasMedidas) {
    porTitulo.set(v.titulo, [...(porTitulo.get(v.titulo) ?? []), pais]);
    porDescripcion.set(v.descripcion, [...(porDescripcion.get(v.descripcion) ?? []), pais]);
  }
  for (const [t, paises] of porTitulo) if (paises.length > 1) anotar(g, `${paises.join(', ')} tienen el mismo título «${t.slice(0, 60)}»`);
  for (const [d, paises] of porDescripcion) if (paises.length > 1) anotar(g, `${paises.join(', ')} tienen la misma descripción «${d.slice(0, 60)}»`);
  const esperadas = COUNTRY_SLUGS.filter((s) => s !== 'pt' && !manifiesto.portadas?.[s]?.omitida).length;
  if (portadasMedidas.size !== COUNTRY_SLUGS.length - 1) anotar(g, `se midieron ${portadasMedidas.size} portadas de país y se esperan ${COUNTRY_SLUGS.length - 1}`);
  if (new Set([...portadasMedidas.values()].map((v) => v.titulo)).size < esperadas) anotar(g, `los títulos de las portadas de país no son ${esperadas} distintos`);
  const raiz = readFileSync(join(DIST, 'index.html'), 'utf8');
  const tituloRaiz = decodificar(/<title>([^<]*)<\/title>/.exec(raiz)?.[1] ?? '');
  for (const [pais, v] of portadasMedidas) if (v.titulo === tituloRaiz) anotar(g, `la portada de ${pais} tiene el título de la raíz`);
}

// 5 · La copia de cada país es la de la raíz: igual, o (las páginas) igual salvo canónica, og:url y alternates.
let comparados = 0;
let comparadosNormalizados = 0;
const normalizadoDeLaRaiz = new Map<string, string>();
for (const pais of COUNTRY_SLUGS) {
  for (const p of piezas) {
    if (pais === 'pt' && p.deEspanol) continue;
    // En br y us lo SIN prefijo sale del árbol de su idioma: se compara con esa copia de la raíz (`pt/…`, `en/…`), no con la española.
    const origenEnRaiz = p.deEspanol && pais !== 'pt' && IDIOMA_PROPIO[pais] ? `${IDIOMA_PROPIO[pais]}/${p.destino}` : p.destino;
    const enPais = join(DIST, pais, p.destino);
    // En los países de vos el español no es el de la raíz: es el de la exportación en voseo.
    const deVos = p.deEspanol && PAISES_DE_VOS.includes(pais);
    const enRaiz = deVos ? join(ORIGEN_VOS, 'es', p.destino) : join(DIST, origenEnRaiz);
    if (!esArchivo(enRaiz)) {
      if (pais === COUNTRY_SLUGS[0]) anotar('5 · archivos de la web nueva', `falta ${p.destino} en la raíz`);
      continue;
    }
    if (!esArchivo(enPais)) {
      anotar('5 · copia por país', `falta ${pais}/${p.destino}`);
      continue;
    }
    comparados++;
    const a = statSync(enRaiz);
    const b = statSync(enPais);
    const mismoArchivo = a.ino === b.ino && a.dev === b.dev;
    if (archivosDePagina.has(origenEnRaiz) && pais !== 'pt') {
      // Una página de país declara la dirección del país: no puede ser el mismo archivo que el de la raíz.
      if (mismoArchivo) {
        anotar('5 · copia por país', `${pais}/${p.destino} es el mismo archivo que el de la raíz: su canónica no puede ser la del país`);
        continue;
      }
      const clave = `${deVos ? 'voseo:' : ''}${origenEnRaiz}`;
      if (!normalizadoDeLaRaiz.has(clave)) {
        const original = readFileSync(enRaiz, 'utf8');
        // La exportación todavía no tiene el guion del anfitrión (la raíz sí).
        // La de voseo se lee de la exportación: se le pone la misma `og:image` que publica el paso (la raíz ya la tiene).
        normalizadoDeLaRaiz.set(clave, normalizar(deVos ? conVistaPrevia(original.replace('<head>', () => `<head><script>${GUION_DEL_ANFITRION}</script>`), 'voseo/es', p.destino.replace(/[^/]*$/, '')) : original));
      }
      comparadosNormalizados++;
      // En los países de vos la imagen para compartir es la de su país (se mide en el grupo 2): se le devuelve la de la exportación.
      const publicado = sinCanalPropio(readFileSync(enPais, 'utf8'), pais);
      const comparable = deVos ? publicado.replace(new RegExp(`https://${pais}\\.zymplo\\.com/((?:[a-z]+/)?(?:(?:opengraph|twitter)-image|vista-previa\\.png))`, 'g'), `${SITIO}/es/$1`) : publicado;
      if (normalizar(comparable) !== normalizadoDeLaRaiz.get(clave)) anotar('5 · copia por país', `${pais}/${p.destino} no es igual al de ${deVos ? 'la exportación en voseo' : 'la raíz'}, ni siquiera normalizando canónica, og:url y alternates`);
      continue;
    }
    if (mismoArchivo) continue; // enlace duro: es el mismo archivo
    if (a.size !== b.size || huella(enRaiz) !== huella(enPais)) anotar('5 · copia por país', `${pais}/${p.destino} no es igual al de la raíz`);
  }
}

// 5 · (br y us) El español bajo `es/` es el de la raíz: lo que no es página, el mismo archivo; las páginas, iguales salvo canónica, og:url y alternates.
//     Es lo único que las separa del español de la raíz: su dirección (`br.zymplo.com/es/zymplo/`), y no la de otro idioma.
let espanolComparado = 0;
for (const pais of COUNTRY_SLUGS) {
  if (pais === 'pt' || !IDIOMA_PROPIO[pais]) continue;
  for (const p of piezas) {
    if (!p.deEspanol) continue;
    const enRaiz = join(DIST, p.destino);
    const enPais = join(DIST, pais, 'es', p.destino);
    if (!esArchivo(enRaiz)) continue; // ya anotado arriba
    if (!esArchivo(enPais)) {
      anotar('5 · español de br y us', `falta ${pais}/es/${p.destino}`);
      continue;
    }
    espanolComparado++;
    const a = statSync(enRaiz);
    const b = statSync(enPais);
    const mismoArchivo = a.ino === b.ino && a.dev === b.dev;
    if (archivosDePagina.has(p.destino)) {
      if (mismoArchivo) {
        anotar('5 · español de br y us', `${pais}/es/${p.destino} es el mismo archivo que el de la raíz: su canónica no puede ser la del dominio principal`);
        continue;
      }
      if (!normalizadoDeLaRaiz.has(p.destino)) normalizadoDeLaRaiz.set(p.destino, normalizar(readFileSync(enRaiz, 'utf8')));
      if (normalizar(sinCanalPropio(readFileSync(enPais, 'utf8'), pais)) !== normalizadoDeLaRaiz.get(p.destino)) anotar('5 · español de br y us', `${pais}/es/${p.destino} no es igual al español de la raíz, ni siquiera normalizando canónica, og:url y alternates`);
    } else if (!mismoArchivo && (a.size !== b.size || huella(enRaiz) !== huella(enPais))) anotar('5 · español de br y us', `${pais}/es/${p.destino} no es igual al de la raíz`);
  }
}

// 10 · El guion del anfitrión hace lo que dice, probado de verdad: se EJECUTA (cada texto distinto que traen las páginas) contra un documento de mentira
//      que guarda los oyentes y unos enlaces con su `href`, y se mira qué `href` queda al tocar. Sin esto el guion sería un texto que nadie corrió.
type Ancla = { attrs: Record<string, string>; getAttribute: (n: string) => string | null; hasAttribute: (n: string) => boolean; setAttribute: (n: string, v: string) => void; closest: (s: string) => Ancla | null };
const nuevaAncla = (href: string, hreflang?: string): Ancla => {
  const a: Ancla = {
    attrs: { href, ...(hreflang ? { hreflang } : {}) },
    getAttribute: (n) => a.attrs[n] ?? null,
    hasAttribute: (n) => n in a.attrs,
    setAttribute: (n, v) => void (a.attrs[n] = v),
    closest: (s) => (s === 'a[href]' ? a : null),
  };
  return a;
};
/** Ejecuta `guion` en `host` estando en `camino`; devuelve lo que guardó, cuántos oyentes instaló y el `href` en que queda cada enlace al tocarlo. */
function correrGuion(guion: string, host: string, camino: string, enlaces: [string, string?][]) {
  const oyentes: Record<string, ((v: unknown) => void)[]> = {};
  const guardado = new Map<string, string>();
  const contexto = {
    location: { hostname: host, pathname: camino },
    window: { localStorage: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) } },
    document: { addEventListener: (t: string, f: (v: unknown) => void, captura: unknown) => void (captura === true ? (oyentes[t] ??= []).push(f) : undefined) },
  };
  runInNewContext(guion, contexto, { timeout: 2000 });
  const tipos = Object.keys(oyentes);
  // Un gesto real dispara varios eventos SEGUIDOS sobre el MISMO enlace (pointerdown y después click; en el teléfono, touchstart antes): la
  // corrección ya hecha por uno no puede cambiar lo que hace el siguiente. Se prueba cada evento solo, cada gesto y todo dos veces seguido;
  // los resultados tienen que ser todos el mismo `href`.
  const gestos: string[][] = [...tipos.map((t) => [t]), ['pointerdown', 'click'], ['touchstart', 'pointerdown', 'click'], ['pointerdown', 'auxclick'], ['contextmenu', 'click'], ['click', 'click'], [...tipos, ...tipos]];
  const queda = enlaces.map(([href, hl]) => {
    const resultados = new Set<string>();
    for (const gesto of gestos) {
      const a = nuevaAncla(href, hl);
      for (const tipo of gesto) for (const f of oyentes[tipo] ?? []) f({ target: a });
      resultados.add(a.attrs.href);
    }
    return tipos.length ? [...resultados].join(' | ') : href;
  });
  return { pais: guardado.get('zymplo-pais') ?? null, tipos, queda };
}
const SEIS = ['', 'zymplo/', 'zybiz/', 'zychat/', 'zycall/', 'zymap/'];
/** [host, página en la que se está, enlace (href, hreflang), href que debe quedar]. `=` = no cambia. */
type Caso = [string, string, [string, string?], string];
const casosDelGuion: Caso[] = [];
for (const [host, propio, otro] of [['br.zymplo.com', 'pt', 'en'], ['zymplo.com.br', 'pt', 'en'], ['www.zymplo.com.br', 'pt', 'en'], ['us.zymplo.com', 'en', 'pt']] as const) {
  const lang = (i: string) => (i === 'pt' ? 'pt-BR' : i);
  for (const x of SEIS) {
    // Desde la página del idioma del país (sin prefijo y con prefijo): «Español» lleva a /es/ de la misma página; lo demás no cambia.
    for (const camino of [`/${x}`, `/${propio}/${x}`, `/${otro}/${x}`]) {
      casosDelGuion.push([host, camino, [`/${x}`, 'es'], `/es/${x}`]);
      casosDelGuion.push([host, camino, [`/${propio}/${x}`, lang(propio)], '=']);
      casosDelGuion.push([host, camino, [`/${otro}/${x}`, lang(otro)], '=']);
      casosDelGuion.push([host, camino, [`/${propio}/${x}`], '=']); // un enlace de navegación del idioma propio, sin hreflang
    }
    // Un enlace sin hreflang a la ruta sin prefijo, estando fuera de /es/, no se toca (no es el control de idioma).
    casosDelGuion.push([host, `/${propio}/${x}`, [`/${x}`], '=']);
    // Desde /es/…: todo enlace a las 6 rutas se queda en español; el control vuelve a su idioma sin prefijo y al otro con prefijo.
    casosDelGuion.push([host, `/es/${x}`, [`/${x}`], `/es/${x}`]);
    casosDelGuion.push([host, `/es/${x}`, [`/${x}`, 'es'], `/es/${x}`]);
    casosDelGuion.push([host, `/es/${x}`, [`/${propio}/${x}`, lang(propio)], `/${x}`]);
    casosDelGuion.push([host, `/es/${x}`, [`/${otro}/${x}`, lang(otro)], '=']);
    casosDelGuion.push([host, `/es/${x}`, [`/${x}#precios`], `/es/${x}#precios`]);
    casosDelGuion.push([host, `/es/${x}`, [`/${x}?necesidad=a&actividad=b#c`], `/es/${x}?necesidad=a&actividad=b#c`]);
  }
  // Lo que nunca se toca, ni dentro de /es/.
  for (const href of ['#precios', 'https://zymplo.com/legal/privacy/', 'https://zymplo.com/zybiz/', '/oficios/', '/legal/privacy/', '/zybiz', '/_next/static/x.js', '/es/zybiz/', 'mailto:x@zymplo.com', '/zybiz/otra/'])
    casosDelGuion.push([host, '/es/zybiz/', [href], '=']);
}
// Los demás dominios (el principal, Paraguay, México… y Portugal, que queda afuera) no cambian nada: ni oyentes ni enlaces.
const casosSinCambio: [string, string][] = [['zymplo.com', '/zybiz/'], ['zymplo.com', '/es/zybiz/'], ['py.zymplo.com', '/zybiz/'], ['mx.zymplo.com', '/zybiz/'], ['zymplo.com.py', '/zybiz/'], ['pt.zymplo.com', '/zybiz/'], ['pt.zymplo.com', '/es/zybiz/'], ['otro-dominio.com', '/zybiz/']];
let casosDelGuionMirados = 0;
if (guionesVistos.size === 0) anotar('10 · guion del anfitrión', 'ninguna página trae el guion del anfitrión');
for (const [guion, deQuePagina] of guionesVistos) {
  const g = '10 · guion del anfitrión';
  if (/location\s*\.\s*(replace|assign|href\s*=)|window\.location\s*=|\.reload\s*\(|history\.(push|replace)State/.test(guion)) anotar(g, `${deQuePagina}: el guion navega por su cuenta (location.replace/assign/href, reload o history): un dominio de país nunca redirige`);
  try {
    // País guardado: sólo en los dominios de país, y sólo si no había uno.
    for (const [host, pais] of [['br.zymplo.com', 'br'], ['us.zymplo.com', 'us'], ['py.zymplo.com', 'py'], ['pt.zymplo.com', 'pt'], ...Object.entries(DOMINIOS_DE_PAIS).map(([d, c]) => [d, c])] as [string, string][]) {
      const r = correrGuion(guion, host, '/', []);
      if (r.pais !== pais) anotar(g, `${deQuePagina}: en ${host} guarda el país «${r.pais}» y se espera «${pais}»`);
    }
    for (const [host, camino] of casosSinCambio) {
      const r = correrGuion(guion, host, camino, [['/zybiz/', 'es'], ['/pt/zybiz/', 'pt-BR'], ['/zybiz/']]);
      casosDelGuionMirados++;
      if (r.tipos.length > 0 || r.queda.join(',') !== '/zybiz/,/pt/zybiz/,/zybiz/') anotar(g, `${deQuePagina}: en ${host}${camino} el guion no debería tocar nada y instaló ${r.tipos.length} oyentes / dejó «${r.queda.join(',')}»`);
    }
    const sinPais = correrGuion(guion, 'zymplo.com', '/', []);
    if (sinPais.pais !== null) anotar(g, `${deQuePagina}: en zymplo.com guarda un país («${sinPais.pais}»): ahí no debe guardar nada`);
    for (const [host, camino, [href, hl], esperado] of casosDelGuion) {
      const r = correrGuion(guion, host, camino, [[href, hl]]);
      casosDelGuionMirados++;
      const debe = esperado === '=' ? href : esperado;
      if (r.queda[0] !== debe) anotar(g, `${deQuePagina}: en ${host}${camino} el enlace «${href}»${hl ? ` (hreflang ${hl})` : ''} queda en «${r.queda[0]}» y se espera «${debe}»`);
    }
    // El control a mano, con los tres gestos: en br, desde /zybiz/, «Español» (clic, clic del medio y menú contextual) → /es/zybiz/.
    const r = correrGuion(guion, 'br.zymplo.com', '/zybiz/', [['/zybiz/', 'es']]);
    for (const tipo of ['click', 'auxclick', 'contextmenu', 'pointerdown', 'touchstart']) if (!r.tipos.includes(tipo)) anotar(g, `${deQuePagina}: no escucha «${tipo}» (el enlace tiene que corregirse antes de cualquier forma de abrirlo)`);
  } catch (e) {
    anotar(g, `${deQuePagina}: el guion no corre: ${String(e).slice(0, 120)}`);
  }
}

// 6 · El mapa del sitio.
const mapa = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const lugares = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if ((mapa.match(/<url>/g) ?? []).length !== (mapa.match(/<\/url>/g) ?? []).length) anotar('6 · mapa del sitio', 'las etiquetas <url> no cierran');
if (!mapa.trimEnd().endsWith('</urlset>')) anotar('6 · mapa del sitio', 'no termina en </urlset>');
if (new Set(lugares).size !== lugares.length) anotar('6 · mapa del sitio', `repite ${lugares.length - new Set(lugares).size} direcciones`);
for (const pagina of paginas) if (!lugares.includes(pagina.canonica)) anotar('6 · mapa del sitio', `falta ${pagina.canonica}`);
// Las portadas de país con dirección propia están en el mapa; la de Portugal no (declara `https://zymplo.com/pt/`, que ya está).
for (const s of COUNTRY_SLUGS) {
  const portada = `https://${s}.zymplo.com/`;
  if (s === 'pt') {
    if (lugares.includes(portada)) anotar('6 · mapa del sitio', `está ${portada}, que no es su dirección: Portugal declara https://zymplo.com/pt/`);
  } else if (!lugares.includes(portada)) anotar('6 · mapa del sitio', `falta la portada de país ${portada}`);
}

// 7 · Lo de Astro, igual que antes.
const reemplazados = new Set(manifiesto.reemplazados);
const permitidos = new Set(['index.html', '404.html', ...COUNTRY_SLUGS.map((s) => `${s}/index.html`)]);
for (const r of reemplazados) if (!permitidos.has(r)) anotar('7 · lo de Astro', `se reemplazó «${r}», que no es una portada ni la página de «no encontrada»`);
let iguales = 0;
for (const [rel, antes] of Object.entries(manifiesto.antes)) {
  if (reemplazados.has(rel) || rel === 'sitemap.xml') continue;
  const archivo = join(DIST, rel);
  if (!esArchivo(archivo)) anotar('7 · lo de Astro', `desapareció ${rel}`);
  else if (huella(archivo) !== antes) anotar('7 · lo de Astro', `cambió ${rel}`);
  else iguales++;
}

// 7b · La página de «no encontrada» es la del export: igual byte a byte, en los tres idiomas y con el guion del tema dentro del <head>.
{
  const publicada = join(DIST, '404.html');
  const delExport = join(ORIGEN, '404.html');
  if (!esArchivo(publicada) || !esArchivo(delExport)) anotar('7b · página de «no encontrada»', 'falta dist/404.html o el 404.html del export');
  else {
    const html = readFileSync(publicada, 'utf8');
    if (huella(publicada) !== huella(delExport)) anotar('7b · página de «no encontrada»', 'dist/404.html no es el 404.html del export');
    for (const l of ['es', 'pt-BR', 'en']) if (!new RegExp(`<li[^>]*lang="${l}"`).test(html)) anotar('7b · página de «no encontrada»', `no trae su línea en ${l}`);
    if (/Zymplo Brasil|Portugal em breve/.test(html)) anotar('7b · página de «no encontrada»', 'sigue diciendo «Zymplo Brasil» o «Portugal em breve» (es la de Astro)');
    // El guion va DENTRO del <head>: el navegador lo corre antes de empezar el <body>, así que el primer cuadro ya sale en el tema elegido.
    const cabeza = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
    if (!cabeza.includes('zymplo-theme')) anotar('7b · página de «no encontrada»', 'el <head> no trae el guion del tema (zymplo-theme)');
  }
}

// 8 · El archivo de prueba del 21-dic.
if (existsSync(join(DIST, 'zy-canario-2112')) || existsSync(join(DIST, 'py', 'zy-canario-2112'))) anotar('8 · archivo de prueba', 'sigue la carpeta zy-canario-2112');

const grupos = Object.keys(fallas).sort();
if (grupos.length > 0) {
  for (const g of grupos) {
    console.error(`❌ check-web-nueva · ${g}: ${fallas[g].length}`);
    for (const d of fallas[g].slice(0, 12)) console.error(`     ${d}`);
  }
  process.exit(1);
}
console.log(
  `✅ check-web-nueva: ${paginasMiradas} páginas (${paginas.length} × ${sitios.length} sitios, sin el español de Portugal, más ${espanolBajoEsMirado.size} de español bajo es/ en ${[...new Set([...espanolBajoEsMirado].map((r) => r.split('/')[0]))].join(' y ')}) · ` +
    `cada una con su canónica y su og:url (una sola vez) y su grupo de ${ALTERNATES_ESPERADOS} alternates (${alternatesMirados} direcciones, todas a un archivo de dist/) · ` +
    `${idiomasMirados} páginas en su idioma (lang, título, og:locale, og:image y description del export; las ${portadasMedidas.size} portadas de país con el idioma y el título de Astro, todos distintos), ${cargasMiradas} cargas de React (HTML y .txt) coinciden con las etiquetas, ${formasIguales} con la forma del export · ` +
    `${enlacesMirados} enlaces a página y ${archivosPedidos} archivos pedidos, todos existen · ${comparados} copias de país iguales a la raíz (${comparadosNormalizados} páginas normalizadas) · ` +
    `${espanolComparado} archivos del español bajo es/ iguales a los de la raíz · guion del anfitrión: ${guionesVistos.size} texto(s) distinto(s), ${casosDelGuionMirados} casos ejecutados · ` +
    `mapa: ${lugares.length} direcciones · ${iguales} archivos de Astro sin cambios · ${reemplazados.size} portadas reemplazadas`,
);
