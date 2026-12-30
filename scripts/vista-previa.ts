/**
 * La imagen que muestra WhatsApp al pegar el enlace de una página de producto (`og:image`).
 *
 * La de la exportación (`opengraph-image`) lleva subtítulo: achicada a 300 px de ancho queda en letra de 7-8 px. Ésta lleva
 * sólo el logotipo, el nombre del producto y un título corto, grandes y dentro del cuadrado central (hay teléfonos que
 * recortan la miniatura a un cuadrado). La llama `superponer-web-nueva.ts`, que la publica al lado de cada página y
 * apunta `og:image` a ella. `twitter:image` sigue con la de la exportación.
 *
 * El nombre del archivo es otro que el de antes y lleva la huella de su contenido: WhatsApp guarda la imagen por dirección.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

export const ANCHO = 1200;
export const ALTO = 630;
/** Ancho al que la muestra una vista previa chica: con él se mide que la letra se lea. */
export const ANCHO_EN_MINIATURA = 300;
export const TAMANO_NOMBRE = 120;
export const TAMANO_TITULO = 100;
export const TAMANOS_DE_LETRA = [TAMANO_NOMBRE, TAMANO_TITULO];
export const FONDO = '#0F766E';
export const LETRA = '#FFFFFF';
export const ARCHIVO = 'vista-previa.png';
/** Lo más ancho que puede ser una pieza para quedar dentro del cuadrado central de 630 px. */
const ANCHO_UTIL = 600;

export const CARPETAS = ['es', 'pt', 'en', 'voseo/es'] as const;
export type Carpeta = (typeof CARPETAS)[number];

/** Por página de producto: su nombre (vacío en la de Zymplo: el logotipo ya lo dice) y las líneas del título en cada carpeta. */
export const PRODUCTOS: Record<string, { nombre: string; titulo: Partial<Record<Carpeta, string[]>> }> = {
  'zybiz/': { nombre: 'ZyBiz', titulo: { es: ['Ventas y', 'compras'], pt: ['Vendas e', 'compras'], en: ['Sales and', 'purchases'] } },
  'zychat/': { nombre: 'ZyChat', titulo: { es: ['Chats en', 'equipo'], pt: ['Conversas', 'em equipe'], en: ['Chats as', 'a team'] } },
  'zycall/': { nombre: 'ZyCall', titulo: { es: ['Llamadas', 'en equipo'], pt: ['Chamadas', 'em equipe'], en: ['Calls as', 'a team'] } },
  'zymap/': { nombre: 'ZyMAP', titulo: { es: ['Vehículos', 'y alertas'], pt: ['Veículos', 'e alertas'], en: ['Vehicles', 'and alerts'] } },
  'zymplo/': {
    nombre: '',
    titulo: { es: ['Organiza', 'tu trabajo'], 'voseo/es': ['Organizá', 'tu trabajo'], pt: ['Organize', 'seu', 'trabalho'], en: ['Organize', 'your work'] },
  },
};

const RAIZ = process.cwd();
export const SALIDA = join(RAIZ, '.vista-previa');
const FUENTE = join(RAIZ, 'scripts/fuentes/Sora-Bold.ttf');
const LOGO = join(RAIZ, 'scripts/fuentes/logo-zymplo-blanco.svg');

/** El archivo generado de la página `x` en `carpeta`. Sin título propio en voseo, es la misma que en `es`. */
export const archivoDe = (carpeta: Carpeta, x: string) => join(SALIDA, carpeta, x, ARCHIVO);

/**
 * La dirección nueva a partir de la que trae la exportación: la misma carpeta, otro archivo y la huella del PNG.
 * `…/es/zybiz/opengraph-image?abc` → `…/es/zybiz/vista-previa.png?<huella>`
 */
export function direccionNueva(delExport: string, carpeta: Carpeta, x: string): string {
  const huella = createHash('sha256').update(readFileSync(archivoDe(carpeta, x))).digest('hex').slice(0, 16);
  return delExport.replace(/opengraph-image\?[\w-]+$/, `${ARCHIVO}?${huella}`);
}

/** Cambia `og:image` en el texto de una página (etiqueta, carga de React y `.txt`: la misma dirección en todos). */
export function conVistaPrevia(texto: string, carpeta: Carpeta, x: string): string {
  if (!(x in PRODUCTOS)) return texto;
  const vistas = new Set([...texto.matchAll(/https:\/\/[\w.]*zymplo\.com\/[\w/]*opengraph-image\?[\w-]+/g)].map((m) => m[0]));
  if (vistas.size !== 1) throw new Error(`vista-previa: «${carpeta}/${x}» trae ${vistas.size} direcciones de og:image (se espera 1)`);
  const [vieja] = vistas;
  return texto.split(vieja).join(direccionNueva(vieja, carpeta, x));
}

async function letras(texto: string, tamano: number) {
  const { data, info } = await sharp({
    text: { text: `<span foreground="${LETRA}">${texto}</span>`, font: `Sora Bold ${tamano}`, fontfile: FUENTE, rgba: true, dpi: 72, align: 'centre' },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  if (info.width > ANCHO_UTIL) throw new Error(`vista-previa: «${texto}» mide ${info.width} px de ancho y entran ${ANCHO_UTIL}`);
  return { input: data, width: info.width, height: info.height };
}

async function dibujar(nombre: string, lineas: string[]): Promise<Buffer> {
  const logo = await sharp(LOGO, { density: 300 })
    .resize({ width: nombre ? 400 : 560 })
    .png()
    .toBuffer({ resolveWithObject: true });
  const piezas = [{ input: logo.data, width: logo.info.width, height: logo.info.height }];
  if (nombre) piezas.push(await letras(nombre, TAMANO_NOMBRE));
  for (const linea of lineas) await letras(linea, TAMANO_TITULO); // cada línea, por separado, entra en el ancho
  piezas.push(await letras(lineas.join('\n'), TAMANO_TITULO));
  const aire = nombre ? 36 : 64;
  const total = piezas.reduce((suma, p) => suma + p.height, 0) + aire * (piezas.length - 1);
  if (total > ALTO - 30) throw new Error(`vista-previa: «${nombre} ${lineas.join(' ')}» mide ${total} px de alto y no entra`);
  let arriba = Math.round((ALTO - total) / 2);
  const capas = piezas.map((p) => {
    const capa = { input: p.input, top: arriba, left: Math.round((ANCHO - p.width) / 2) };
    arriba += p.height + aire;
    return capa;
  });
  return sharp({ create: { width: ANCHO, height: ALTO, channels: 3, background: FONDO } })
    .composite(capas)
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Escribe todas las imágenes en `.vista-previa/`. Devuelve las que tienen dibujo propio (carpeta y página). */
export async function generar(): Promise<{ carpeta: Carpeta; x: string; bytes: number }[]> {
  rmSync(SALIDA, { recursive: true, force: true });
  const hechas: { carpeta: Carpeta; x: string; bytes: number }[] = [];
  for (const [x, { nombre, titulo }] of Object.entries(PRODUCTOS)) {
    for (const carpeta of CARPETAS) {
      const propio = titulo[carpeta];
      const png = await dibujar(nombre, propio ?? titulo.es!);
      const destino = archivoDe(carpeta, x);
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, png);
      if (propio) hechas.push({ carpeta, x, bytes: png.length });
    }
  }
  return hechas;
}
