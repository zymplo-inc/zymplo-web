/**
 * Deja en cada portada sólo los rubros que se pueden usar hoy (`rubros-usables.ts`), con su número y la fecha de la medición.
 *
 * La fuente de la web nueva no está en este repo, así que, como `agrupar-comercios.ts`, cambia lo armado en `dist/`:
 *   1. la lista `familias` de la carga de React (HTML y `.txt`), sus `destacados` y el `total`;
 *   2. las sugerencias y los ejemplos de la primera pantalla, en el HTML y en los trozos de JavaScript;
 *   3. la cifra: dice cuántos funcionan y desde cuándo, en es, pt y en;
 *   4. en las portadas de un país, el enlace de un rubro nuevo va a su página del dominio principal;
 *   5. la familia de herramientas se nombra sin decir cuántas son (`sin-cifra-de-herramientas.ts`).
 * Los trozos que cambian se publican con otro nombre (la huella de su contenido): el navegador guarda los viejos.
 *
 * Corre después de `agrupar-comercios.ts` y antes de `check-rubros.ts`. Termina con error si un archivo no trae lo que espera.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { COUNTRY_SLUGS } from '../src/data/countries';
import { CATALOGO, FRASE, NUEVOS, SUGERIDOS, TOTAL, USABLES, nombreDe } from './rubros-usables';
import type { Idioma } from './portales-rubros';
import { DOMINIOS_DE_PAIS } from './web-nueva-anfitrion';
import { sinCifraDeHerramientas } from './sin-cifra-de-herramientas';

const DIST = join(process.cwd(), 'dist');

function fallar(mensaje: string): never {
  console.error(`❌ poner-rubros-usables: ${mensaje}`);
  process.exit(1);
}

type Rubro = { id: string; n: string; caso: string; b: string };
type Directorio = { familias: { id: string; icono: string; nombre: string; rubros: Rubro[] }[]; destacados: string[]; total: number; pagina: string };

const recorrer = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'rubros' ? [] : recorrer(join(dir, e.name))) : [join(dir, e.name)]));
/** Puede ser un enlace duro compartido con otra portada: se escribe un archivo propio. */
const escribir = (ruta: string, texto: string) => {
  unlinkSync(ruta);
  writeFileSync(ruta, texto);
};
const langDe = (html: string, de: string): Idioma => {
  const l = html.match(/<html\b[^>]*\slang="(es|pt|en)/)?.[1] as Idioma | undefined;
  return l ?? fallar(`${de}: no dice su idioma`);
};

// El nombre de cada rubro sugerido, por idioma, tal como está en el directorio exportado (sin marca de país).
const exportados = JSON.parse(readFileSync(join(process.cwd(), 'web-nueva', 'rubros.json'), 'utf8')) as Record<Idioma, Record<string, { rubros: { id: string; n: string; caso: string }[] }>>;
const nombreSugerido = (id: string, idioma: Idioma) => exportados[idioma].otro.rubros.find((r) => r.id === id)?.n ?? nombreDe(id, idioma);

function filtrarDirectorio(d: Directorio, idioma: Idioma): Directorio {
  const familias = d.familias.map((f) => ({ ...f, rubros: f.rubros.filter((r) => USABLES.has(r.id)) }));
  for (const id of NUEVOS) {
    const nuevo = CATALOGO.rubros[id];
    let familia = familias.find((f) => f.id === nuevo.familia);
    if (!familia) {
      const { icono, nombre } = CATALOGO.familias[nuevo.familia] ?? fallar(`«${id}»: no está la familia «${nuevo.familia}»`);
      familia = { id: nuevo.familia, icono, nombre: nombre[idioma], rubros: [] };
      // Las familias que la portada no traía van antes de la última (mensajes y llamadas).
      familias.splice(familias.length - 1, 0, familia);
    }
    familia.rubros.push({ id, n: nuevo.n[idioma], caso: nuevo.caso, b: nuevo.b[idioma] });
  }
  const llenas = familias.filter((f) => f.rubros.length);
  const hay = llenas.reduce((n, f) => n + f.rubros.length, 0);
  if (hay !== TOTAL) fallar(`el directorio quedó con ${hay} rubros y la medición dice ${TOTAL}`);
  return { familias: llenas, destacados: d.destacados.filter((id) => USABLES.has(id)), total: TOTAL, pagina: d.pagina };
}

/** El directorio dentro de un texto: escapado (en el HTML) o tal cual (en los `.txt`). */
function cambiarDirectorio(texto: string, idioma: Idioma, de: string): string {
  const escapado = texto.includes('\\"familias\\":[{');
  const q = escapado ? '\\"' : '"';
  let desde = 0;
  for (;;) {
    const i = texto.indexOf(`{${q}familias${q}:[{`, desde);
    if (i < 0) return texto;
    const marca = `${q}pagina${q}:${q}/rubros/${q}}`;
    const j = texto.indexOf(marca, i);
    if (j < 0) fallar(`${de}: el directorio no cierra`);
    const crudo = texto.slice(i, j + marca.length);
    const d = JSON.parse(escapado ? (JSON.parse(`"${crudo}"`) as string) : crudo) as Directorio;
    let nuevo = JSON.stringify(filtrarDirectorio(d, idioma));
    if (escapado) nuevo = JSON.stringify(nuevo).slice(1, -1).replace(/</g, '\\u003c');
    texto = texto.slice(0, i) + nuevo + texto.slice(j + marca.length);
    desde = i + nuevo.length;
  }
}

/** La fila de sugerencias que ya viene dibujada: las de los rubros sugeridos y la cifra. */
function cambiarPrimeraPantalla(html: string, idioma: Idioma, de: string): string {
  const fila = html.match(/(<ul\b[^>]*data-portada-ejemplos=""[^>]*>)([\s\S]*?)<\/ul>/) ?? fallar(`${de}: no está la fila de sugerencias`);
  const items = fila[2].match(/<li\b[\s\S]*?<\/li>/g) ?? [];
  const molde = items.find((li) => li.includes('data-actividad=')) ?? fallar(`${de}: no hay una sugerencia de molde`);
  const cifra = items.find((li) => li.includes('data-ver-todos')) ?? fallar(`${de}: no está la cifra`);
  const viejo = molde.match(/data-actividad="([a-z0-9-]+)"/)![1];
  const sugeridas = SUGERIDOS.map((id, i) =>
    molde
      .replace(/--i:\d+/, `--i:${i}`)
      .replaceAll(`actividad=${viejo}`, `actividad=${id}`)
      .replace(`data-actividad="${viejo}"`, `data-actividad="${id}"`)
      .replace(/<span>[^<]*<\/span><\/a>/, `<span>${nombreSugerido(id, idioma)}</span></a>`),
  );
  const conCifra = cifra.replace(/--i:\d+/, `--i:${SUGERIDOS.length}`).replace(/\+\d+ (?:rubros|ramos|trades)/, FRASE[idioma]);
  if (conCifra === cifra) fallar(`${de}: la cifra no tiene la forma esperada`);
  const ejemplo = nombreSugerido(SUGERIDOS[0], idioma);
  return html
    .replace(fila[0], () => `${fila[1]}${sugeridas.join('')}${conCifra}</ul>`)
    .replace(/(data-portada-ejemplo=""[^>]*><span class="truncate">)[^<]*(<\/span>)/, (_, a, b) => `${a}${ejemplo}${b}`);
}

/** Cambia en un trozo de JavaScript la cifra, las sugerencias y los ejemplos. Devuelve cuántas cosas de cada tipo cambió. */
const hechos = { cifra: new Set<Idioma>(), llamada: 0, sugeridos: 0, textos: 0 };
function cambiarTrozo(js: string): string {
  js = js.replace(/moreTrades:e=>`\+\$\{e\} (rubros|ramos|trades)`/g, (_, palabra: string) => {
    const idioma: Idioma = palabra === 'rubros' ? 'es' : palabra === 'ramos' ? 'pt' : 'en';
    hechos.cifra.add(idioma);
    return `moreTrades:e=>${JSON.stringify(FRASE[idioma])}`;
  });
  js = js.replace(/\.moreTrades\(([\w$]+)\.total-[\w$]+\.length\)/g, (_, h) => {
    hechos.llamada++;
    return `.moreTrades(${h}.total)`;
  });
  js = js.replace(/let ([\w$]+)=\{es:\["electricista",[^\]]*\],pt:\[[^\]]*\],en:\[[^\]]*\]\}/g, (_, v) => {
    hechos.sugeridos++;
    const l = JSON.stringify(SUGERIDOS);
    return `let ${v}={es:${l},pt:${l},en:${l}}`;
  });
  // Los textos de la caja van en un trozo por idioma: el nombre de la clave de la pregunta dice cuál es.
  const idioma: Idioma | undefined = /moreTrades|messageLabel:"Tu mensaje"/.test(js) && js.includes('messageLabel:"Tu mensaje"') ? 'es' : js.includes('messageLabel:"Sua mensagem"') ? 'pt' : js.includes('messageLabel:"Your message"') ? 'en' : undefined;
  if (/\b(?:examples|chips):\["/.test(js)) {
    const nombres = (i: Idioma) => JSON.stringify(SUGERIDOS.map((id) => nombreSugerido(id, i)));
    // Cada lista se reconoce por su primera palabra, que es la misma en los tres idiomas salvo la del oficio.
    js = js.replace(/\b(examples|chips):\["((?:[^"\\]|\\.)*)"(?:,"(?:[^"\\]|\\.)*")*\]/g, (todo, clave: string, primera: string) => {
      const i: Idioma | undefined = idioma ?? (primera === 'electricista' ? 'es' : primera === 'eletricista' ? 'pt' : primera === 'electrician' ? 'en' : undefined);
      if (!i) return todo;
      hechos.textos++;
      return `${clave}:${nombres(i)}`;
    });
  }
  return js;
}

