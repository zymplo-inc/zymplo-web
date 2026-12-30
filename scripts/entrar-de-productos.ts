/**
 * En las páginas de ZyBiz, ZyChat, ZyCall y ZyMAP el botón de la cabecera y del menú deja de decir «Entrar».
 *
 * «Entrar» abre el acceso de Zymplo y ninguno de los cuatro tiene un acceso propio publicado. El botón dice lo que hace, hablar
 * por WhatsApp, y abre la misma consulta que «Consultar por…» de esa página, que nombra el producto. En computadora esa consulta
 * se muestra en el cartel del QR: cuando se abre desde este botón, el cartel no ofrece la cuenta. El menú del teléfono conserva su
 * «Entrar con mi usuario y contraseña». El día que un producto publique su acceso, sale de `PRODUCTOS` y se le pone su dirección.
 *
 * La fuente de la web nueva no está en este repo (`reexportar-web-nueva.sh`), así que se cambia lo armado en `dist/`: el HTML
 * de cada página de producto y el componente que lo vuelve a dibujar en el navegador. Ese archivo cambia de nombre para que
 * nadie se quede con la copia vieja guardada. Corre después de `check-web-nueva.ts`; termina con error si no encuentra lo
 * que espera. Lo publicado se mide después con `lo-publicado-de-los-productos.test.ts`.
 *
 * Uso: tsx scripts/entrar-de-productos.ts [carpeta]   (por defecto, dist)
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PRODUCTOS = ['zybiz', 'zychat', 'zycall', 'zymap'];
/** El espacio de no separar evita que en la cabecera quede en tres renglones. */
export const HABLAR_POR_WHATSAPP = { es: 'Hablar por\u00a0WhatsApp', pt: 'Conversar pelo\u00a0WhatsApp', en: 'Chat on\u00a0WhatsApp' } as const;
/** Marca el botón de producto: el cartel del QR la mira para no ofrecer la cuenta. */
export const MARCA = 'data-consulta-producto';

const ID = '([\\w$]+)';
/** El enlace «Entrar» como lo arma el componente, en la cabecera y en el menú del teléfono. */
const ENTRAR_EN_EL_COMPONENTE = new RegExp(
  `href:${ID}\\.t\\?\\(0,${ID}\\.g\\)\\(${ID},\\{\\}\\):\\(0,${ID}\\.h\\)\\(\\3,${ID}\\),"data-entrar":"",\\.\\.\\.\\1\\.t\\?\\{\\}:(\\{target:"_blank",rel:"noopener noreferrer"\\})` +
    `((?:(?!children:).)*)children:\\[${ID}\\.nav\\.signIn,!\\1\\.t&&`,
  'g',
);

