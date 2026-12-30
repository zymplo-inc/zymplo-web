/**
 * La vista previa de las páginas de producto se lee achicada. Corre sobre `dist/`, al final del build.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { ALTO, ANCHO, ANCHO_EN_MINIATURA, FONDO, LETRA, PRODUCTOS, TAMANOS_DE_LETRA, letras, type Carpeta } from './vista-previa';
import { PAISES_DE_VOS } from './voseo-de-las-paginas';

const DIST = join(process.cwd(), 'dist');
const PRODUCTO = Object.keys(PRODUCTOS);
/** Las 15 páginas: 5 productos × es, pt, en del dominio principal. */
const LAS_15 = PRODUCTO.flatMap((x) => ['', 'pt/', 'en/'].map((i) => `${i}${x}`));
/** Y sus copias en cada país. */
const PAISES = ['', ...readdirSync(DIST).filter((d) => /^[a-z]{2}$/.test(d) && existsSync(join(DIST, d, PRODUCTO[0], 'index.html')))];

const ogImagen = (rel: string) => {
  const todas = [...readFileSync(join(DIST, rel, 'index.html'), 'utf8').matchAll(/<meta property="og:image" content="([^"]*)"/g)];
  assert.equal(todas.length, 1, `${rel}: trae ${todas.length} og:image`);
  return new URL(todas[0][1]);
};
/** `https://py.zymplo.com/zybiz/x.png?h` → `dist/py/zybiz/x.png`. */
const archivoDeUrl = (u: URL) => join(DIST, u.hostname === 'zymplo.com' ? '' : u.hostname.split('.')[0], u.pathname);

/** Los títulos del dibujo aprobado (Figma, archivo 3, página 278:974), escritos acá a propósito: no se leen del código. */
const DIBUJO: Record<string, Partial<Record<Carpeta, string>>> = {
  'zymplo/': { es: 'Organiza tu trabajo', 'voseo/es': 'Organizá tu trabajo', pt: 'Organize seu trabalho', en: 'Organize your work' },
  'zybiz/': { es: 'Ventas, compras y stock', pt: 'Vendas, compras e estoque', en: 'Sales, purchases and stock' },
  'zychat/': { es: 'Tus chats, en equipo', pt: 'Suas conversas, em equipe', en: 'Your chats, as a team' },
  'zycall/': { es: 'Atiende y llama en equipo', pt: 'Atenda e faça chamadas', en: 'Handle calls with your team' },
  'zymap/': { es: 'Vehículos y alertas', pt: 'Veículos e alertas', en: 'Vehicles and alerts' },
};

// Va primera: si algo ya cargó el TTF en este proceso, `sharp` lo encuentra aunque el código apunte a otro lado.
test('la letra con la que se dibuja es Sora Bold: una frase conocida mide lo que mide en Sora', async () => {
  const { width } = await letras('conversaciones', 70);
  assert.ok(Math.abs(width - 567) <= 3, `«conversaciones» a 70 px mide ${width} px y en Sora Bold mide 567: se está usando otra letra`);
});

test('los 16 títulos son los del dibujo, palabra por palabra', () => {
  const dichos = Object.fromEntries(
    Object.entries(PRODUCTOS).map(([x, p]) => [x, Object.fromEntries(Object.entries(p.titulo).map(([c, l]) => [c, l!.join(' ')]))]),
  );
  assert.deepEqual(dichos, DIBUJO);
  assert.equal(Object.values(DIBUJO).flatMap((t) => Object.values(t)).length, 16);
});

test('en las 16 imágenes publicadas el título está dibujado en Sora Bold a 100 px', async () => {
  let medidas = 0;
  for (const [x, titulos] of Object.entries(DIBUJO)) {
    for (const carpeta of Object.keys(titulos) as Carpeta[]) {
      const rel = carpeta === 'voseo/es' ? `py/${x}` : carpeta === 'es' ? x : `${carpeta}/${x}`;
      // El 100 va escrito: cambiar la constante o el tamaño con que se dibuja tiene que dar rojo.
      const texto = await sharp({
        text: { text: `<span foreground="#FFFFFF">${PRODUCTOS[x].titulo[carpeta]!.join('\n')}</span>`, font: 'Sora Bold 100', fontfile: join(process.cwd(), 'scripts/fuentes/Sora-Bold.ttf'), rgba: true, dpi: 72, align: 'centre' },
      })
        .png()
        .toBuffer({ resolveWithObject: true });
      const { width, height } = texto.info;
      const esperado = await sharp({ create: { width, height, channels: 3, background: '#0F766E' } })
        .composite([{ input: texto.data }])
        .removeAlpha()
        .raw()
        .toBuffer();
      const imagen = await sharp(archivoDeUrl(ogImagen(rel))).removeAlpha().raw().toBuffer();
      const izquierda = Math.round((ANCHO - width) / 2);
      let esta = false;
      for (let arriba = 0; arriba <= ALTO - height && !esta; arriba++) {
        let fila = 0;
        while (fila < height) {
          const desde = ((arriba + fila) * ANCHO + izquierda) * 3;
          if (imagen.compare(esperado, fila * width * 3, (fila + 1) * width * 3, desde, desde + width * 3) !== 0) break;
          fila++;
        }
        esta = fila === height;
      }
      assert.ok(esta, `${rel}: «${titulos[carpeta]}» no está dibujado en Sora Bold a 100 px`);
      medidas++;
    }
  }
  assert.equal(medidas, 16);
});