/** En la web de un país no hay página propia de un rubro nuevo: el enlace va a la del dominio principal, con su país. */
function guion(pais: string): string {
  const hosts = Object.entries(DOMINIOS_DE_PAIS).filter(([, c]) => c === pais).map(([h]) => h).concat(`${pais}.zymplo.com`);
  return (
    `<script data-rubros-nuevos="">(function(){try{if(${JSON.stringify(hosts)}.indexOf(location.hostname.replace(/^www\\./,""))<0)return;` +
    `var n=${JSON.stringify(NUEVOS)},f=function(v){try{var a=v.target.closest("a[href]"),m=a&&/^\\/(?:es\\/)?((?:pt\\/|en\\/)?)rubros\\/([a-z0-9-]+)\\/?$/.exec(a.getAttribute("href"));` +
    `if(m&&n.indexOf(m[2])>=0)a.setAttribute("href","https://zymplo.com/"+m[1]+"rubros/"+m[2]+"/?pais=${pais}")}catch(e){}};` +
    `["pointerdown","touchstart","click","auxclick","contextmenu","focusin"].forEach(function(t){document.addEventListener(t,f,true)})}catch(e){}})()</script>`
  );
}

const trozos = recorrer(DIST).filter((r) => r.endsWith('.js'));
/** Lo que queda escrito en cada trozo que cambia, por su ruta de antes. */
const cambiados = new Map<string, string>();
for (const ruta of trozos) {
  const js = readFileSync(ruta, 'utf8');
  const nuevo = sinCifraDeHerramientas(cambiarTrozo(js));
  if (nuevo !== js) cambiados.set(ruta, nuevo);
}
// Un trozo que pide por su nombre a otro que cambia, también cambia: se sigue hasta que no queda ninguno.
const base = (ruta: string) => ruta.split(sep).pop()!;
for (let antes = -1; antes !== cambiados.size; ) {
  antes = cambiados.size;
  const nombres = new Set([...cambiados.keys()].map(base));
  for (const ruta of trozos) {
    if (cambiados.has(ruta)) continue;
    const js = readFileSync(ruta, 'utf8');
    if ([...nombres].some((n) => js.includes(n))) cambiados.set(ruta, js);
  }
}
// La huella sale de todo lo que cambió: si cambia la medición, cambian todos los nombres, y dos carpetas quedan iguales.
const huella = createHash('sha256').update([...new Set(cambiados.values())].sort().join('\0')).digest('hex').slice(0, 8);
const renombrados = new Map([...cambiados.keys()].map((r) => [base(r), base(r).replace(/\.js$/, `-u${huella}.js`)]));
const conNombresNuevos = (texto: string) => [...renombrados].reduce((t, [viejo, n]) => t.replaceAll(viejo, n), texto);
for (const [ruta, js] of cambiados) {
  unlinkSync(ruta);
  writeFileSync(join(ruta, '..', renombrados.get(base(ruta))!), conNombresNuevos(js));
}
if (hechos.cifra.size !== 3 || !hechos.llamada || !hechos.sugeridos || !hechos.textos) {
  fallar(`los trozos no tienen la forma esperada (cifra en ${hechos.cifra.size} de 3 idiomas, llamada ${hechos.llamada}, sugerencias ${hechos.sugeridos}, ejemplos ${hechos.textos})`);
}

