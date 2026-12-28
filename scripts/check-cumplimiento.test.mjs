/** npm run build && node --test scripts/check-cumplimiento.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { retiradosEn, revisar } from './check-cumplimiento.mjs';

const raiz = join(import.meta.dirname, '..');
const pagina = (ruta) => readFileSync(join(raiz, 'dist', ruta, 'legal/compliance/index.html'), 'utf8');

test('reconoce cada organismo y ley retirados', () => {
  for (const texto of ['IRE · RIRE', 'factura ante la SET', 'Subsecretaría de Estado de Tributación', 'LFPDPPP · INAI',
    'Ley 1928', 'Lei nº 1928', 'Law No. 1928', 'Ley N° 1.928', 'Ley&nbsp;1928']) {
    assert.equal(retiradosEn(texto).length, 1, texto);
  }
});

test('no confunde lo que se le parece', () => {
  for (const texto of ['new Set()', 'set up', 'SETTINGS', 'OFFSET', 'INAIGEM', 'fundada en 1928', 'Ley 19.628', 'DNIT', 'IRE · IRP']) {
    assert.deepEqual(retiradosEn(texto), [], texto);
  }
});

test('rotura: un texto retirado en una página pone rojo, y sin la carpeta no se da por medido', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'cumplimiento-'));
  try {
    mkdirSync(join(tmp, 'dist/py'), { recursive: true });
    writeFileSync(join(tmp, 'dist/py/index.html'), '<td>DNIT</td>');
    assert.deepEqual(revisar(tmp, ['dist']).hallazgos, []);
    writeFileSync(join(tmp, 'dist/py/index.html'), '<td>SET</td>');
    assert.equal(revisar(tmp, ['dist']).hallazgos.length, 1);
    assert.throws(() => revisar(tmp, ['src']), /no se midió/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('la fuente de las páginas y dist/ están limpias', () => {
  const { archivos, hallazgos } = revisar(raiz);
  assert.ok(archivos > 500, `sólo ${archivos} archivos: no se midió`);
  assert.deepEqual(hallazgos, []);
});

const BANDERA = /<td[^>]*>\s*([\u{1F1E6}-\u{1F1FF}]{2})/gu;
const paisDe = (bandera) => [...bandera].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 97)).join('');

test('el número de países que se afirma es el que la página muestra, en es, pt y en', () => {
  for (const [ruta, frase] of [['', /opera en (\d+) países/], ['pt', /opera em (\d+) países/], ['en', /operates in (\d+) countries/]]) {
    const html = pagina(ruta);
    const paises = [...html.matchAll(BANDERA)].map((m) => paisDe(m[1]));
    assert.equal(Number(html.match(frase)?.[1]), paises.length, ruta || 'es');
    for (const pais of paises) assert.ok(pagina(pais).includes('<table'), `falta la página de ${pais}`);
  }
});

// Lo que antes sólo estaba en src/i18n/ (y en py, sus tres siglas) tiene que llegar a la fila del país.
const DATOS = {
  bo: ['IVA'], cl: ['IVA'], co: ['DIAN'], cr: ['Hacienda', 'IVA'], ec: ['IVA'], es: ['IRPF', 'IVA', 'Hacienda'],
  mx: ['SAT'], py: ['DNIT', 'IRP', 'IRE'], us: ['IRS'], uy: ['IVA'],
};

test('cada país muestra sus datos tributarios, en su página y en las tres generales', () => {
  for (const [pais, datos] of Object.entries(DATOS)) {
    const bandera = String.fromCodePoint(...[...pais].map((c) => c.charCodeAt(0) - 97 + 0x1F1E6));
    for (const ruta of [pais, '', 'pt', 'en']) {
      const fila = pagina(ruta).split(/<tr[\s>]/).find((f) => f.includes(bandera))?.split('</tr>')[0];
      assert.ok(fila, `${ruta || 'es'}: sin fila de ${pais}`);
      for (const dato of datos) assert.match(fila, new RegExp(`\\b${dato}\\b`), `${ruta || 'es'} · ${pais}`);
    }
  }
});
