/**
 * CANDADO · las páginas legales citan la ley de Paraguay que está vigente
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * POR QUÉ EXISTE
 *   La Ley N° 1682/2001 fue DEROGADA por la Ley N° 6534/2020 (Cámara de Diputados,
 *   14-oct-2025) y la ley general de datos personales es hoy la N° 7593/2025
 *   (publicada el 27-11-2025). Las páginas legales de privacidad, términos y
 *   cumplimiento (es, en y pt) seguían citando la 1682/01, y la privacidad en
 *   castellano la escribía «Lei», que es portugués. G706 · D-C1965 · 17-dic-2026.
 *
 * QUÉ COMPRUEBA (cinco cosas, todas tienen que dar verde)
 *   1 · «1682» no aparece en `src/` ni en `public/` (como número suelto: no
 *       cuenta dentro de un hash ni de un número más largo), ni pegado a
 *       «Ley/Law/Lei» ni como «1.682» después de esa palabra.
 *   2 · La fila de Paraguay de las páginas de cumplimiento (las 3 páginas y los
 *       3 componentes que las pintan) nombra la 7593 y la 6534.
 *   2b · Privacidad y términos (es, en, pt; componente y página) nombran la 7593
 *       y la 6534 donde hablan de Paraguay.
 *   3 · Ninguna página legal en castellano dice «Lei» (portugués).
 *   4 · Cada mención de la 7593 dice que Zymplo «se adecua», sin fecha de
 *       vigencia ni «cumple» (la ley todavía no rige: D-C1965).
 *   2b, 4 y la ampliación de 1 vienen de la refutación REF706 (17-dic-2026).
 *
 * CÓMO SE CORRE (no necesita `npm install`: sólo Node)
 *   node --test scripts/las-leyes-de-paraguay-estan-vigentes.test.mjs
 *
 * LA RAÍZ es la carpeta que contiene este `scripts/`. Para probar que se pone
 * rojo se copian `src/`, `public/` y `scripts/` a otra carpeta y se corre la
 * copia; no hace falta ninguna variable de entorno.
 *
 * UN CANDADO QUE NO PUEDE MEDIR NO DA VERDE: si falta un archivo o la fila de
 * Paraguay no está, el test FALLA con eso dicho (no pasa en silencio).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ── recorrido ──────────────────────────────────────────────────────────────
// Todos los archivos de texto de una carpeta (con los de punto, como `.well-known`).
// Binario = tiene un byte 0 en los primeros 8000 bytes (el mismo criterio de git).
function* archivos(carpeta) {
  if (!existsSync(carpeta)) return;
  for (const e of readdirSync(carpeta, { withFileTypes: true })) {
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) yield* archivos(ruta);
    else if (e.isFile()) yield ruta;
  }
}

function leerTexto(ruta) {
  const buf = readFileSync(ruta);
  if (buf.subarray(0, 8000).includes(0)) return null; // binario: png, ico, ttf…
  return buf.toString('utf8');
}

const rel = (ruta) => relative(RAIZ, ruta).split('\\').join('/');

// ── las páginas legales (cada idioma tiene componente Y página: se editan juntos) ──
const CUMPLIMIENTO = [
  'src/components/Legal/Compliance/Es.astro',
  'src/components/Legal/Compliance/En.astro',
  'src/components/Legal/Compliance/Pt.astro',
  'src/pages/legal/compliance.astro',
  'src/pages/en/legal/compliance.astro',
  'src/pages/pt/legal/compliance.astro',
];

// «Página en castellano» = el componente Es.astro de cada documento legal y las
// páginas del apex (`src/pages/legal/*.astro`, que son las de es).
function paginasEnCastellano() {
  const lista = [];
  const dirComp = join(RAIZ, 'src/components/Legal');
  if (existsSync(dirComp)) {
    for (const d of readdirSync(dirComp, { withFileTypes: true })) {
      if (d.isDirectory() && existsSync(join(dirComp, d.name, 'Es.astro'))) {
        lista.push(`src/components/Legal/${d.name}/Es.astro`);
      }
    }
  }
  const dirPag = join(RAIZ, 'src/pages/legal');
  if (existsSync(dirPag)) {
    for (const f of readdirSync(dirPag, { withFileTypes: true })) {
      if (f.isFile() && f.name.endsWith('.astro')) lista.push(`src/pages/legal/${f.name}`);
    }
  }
  return lista.sort();
}

// ── 1 · «1682» no aparece ─────────────────────────────────────────────────
// Suelto = sin letra ni dígito pegado: «1682/01», «N° 1682», «Ley 1682» sí; un hash o
// un número más largo (51682, 16820, a1682b) no. Además, pegado a «Ley/Law/Lei» o escrito
// con punto de miles después de esa palabra («Ley1682/01», «Law 1.682/01», «Lei nº 1.682»):
// REF706 mostró que esas dos formas pasaban. El «1.682» solo (sin la palabra) NO cuenta,
// para no confundirlo con un precio.
const LEY_DEROGADA = /(?<![0-9A-Za-z_])1682(?![0-9A-Za-z_])|(?:ley|law|lei)\s*(?:n[°º.]?\s*)?1\.?682(?![0-9])/i;

test('1 · «1682» no aparece en src/ ni en public/', (t) => {
  const hallazgos = [];
  let texto = 0;
  let binarios = 0;
  for (const base of ['src', 'public']) {
    for (const ruta of archivos(join(RAIZ, base))) {
      const contenido = leerTexto(ruta);
      if (contenido === null) { binarios++; continue; }
      texto++;
      contenido.split('\n').forEach((linea, i) => {
        if (LEY_DEROGADA.test(linea)) hallazgos.push(`${rel(ruta)}:${i + 1}  ${linea.trim().slice(0, 110)}`);
      });
    }
  }
  t.diagnostic(`archivos de texto leídos: ${texto} · binarios salteados: ${binarios}`);
  // El denominador: un recorrido que no leyó nada daría verde sin haber mirado.
  assert.ok(texto >= 50, `el recorrido sólo leyó ${texto} archivos de texto: ¿cambió la estructura de src/ o public/?`);
  assert.deepEqual(
    hallazgos, [],
    `La Ley 1682/01 está derogada (Ley 6534/2020); la vigente es la 7593/2025. Aparece en:\n  ${hallazgos.join('\n  ')}`,
  );
});

// ── 2 · la fila de Paraguay nombra la 7593 ────────────────────────────────
test('2 · la fila de Paraguay de las 3 páginas de cumplimiento nombra la 7593 y la 6534', (t) => {
  const mal = [];
  for (const archivo of CUMPLIMIENTO) {
    const ruta = join(RAIZ, archivo);
    if (!existsSync(ruta)) { mal.push(`${archivo}: NO EXISTE (no se pudo medir)`); continue; }
    const filas = leerTexto(ruta).split('\n').filter((l) => l.includes('<tr>') && l.includes('🇵🇾'));
    if (filas.length !== 1) { mal.push(`${archivo}: se esperaba 1 fila de Paraguay (🇵🇾) y hay ${filas.length}`); continue; }
    for (const ley of ['7593', '6534']) {
      if (!filas[0].includes(ley)) mal.push(`${archivo}: la fila de Paraguay no nombra la ${ley}`);
    }
  }
  t.diagnostic(`archivos de cumplimiento revisados: ${CUMPLIMIENTO.length}`);
  assert.deepEqual(mal, [], `La fila de Paraguay tiene que nombrar la Ley 7593/2025 y la 6534/2020:\n  ${mal.join('\n  ')}`);
});

// ── 2b · privacidad y términos también nombran la 7593 y la 6534 ───────────
// REF706: la prueba 2 sólo miraba cumplimiento; en privacidad y términos se podía
// cambiar «7593» por «7539», o borrarla, y seguía verde.
const PRIVACIDAD_Y_TERMINOS = [
  'src/components/Legal/Privacy/Es.astro',
  'src/components/Legal/Privacy/En.astro',
  'src/components/Legal/Privacy/Pt.astro',
  'src/pages/legal/privacy.astro',
  'src/pages/en/legal/privacy.astro',
  'src/pages/pt/legal/privacy.astro',
  'src/components/Legal/Terms/Es.astro',
  'src/components/Legal/Terms/En.astro',
  'src/components/Legal/Terms/Pt.astro',
  'src/pages/legal/terms.astro',
  'src/pages/en/legal/terms.astro',
  'src/pages/pt/legal/terms.astro',
];

test('2b · privacidad y términos (es, en, pt) nombran la 7593 y la 6534 donde hablan de Paraguay', (t) => {
  const mal = [];
  for (const archivo of PRIVACIDAD_Y_TERMINOS) {
    const ruta = join(RAIZ, archivo);
    if (!existsSync(ruta)) { mal.push(`${archivo}: NO EXISTE (no se pudo medir)`); continue; }
    const lineas = leerTexto(ruta).split('\n').filter((l) => /Paragua[yi]/.test(l) && l.includes('7593'));
    if (lineas.length === 0) { mal.push(`${archivo}: ninguna línea que hable de Paraguay nombra la 7593`); continue; }
    if (!lineas.some((l) => l.includes('6534'))) mal.push(`${archivo}: la línea de Paraguay con la 7593 no nombra la 6534`);
  }
  t.diagnostic(`archivos de privacidad y términos revisados: ${PRIVACIDAD_Y_TERMINOS.length}`);
  assert.deepEqual(mal, [], `Privacidad y términos tienen que nombrar la Ley 7593/2025 y la 6534/2020:\n  ${mal.join('\n  ')}`);
});

// ── 4 · lo que se dice de la 7593: «se adecua», sin fecha de vigencia ni «cumple» ──
// D-C1965: la 7593 todavía no rige y su fecha de vigencia no se leyó en el texto oficial.
// El tramo que va desde «7593» hasta el próximo « · », «6534» o etiqueta tiene que decir
// que Zymplo se adecua, y no puede afirmar que «cumple», ni una fecha o un «vigente desde».
// No se mira la línea entera: «Cumplir con obligaciones legales locales» es correcto.
const SE_ADECUA = /adecua|adapting|adequando/i;
const AFIRMA_DE_MAS = /cumpl|cumpr|compl(?:y|ies|iant)|vigen|vigor|in force|effective|\brige\b|desde|since|a partir|\b(?:19|20)\d{2}\b/i;

function tramosDeLa7593(linea) {
  const tramos = [];
  let desde = linea.indexOf('7593');
  while (desde !== -1) {
    let resto = linea.slice(desde).replace(/^7593\/2025/, '');
    const corte = resto.search(/ · |6534|<\//);
    if (corte !== -1) resto = resto.slice(0, corte);
    tramos.push(resto);
    desde = linea.indexOf('7593', desde + 4);
  }
  return tramos;
}

test('4 · cada mención de la 7593 dice que Zymplo se adecua, sin fecha de vigencia ni «cumple»', (t) => {
  const mal = [];
  let tramos = 0;
  for (const archivo of [...CUMPLIMIENTO, ...PRIVACIDAD_Y_TERMINOS]) {
    const ruta = join(RAIZ, archivo);
    if (!existsSync(ruta)) { mal.push(`${archivo}: NO EXISTE (no se pudo medir)`); continue; }
    leerTexto(ruta).split('\n').forEach((linea, i) => {
      for (const tramo of tramosDeLa7593(linea)) {
        tramos++;
        if (!SE_ADECUA.test(tramo)) mal.push(`${archivo}:${i + 1}  no dice que Zymplo se adecua: «7593${tramo.slice(0, 90)}»`);
        const de_mas = tramo.match(AFIRMA_DE_MAS);
        if (de_mas) mal.push(`${archivo}:${i + 1}  afirma de más («${de_mas[0]}»): «7593${tramo.slice(0, 90)}»`);
      }
    });
  }
  t.diagnostic(`menciones de la 7593 revisadas: ${tramos}`);
  // El denominador: 18 archivos, al menos una mención cada uno.
  assert.ok(tramos >= 18, `sólo se encontraron ${tramos} menciones de la 7593 en las 18 páginas legales`);
  assert.deepEqual(mal, [], `D-C1965: la 7593 se nombra diciendo que Zymplo se adecua, sin fecha ni «cumple»:\n  ${mal.join('\n  ')}`);
});

// ── 3 · ninguna página en castellano dice «Lei» ───────────────────────────
// «lei» sin letra pegada, mayúscula o minúscula («Lei 13.709», «lei brasileira»).
// «leí» (con tilde) es castellano y no coincide: la í cuenta como letra.
const LEI = /(?<![\p{L}])lei(?![\p{L}])/iu;

test('3 · ninguna página legal en castellano dice «Lei» (portugués)', (t) => {
  const paginas = paginasEnCastellano();
  const mal = [];
  for (const archivo of paginas) {
    leerTexto(join(RAIZ, archivo)).split('\n').forEach((linea, i) => {
      if (LEI.test(linea)) mal.push(`${archivo}:${i + 1}  ${linea.trim().slice(0, 110)}`);
    });
  }
  t.diagnostic(`páginas en castellano revisadas: ${paginas.length}`);
  // El denominador: si no encuentra las páginas, no midió.
  assert.ok(paginas.length >= 16, `sólo se encontraron ${paginas.length} páginas en castellano (se esperaban 8 componentes y 8 páginas)`);
  assert.deepEqual(mal, [], `«Lei» es portugués; en castellano es «Ley». Aparece en:\n  ${mal.join('\n  ')}`);
});
