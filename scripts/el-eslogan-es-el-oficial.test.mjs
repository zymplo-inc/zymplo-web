/**
 * El eslogan se escribe en UN solo lugar: src/data/eslogan.json. Falla si falta en algún idioma, si lo que se publica
 * no dice lo mismo que ese archivo, o si alguien lo escribe a mano en otro lado.
 * `web-nueva/` es un export ya armado (se re-arma con scripts/reexportar-web-nueva.sh): se lee lo que se publica.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { GRUPOS, huella, huellaDelEslogan } from './sellar-imagenes.mjs';

const raiz = join(import.meta.dirname, '..');
const leer = (ruta) => readFileSync(join(raiz, ruta), 'utf8');
const LUGAR = 'src/data/eslogan.json';
const ESLOGAN = JSON.parse(leer(LUGAR));
const PAGINAS = ['', 'zymplo/', 'zybiz/', 'zychat/', 'zycall/', 'zymap/'];
const ANTERIORES = ['Tu mundo. Más simple.', 'Seu mundo. Mais simples.', 'Your world. Made simple.', 'Tu negocio, por WhatsApp.', 'Seu negócio, pelo WhatsApp.', 'Your business, on WhatsApp.', 'Your world. Simpler.', 'Tu vida, más simple.', 'Sua vida, mais simples.', 'Your life, simpler.']
  .filter((f) => !Object.values(ESLOGAN).includes(f));
const TEXTO = /\.(html|txt|js|mjs|cjs|json|astro|ts|tsx|css|md|sh|py|svg|webmanifest|ya?ml)$|(^|\/)_(headers|redirects)$/;

const recorrer = (dir) => readdirSync(join(raiz, dir)).flatMap((n) => {
  const ruta = dir === '.' ? n : `${dir}/${n}`;
  if (['node_modules', 'dist', '.git', '.astro', '.wrangler', '.vercel', '.web-nueva-manifiesto.json'].includes(n)) return [];
  return statSync(join(raiz, ruta)).isDirectory() ? recorrer(ruta) : [ruta];
});
/** Sin mayúsculas ni puntuación: también cuenta si lo escriben con otra puntuación. */
const plano = (t) => t.toLowerCase().replace(/[\s.,:;!·]+/g, ' ').trim();

test('el eslogan está en los tres idiomas', () => {
  assert.deepEqual(Object.keys(ESLOGAN).sort(), ['en', 'es', 'es_voseo', 'pt']);
  for (const [idioma, texto] of Object.entries(ESLOGAN)) assert.match(texto, /^[^"'<>{}\\]+\.$/, idioma);
});

test('nadie escribe el eslogan a mano fuera de src/data/eslogan.json (y de web-nueva/, que se genera de él)', () => {
  const archivos = recorrer('.').filter((f) => TEXTO.test(f) && f !== LUGAR && !f.startsWith('web-nueva/'));
  assert.ok(archivos.length > 100, `sólo ${archivos.length} archivos leídos`);
  const frases = Object.values(ESLOGAN).map(plano);
  const aMano = archivos.filter((f) => { const t = plano(leer(f)); return frases.some((frase) => t.includes(frase)); });
  assert.deepEqual(aMano, []);
});

test('las páginas de Astro y los archivos estáticos leen de ese lugar', () => {
  assert.match(leer('src/components/Footer/Footer.astro'), /\{ESLOGAN\[idiomaDelTema\]\}/);
  const layout = leer('src/layouts/CountryLayout.astro');
  assert.match(layout, /const LEMA_DE_LA_WEB = hablaDeVos \? ESLOGAN\.es_voseo : ESLOGAN\[idiomaDelPais\];/);
  assert.match(layout, /slogan: LEMA_DE_LA_WEB,/);
  assert.match(layout, /const hablaDeVos = \['ar', 'py', 'uy'\]\.includes\(slug\);/);
  assert.match(leer('src/pages/index.astro'), /slogan: ESLOGAN\.es,/);
  assert.ok(leer('public/llms.txt').includes('> Zymplo · {{eslogan:es}} / {{eslogan:pt}} / {{eslogan:en}}\n'), 'llms.txt');
  assert.match(leer('package.json'), /astro build && tsx scripts\/poner-eslogan\.ts && /);
});

test('la web nueva lleva la versión de voseo del eslogan (Argentina, Paraguay y Uruguay)', () => {
  const guiones = recorrer('web-nueva/_next').filter((f) => f.endsWith('.js'));
  assert.ok(guiones.some((f) => leer(f).includes(ESLOGAN.es_voseo)), '¿falta re-armar web-nueva/?');
});

for (const [idioma, eslogan] of Object.entries(ESLOGAN).filter(([i]) => i !== 'es_voseo')) {
  test(`web nueva en ${idioma}: pie y datos estructurados en las 6 páginas`, () => {
    for (const pagina of PAGINAS) {
      const ruta = `web-nueva/${idioma}/${pagina}index.html`;
      const html = leer(ruta);
      assert.ok(html.includes(`>${eslogan}</p>`), `${ruta}: falta «${eslogan}» bajo el logo del pie (¿falta re-armar web-nueva/?)`);
      assert.ok(html.includes(`"slogan":"${eslogan}"`), `${ruta}: falta el slogan de Organization`);
    }
  });

  test(`web nueva en ${idioma}: título, og, twitter y primera pantalla de la portada`, () => {
    const html = leer(`web-nueva/${idioma}/index.html`);
    const titulo = `Zymplo · ${eslogan}`;
    assert.ok(html.includes(`<title>${titulo}</title>`), 'title');
    assert.ok(html.includes(`<meta property="og:title" content="${titulo}"/>`), 'og:title');
    assert.ok(html.includes(`<meta name="twitter:title" content="${titulo}"/>`), 'twitter:title');
    assert.equal(html.split(`>${eslogan}</p>`).length - 1, 2, 'renglón de la primera pantalla y pie');
  });
}

test('las imágenes para compartir que dicen el eslogan se generaron con el vigente', () => {
  const sellos = JSON.parse(leer('scripts/eslogan-imagenes.json'));
  for (const [grupo, rutas] of Object.entries(GRUPOS)) {
    assert.equal(sellos[grupo]?.eslogan, huellaDelEslogan(ESLOGAN), `${grupo}: las imágenes son de otro eslogan; volvé a generarlas`);
    assert.deepEqual(Object.keys(sellos[grupo].imagenes), rutas, grupo);
    for (const ruta of rutas) assert.equal(huella(join(raiz, ruta)), sellos[grupo].imagenes[ruta], `${ruta}: no es la que se generó con el eslogan vigente`);
  }
});

test('ninguna firma anterior queda en lo que se publica', () => {
  const archivos = ['web-nueva', 'public', 'src'].flatMap(recorrer).filter((f) => TEXTO.test(f));
  assert.ok(archivos.length > 200, `sólo ${archivos.length} archivos leídos`);
  const vistas = archivos.flatMap((f) => {
    const texto = leer(f);
    return ANTERIORES.filter((frase) => texto.includes(frase)).map((frase) => `${f}: ${frase}`);
  });
  assert.deepEqual(vistas, []);
});
