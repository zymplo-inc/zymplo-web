/**
 * CANDADO · privacidad y términos existen en es, en y pt y tienen las mismas secciones
 *
 * Cada documento vive dos veces por idioma (componente para /[país]/legal/* y página del dominio principal).
 * Comprueba, sobre los 6 archivos de cada documento:
 *   1 · existen;
 *   2 · tienen la misma secuencia de secciones: números de los <h2> e identificadores de los <h3 id="…">, y la
 *       misma cantidad de párrafos y de ítems de lista;
 *   3 · están las cuatro secciones de WhatsApp e IA (whatsapp, entrenamiento, audio, exportacion);
 *   4 · en cada idioma, la página y el componente dicen el mismo texto en párrafos, ítems y títulos.
 *
 * No mide que la traducción diga lo mismo: eso lo revisa una persona.
 *
 * Cómo se corre (sólo necesita Node): node --test scripts/las-secciones-legales-coinciden.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IDIOMAS = { es: { comp: 'Es', pref: '' }, en: { comp: 'En', pref: 'en/' }, pt: { comp: 'Pt', pref: 'pt/' } };
const DOCS = { privacy: 'Privacy', terms: 'Terms' };
const PROPIAS = ['whatsapp', 'entrenamiento', 'audio', 'exportacion'];

const rutas = (doc) => Object.entries(IDIOMAS).flatMap(([idioma, { comp, pref }]) => [
  { idioma, ruta: `src/components/Legal/${DOCS[doc]}/${comp}.astro` },
  { idioma, ruta: `src/pages/${pref}legal/${doc}.astro` },
]);

// Desde el <header>: fuera quedan el frontmatter y el <head>.
const cuerpo = (ruta) => {
  const t = readFileSync(join(RAIZ, ruta), 'utf8');
  const i = t.indexOf('<header>');
  assert.ok(i >= 0, `${ruta}: no tiene <header> (no se pudo medir)`);
  return t.slice(i);
};

const forma = (t) => ({
  secciones: [...t.matchAll(/<h2[^>]*>\s*(\d+)\.|<h3 id="([a-z]+)"/g)].map((m) => m[1] ?? `#${m[2]}`),
  parrafos: (t.match(/<p[\s>]/g) ?? []).length,
  items: (t.match(/<li[\s>]/g) ?? []).length,
});

// Texto visible de títulos, párrafos e ítems. Los enlaces difieren entre página y componente: se quitan las etiquetas.
// Dos diferencias legítimas: el componente muestra el enlace a precios del país, y la página de idioma escribe su prefijo.
const comparable = (t) => t.split('<footer>')[0].replace(/\{preciosHref && <>.*?<\/>\}/g, '').replace(/\/(?:en|pt)\/legal\//g, '/legal/');
const texto = (t) => [...comparable(t).matchAll(/<(h2|h3|p|li)\b[^>]*>(.*)/g)]
  .filter((m) => !m[0].includes('class="meta"'))
  .map((m) => m[2].replace(/<[^<>]*(\{[^{}]*(\{[^{}]*\}[^{}]*)*\}[^<>]*)?>/g, '').replace(/\s+/g, ' ').trim());

for (const doc of Object.keys(DOCS)) {
  test(`${doc}: los 3 idiomas existen y tienen las mismas secciones`, (t) => {
    const lista = rutas(doc);
    for (const { ruta } of lista) assert.ok(existsSync(join(RAIZ, ruta)), `falta ${ruta}`);
    const base = forma(cuerpo(lista[0].ruta));
    assert.ok(base.secciones.length >= 12, `${lista[0].ruta}: sólo ${base.secciones.length} secciones leídas`);
    for (const id of PROPIAS) assert.ok(base.secciones.includes(`#${id}`), `${lista[0].ruta}: falta la sección «${id}»`);
    for (const { ruta } of lista.slice(1)) assert.deepEqual(forma(cuerpo(ruta)), base, `${ruta} no coincide con ${lista[0].ruta}`);
    t.diagnostic(`${doc}: ${lista.length} archivos · ${base.secciones.length} secciones · ${base.parrafos} párrafos · ${base.items} ítems`);
  });

  test(`${doc}: en cada idioma la página y el componente dicen lo mismo`, () => {
    const lista = rutas(doc);
    for (let i = 0; i < lista.length; i += 2) {
      assert.deepEqual(texto(cuerpo(lista[i + 1].ruta)), texto(cuerpo(lista[i].ruta)), `${lista[i + 1].ruta} no dice lo mismo que ${lista[i].ruta}`);
    }
  });
}
