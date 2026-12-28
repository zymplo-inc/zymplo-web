/** Corre al final de «npm run build»: necesita dist/. */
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

test('reconoce las variantes de escritura', () => {
  for (const texto of ['Ley N.º 1928', 'Ley n.º 1928', 'Ley núm. 1928', 'Ley nro. 1928', 'Ley de 1928', 'Lei n. 1928',
    'Ley &#xa0;1928', 'Ley <strong>1928</strong>', 'Set de Tributación', 'SUBSECRETARÍA DE ESTADO DE TRIBUTACIÓN',
    'Subsecretaría de Estado\n  de Tributación', 'Subsecretar&iacute;a de Estado de Tributaci&oacute;n', 'R.I.R.E.', 'Rire', 'Inai',
    'ante la SET (SIFEN)', 'perante a SET', 'with the SET', 'autoridad:r("SET")', '<td>RUC · SET</td>']) {
    assert.equal(retiradosEn(texto).length, 1, texto);
  }
});

test('deja pasar textos legítimos en inglés, en código y sobre leyes vigentes', () => {
  for (const texto of ['<button>ALL SET</button>', 'GET SET GO', 'TV SET', 'SET UP YOUR ACCOUNT', 'SET-TOP', 'ON DELETE SET NULL',
    'const SET = 1', 'el INAI fue disuelto', 'Law 1928 of 2018 (Colombia)', 'Ley 1928 de 2018 · Colombia (Convenio de Budapest)']) {
    assert.deepEqual(retiradosEn(texto), [], texto);
  }
});

test('la autoridad vieja de Paraguay se reconoce en cualquier redacción', () => {
  for (const texto of ['registrado en SET', 'timbrado SET', 'DNIT, antes SET', 'DNIT, ex SET', 'antes llamada SET', 'IVA, SET',
    '**SET**', 'SET exige timbrado', 'factura electrónica SET', 'para SET', 'Facturación SET y SIFEN', 'normas SET vigentes',
    'comprobantes SET', 'ANTE LA SET', 'SET: timbrado', 'SET - Paraguay', 'SET en Paraguay', 'the SET of Paraguay', 'S.E.T.']) {
    assert.equal(retiradosEn(texto).length, 1, texto);
  }
});

test('no marca SET en inglés o código, ni citas correctas del INAI y de la Ley 1928', () => {
  for (const texto of ['the SET of rules', 'with the SET button', 'type: "SET"', '{type:"SET"}', '<button>SET</button>',
    '<button class="x"> SET </button>', 'UPDATE t SET nombre = 1', 'READY, SET, GO', 'SET YOUR PASSWORD',
    'INAI, disuelto en 2025', 'el INAI, que fue disuelto', 'INAI (disuelto)', 'INAI fue extinguido', 'the former INAI', 'el ex INAI',
    'Ley 1928 de 24 de julio de 2018', 'Ley 1928 del 2018', 'Ley 1928 (2018)', 'Law 1928 of July 24, 2018',
    'Lei 1928 de 24 de julho de 2018']) {
    assert.deepEqual(retiradosEn(texto), [], texto);
  }
});

test('la Ley 1928 sin su año se reconoce con número abreviado o cortado de línea', () => {
  for (const texto of ['Law Nº. 1928', 'LEY NÚMERO 1928', 'Ley<br>1928', 'Ley<br />1928', 'Ley 1928 de 2012']) {
    assert.equal(retiradosEn(texto).length, 1, texto);
  }
});

test('el IVA de Uruguay, Bolivia y Costa Rica dice cómo lo trata el régimen nombrado', () => {
  const NOTAS = {
    '': { uy: 'ese régimen lo sustituye', bo: 'junto con IUE e IT', cr: 'sin créditos fiscales' },
    pt: { uy: 'esse regime o substitui', bo: 'junto com IUE e IT', cr: 'sem créditos fiscais' },
    en: { uy: 'replaced by that regime', bo: 'together with IUE and IT', cr: 'no input tax credits' },
  };
  for (const [general, notas] of Object.entries(NOTAS)) {
    for (const [pais, nota] of Object.entries(notas)) {
      const bandera = String.fromCodePoint(...[...pais].map((c) => c.charCodeAt(0) - 97 + 0x1F1E6));
      for (const ruta of general ? [general] : ['', pais]) {
        const fila = pagina(ruta).split(/<tr[\s>]/).find((f) => f.includes(bandera))?.split('</tr>')[0];
        assert.ok(fila?.includes(nota), `${ruta || 'es'} · ${pais}: falta «${nota}»`);
      }
    }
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