/** El cartel del QR: de dónde saca el ingreso (`h`) y dónde dibuja el acceso a la cuenta para quien no tiene celular. */
const CARTEL = /function ([\w$]+)\([\w$]+\)\{let\{data:([\w$]+),onClose:[\w$]+\}=[\w$]+,/g;
const INGRESO_DEL_CARTEL = new RegExp(`,${ID}=${ID}\\.t\\?${ID}\\.x\\[${ID}\\]:null,`, 'g');
const CUENTA_DEL_CARTEL = new RegExp(`!${ID}&&\\(0,${ID}\\.jsx\\)\\(${ID},\\{onNavigate:${ID}\\}\\)`, 'g');

/** En el cartel abierto desde el botón de producto quedan el QR y el botón de WhatsApp: ni ingreso ni cuenta. */
function cambiarCartel(codigo: string): { codigo: string; carteles: number } {
  const inicio = [...codigo.matchAll(CARTEL)].find((m) => codigo.indexOf('"data-cartel"', m.index) > 0);
  if (!inicio) return { codigo, carteles: 0 };
  const [, , datos] = inicio;
  const esProducto = `${datos}.origin?.hasAttribute(${JSON.stringify(MARCA)})`;
  const antes = codigo.slice(0, inicio.index);
  let cambios = 0;
  const resto = codigo
    .slice(inicio.index)
    .replace(INGRESO_DEL_CARTEL, (_t, h, ing, urls, idioma) => {
      cambios++;
      return `,${h}=${ing}.t&&!${esProducto}?${urls}.x[${idioma}]:null,`;
    })
    .replace(CUENTA_DEL_CARTEL, (_t, h, jsx, cuenta, cerrar) => {
      cambios++;
      return `!${h}&&!${esProducto}&&(0,${jsx}.jsx)(${cuenta},{onNavigate:${cerrar}})`;
    });
  return cambios === 2 ? { codigo: antes + resto, carteles: 1 } : { codigo, carteles: 0 };
}

export function cambiarComponente(codigo: string): { codigo: string; cambios: number; carteles: number } {
  let cambios = 0;
  const nuevo = codigo.replace(ENTRAR_EN_EL_COMPONENTE, (_t, ing, urls, idioma, wa, pais, nuevaPestana, medio, textos, desde: number) => {
    const pagina = [...codigo.slice(0, desde).matchAll(/[{,]page:([\w$]+),/g)].at(-1)?.[1];
    if (!pagina) return _t;
    cambios++;
    const es = `${JSON.stringify(PRODUCTOS)}.includes(${pagina})`;
    return (
      `href:${es}?(0,${wa}.m)(${pagina},${idioma},${pais}):${ing}.t?(0,${urls}.g)(${idioma},{}):(0,${wa}.h)(${idioma},${pais}),` +
      `...${es}?{${JSON.stringify(MARCA)}:""}:{"data-entrar":""},...!${es}&&${ing}.t?{}:${nuevaPestana}${medio}` +
      `children:[${es}?(${JSON.stringify(HABLAR_POR_WHATSAPP)})[${idioma}]:${textos}.nav.signIn,(${es}||!${ing}.t)&&`
    );
  });
  if (!cambios) return { codigo, cambios, carteles: 0 };
  return { ...cambiarCartel(nuevo), cambios };
}

export function cambiarPagina(html: string, de: string): string {
  const idioma = /<html[^>]*\blang="(es|pt|en)/.exec(html)?.[1] as keyof typeof HABLAR_POR_WHATSAPP | undefined;
  if (!idioma) throw new Error(`${de}: sin idioma`);
  const consulta = /<a href="([^"]+)" data-empezar=""/.exec(html)?.[1];
  if (!consulta) throw new Error(`${de}: sin el enlace de la consulta`);
  const entrar = [...html.matchAll(/<a href="[^"]*" data-entrar=""([^>]*)>[^<]*(<span)/g)];
  if (entrar.length !== 1) throw new Error(`${de}: «Entrar» está ${entrar.length} veces (se espera 1)`);
  const [todo, atributos, span] = entrar[0];
  return html.replace(todo, () => `<a href="${consulta}" ${MARCA}=""${atributos}>${HABLAR_POR_WHATSAPP[idioma]}${span}`);
}

export const esPaginaDeProducto = (ruta: string): boolean => basename(ruta) === 'index.html' && PRODUCTOS.includes(basename(dirname(ruta)));

const recorrer = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(join(dir, e.name)) : [join(dir, e.name)]));

/** Puede ser un enlace duro compartido con otra portada: se escribe un archivo propio. */
function escribir(ruta: string, texto: string) {
  unlinkSync(ruta);
  writeFileSync(ruta, texto);
}

function armar(dist: string) {
  const archivos = recorrer(dist);
  const paginas = archivos.filter((r) => esPaginaDeProducto(relative(dist, r)));
  if (paginas.length === 0) throw new Error('no hay páginas de producto');

  // El componente, con nombre nuevo.
  const renombrados = new Map<string, string>();
  let enlaces = 0;
  for (const ruta of archivos.filter((r) => r.split(sep).includes('_next') && r.endsWith('.js'))) {
    const { codigo, cambios, carteles } = cambiarComponente(readFileSync(ruta, 'utf8'));
    if (!cambios) continue;
    if (carteles !== 1) throw new Error(`${basename(ruta)}: el cartel del QR no calza`);
    enlaces += cambios;
    const nombre = basename(ruta).replace(/\.js$/, `.e${createHash('sha256').update(codigo).digest('hex').slice(0, 8)}.js`);
    renombrados.set(basename(ruta), nombre);
    writeFileSync(join(dirname(ruta), nombre), codigo);
    unlinkSync(ruta);
  }
  if (enlaces < 2) throw new Error(`el componente trae ${enlaces} enlaces «Entrar» reconocibles (se esperan la cabecera y el menú)`);

  for (const ruta of recorrer(dist).filter((r) => /\.(html|txt|js)$/.test(r))) {
    const antes = readFileSync(ruta, 'utf8');
    let texto = antes;
    for (const [viejo, nuevo] of renombrados) texto = texto.split(viejo).join(nuevo);
    if (esPaginaDeProducto(relative(dist, ruta))) texto = cambiarPagina(texto, relative(dist, ruta));
    if (texto !== antes) escribir(ruta, texto);
  }
  console.log(`✅ entrar-de-productos: ${paginas.length} páginas de producto dicen que se habla por WhatsApp · ${enlaces} enlaces del componente`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    armar(resolve(process.argv[2] ?? 'dist'));
  } catch (e) {
    console.error(`❌ entrar-de-productos: ${(e as Error).message}`);
    process.exit(1);
  }
}