let portadas = 0;
let cargas = 0;
for (const ruta of recorrer(DIST).filter((r) => /\.(html|txt|js)$/.test(r))) {
  const de = relative(DIST, ruta).split(sep).join('/');
  const texto = readFileSync(ruta, 'utf8');
  if (ruta.endsWith('.js')) continue;
  let nuevo = sinCifraDeHerramientas(conNombresNuevos(texto));
  if (/\\?"familias\\?":\[\{/.test(nuevo)) {
    const html = ruta.endsWith('.html');
    // El idioma de un `.txt` es el de la página de su carpeta.
    const idioma = langDe(html ? nuevo : readFileSync(join(ruta, '..', 'index.html'), 'utf8'), de);
    nuevo = cambiarDirectorio(nuevo, idioma, de);
    if (html) {
      nuevo = cambiarPrimeraPantalla(nuevo, idioma, de);
      const pais = de.split('/')[0];
      if ((COUNTRY_SLUGS as readonly string[]).includes(pais) && NUEVOS.length) nuevo = nuevo.replace('</body>', () => `${guion(pais)}</body>`);
      portadas++;
    } else cargas++;
  }
  if (nuevo !== texto) escribir(ruta, nuevo);
}
if (!portadas || !cargas) fallar(`no encontré el directorio (portadas ${portadas}, cargas ${cargas})`);

console.log(`poner-rubros-usables: ${TOTAL} rubros (${NUEVOS.length} nuevos) en ${portadas} portadas y ${cargas} cargas .txt · ${renombrados.size} trozos renombrados · sugeridos: ${SUGERIDOS.join(', ')}`);