test('las páginas de producto de cada país dan la misma imagen en `twitter:image` que en `og:image`', () => {
  let miradas = 0;
  for (const pais of PAISES) {
    for (const rel of pais ? PRODUCTO.map((x) => join(pais, x)) : LAS_15) {
      const html = readFileSync(join(DIST, rel, 'index.html'), 'utf8');
      const tw = [...html.matchAll(/<meta name="twitter:image" content="([^"]*)"/g)];
      assert.equal(tw.length, 1, `${rel}: trae ${tw.length} twitter:image`);
      assert.equal(tw[0][1], ogImagen(rel).href, rel);
      miradas++;
    }
  }
  assert.ok(miradas > 60, `sólo ${miradas} páginas`);
});

test('las 15 páginas apuntan a una imagen propia que existe en dist/, de 1200×630 y menos de 600 KB', async () => {
  assert.equal(LAS_15.length, 15);
  for (const rel of LAS_15) {
    const url = ogImagen(rel);
    assert.match(url.pathname, /\/vista-previa\.png$/, `${rel}: og:image sigue siendo ${url.pathname}`);
    assert.match(url.search, /^\?[0-9a-f]{16}$/, `${rel}: sin la huella del contenido`);
    const archivo = archivoDeUrl(url);
    assert.ok(existsSync(archivo), `${rel}: ${url.pathname} no está en dist/`);
    const m = await sharp(archivo).metadata();
    assert.deepEqual([m.format, m.width, m.height], ['png', ANCHO, ALTO], rel);
    assert.ok(statSync(archivo).size < 600 * 1024, `${rel}: pesa ${statSync(archivo).size} bytes`);
  }
});

test('en cada país la imagen existe, y en Argentina, Paraguay y Uruguay la de Zymplo habla de vos', () => {
  assert.ok(PAISES.length > 10, `sólo ${PAISES.length} sitios`);
  for (const pais of PAISES) {
    for (const x of PRODUCTO) {
      const url = ogImagen(join(pais, x));
      assert.ok(existsSync(archivoDeUrl(url)), `${pais}/${x}: ${url.href} no está en dist/`);
      assert.match(url.pathname, /\/vista-previa\.png$/, `${pais}/${x}`);
    }
  }
  const comun = readFileSync(archivoDeUrl(ogImagen('zymplo')));
  for (const pais of PAISES_DE_VOS) assert.ok(!readFileSync(archivoDeUrl(ogImagen(`${pais}/zymplo`))).equals(comun), `${pais}: la imagen de Zymplo tutea`);
});

test('la letra más chica, con la imagen a 300 px de ancho, mide 16 px o más', () => {
  assert.ok((Math.min(...TAMANOS_DE_LETRA) * ANCHO_EN_MINIATURA) / ANCHO >= 16);
});

test('todo lo dibujado cae dentro del cuadrado central de 630 px', async () => {
  const fondo = [1, 3, 5].map((i) => parseInt(FONDO.slice(i, i + 2), 16));
  for (const rel of LAS_15) {
    const { data, info } = await sharp(archivoDeUrl(ogImagen(rel))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let afuera = 0;
    let adentro = 0;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * info.channels;
        if (fondo.every((c, k) => Math.abs(data[i + k] - c) <= 2)) continue;
        if (x >= (ANCHO - ALTO) / 2 && x < (ANCHO + ALTO) / 2) adentro++;
        else afuera++;
      }
    }
    assert.equal(afuera, 0, `${rel}: ${afuera} puntos fuera del cuadrado central`);
    assert.ok(adentro > 10_000, `${rel}: la imagen está casi vacía`);
  }
});

test('la letra contrasta 4,5 a 1 o más con el fondo', () => {
  const luz = (hex: string) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((s, c, k) => s + c * [0.2126, 0.7152, 0.0722][k], 0);
  const [clara, oscura] = [luz(LETRA), luz(FONDO)].sort((a, b) => b - a);
  assert.ok((clara + 0.05) / (oscura + 0.05) >= 4.5);
});

test('el logotipo de la imagen son los trazos del logotipo de la cabecera de la web', () => {
  const trazos = (t: string) => [...t.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]);
  const cabecera = /<svg\b[^>]*data-logotipo=""[\s\S]*?<\/svg>/.exec(readFileSync(join(process.cwd(), 'web-nueva/es/zybiz/index.html'), 'utf8'))![0];
  assert.ok(trazos(cabecera).length >= 5);
  assert.deepEqual(trazos(readFileSync(join(process.cwd(), 'scripts/fuentes/logo-zymplo-blanco.svg'), 'utf8')), trazos(cabecera));
});
