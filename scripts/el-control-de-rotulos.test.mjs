/**
 * Casos de los controles de rótulos (`check-pie.ts` y `check-i18n.ts`): qué textos frenan y cuáles pasan.
 * Cada caso va solo en una carpeta temporal y se corre el control entero, como corre en el armado.
 * Uso: node --test scripts/el-control-de-rotulos.test.mjs
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';

const raiz = join(import.meta.dirname, '..');

/** Escribe el caso en una carpeta propia, corre el control y devuelve cuántos rótulos cuenta. */
const contar = async (control, archivo, contenido, patron) => {
  const carpeta = await mkdtemp(join(tmpdir(), 'rotulos-'));
  try {
    await writeFile(join(carpeta, archivo), contenido);
    const salida = await new Promise((listo) =>
      execFile(process.execPath, ['--import', 'tsx', `scripts/${control}`, carpeta], { cwd: raiz }, (_e, o, err) => listo(o + err)),
    );
    const m = salida.match(patron);
    assert.ok(m, `${control} no dio su resumen: ${salida.slice(0, 300)}`);
    return Number(m[1]);
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
};

// Con un solo archivo, check-pie cuenta siempre 1 («el control mira de menos»): un rótulo suma por encima.
const rojoEnPie = async (archivo, contenido) => (await contar('check-pie.ts', archivo, contenido, /check-pie: (\d+) con/)) > 1;
const rojoEnI18n = async (valor) =>
  (await contar('check-i18n.ts', 'es-py.json', JSON.stringify({ x: valor }), /(\d+) con rótulo/)) > 0;

const js = (t) => ['caso.js', `var a=${JSON.stringify(t)};`];
const h2 = (t) => ['caso.html', `<h2>${t}</h2>`];
const html = (t) => ['caso.html', t];
const crudo = (t) => ['caso.js', t];
const txt = (t) => ['caso.txt', t];
const enJsYTitulo = (textos) => textos.flatMap((t) => [js(t), h2(t)]);

const ROJOS = [
  // Etiquetas que pegan palabras.
  crudo("var a='<b>Nuevo</b><span>Ejemplo: cobrar</span>';"),
  crudo("var a='<span>Paso 1</span><span>Exemplo: cobrar</span>';"),
  crudo("var a='Cobrá.<span>Ejemplo: cobrar</span>';"),
  crudo("var a='<strong>Zy</strong><em>Example: get paid</em>';"),
  txt('<span>Paso</span><span>Ejemplo: cobrar</span>'),
  html('<script>var a="<b>Nuevo</b><span>Ejemplo: cobrar</span>";</script>'),
  // «demos» con artículo o posesivo delante.
  ...enJsYTitulo([
    'Mirá ya los demos',
    'Probá ya las demos',
    'Veja já as demos',
    'Si las demos no alcanzan, escribinos',
    'Cuando las demos estén listas te avisamos',
    'No las demos: entrá directo',
    'Pensá en más demos',
  ]),
  // La palabra de atrás no convierte un título en verbo.
  ...enJsYTitulo([
    'Ver demos de alta calidad',
    'Mirá las demos el lunes',
    'Nuestras demos un clic',
    'Ver demos la semana que viene',
    'Videos demos gracias a Zy',
  ]),
  // El cierre de una etiqueta no hace un nombre técnico.
  crudo("var a='<p>demo:ya podés cobrar</p>';"),
  crudo("var a='<li>example:tu turno</li>';"),
  // Opciones de un datalist.
  html('<datalist id="l"><option value="demo"></datalist>'),
  html('<datalist id="l"><option value="ejemplos"></datalist>'),
  // Texto pegado que no es un dominio.
  html('<input placeholder="Ej.ejemplo">'),
  html('<input type="submit" value="Ver.demos">'),
  // Tras un paréntesis.
  crudo('var a="(example:pay)";'),
  // Lo que ya frenaba.
  crudo('var a="\\u0045jemplo: cobrar";'),
  crudo('var a="Ejemplo\\u003a cobrar";'),
  crudo('var a="\\u003cb\\u003eEjemplos:\\u003c/b\\u003e";'),
  js('POR EJEMPLO: COBRAR'),
  html('<p><b>Ejemplos:</b>cobrar</p>'),
  html('<p>Ejemplo&#58; cobrar</p>'),
  html('<input type="submit" value="Demos">'),
  html('<input placeholder="Ejemplo: cobrar">'),
  html('<input placeholder="Ejemplos">'),
  html('<meta name="description" content="Ejemplos: cobrar">'),
  html('<input type="submit" value="Ver demos">'),
  html('<select><optgroup label="Ejemplos"></optgroup></select>'),
];

const VERDES = [
  // Correos y dominios de muestra, y valores internos.
  ...['you@example.com', 'tu@example.com', 'voce@example.com', 'voce@exemplo.com.br', 'nombre@ejemplo.com'].map((c) =>
    html(`<input placeholder="${c}">`),
  ),
  html('<input placeholder="www.example.com">'),
  html('<input value="example.com">'),
  html('<meta name="x" content="example.com">'),
  html('<meta name="x" content="com.example.app">'),
  html('<select><option value="demo">Uno</option></select>'),
  html('<button value="demo">Uno</button>'),
  html('<input type="checkbox" value="demos">'),
  html('<input type="radio" value="example">'),
  // Código.
  crudo('var a="demo:ready";'),
  crudo('var a="demo:flex";'),
  crudo("on('example:change',f);"),
  crudo('getItem("demo:v1");'),
  crudo('var a="sm:flex demo:hidden";'),
  crudo('var z=n>demo:e;'),
  txt('demo:true'),
  // Verbos.
  ...['Demos forma a tu idea', 'Demos a conocer tu negocio', 'Demos juntos el primer paso'].flatMap((t) => [js(t), h2(t)]),
  html('<p>Já <b>demos</b> baixa</p>'),
];

const ROJOS_I18N = [
  'Mirá ya los demos',
  'Veja já as demos',
  'Si las demos no alcanzan',
  'Pensá en más demos',
  'Ver demos de alta calidad',
  'Nuestras demos un clic',
];
const VERDES_I18N = ['Demos forma a tu idea', 'Demos a conocer tu negocio', 'Demos juntos el primer paso'];

const concurrency = Math.max(2, availableParallelism());

describe('frenan', { concurrency }, () => {
  for (const [archivo, contenido] of ROJOS) {
    test(`check-pie · ${archivo} · ${contenido}`, async () => assert.equal(await rojoEnPie(archivo, contenido), true));
  }
  for (const valor of ROJOS_I18N) test(`check-i18n · ${valor}`, async () => assert.equal(await rojoEnI18n(valor), true));
});

describe('pasan', { concurrency }, () => {
  for (const [archivo, contenido] of VERDES) {
    test(`check-pie · ${archivo} · ${contenido}`, async () => assert.equal(await rojoEnPie(archivo, contenido), false));
  }
  for (const valor of VERDES_I18N) test(`check-i18n · ${valor}`, async () => assert.equal(await rojoEnI18n(valor), false));
});
