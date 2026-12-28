// Cada logo dibujado en código lleva la capa oculta, con los mismos trazados que public/brand/isotipo.svg,
// sin verse (display none) y fuera del árbol de accesibilidad (aria-hidden).
// Correr: node --test scripts/la-capa-de-los-logos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const leer = (p) => readFileSync(join(RAIZ, p), 'utf8');
const archivos = (d) => readdirSync(join(RAIZ, d), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? archivos(join(d, e.name)) : [join(d, e.name)]));

const ID = 'IHS-Jn651';
const grupo = leer('public/brand/isotipo.svg').match(new RegExp(`<g id="${ID}"[^>]*>(<path[^>]*>)`))[1];
const atributo = (n) => grupo.match(new RegExp(` ${n}="([^"]*)"`))[1];
const T = atributo('transform');
const D = atributo('d');

// Un logo = un trazo inferior del isotipo escrito como dato de dibujo (no como `key` de React).
const LOGO = /(?:d=\\?"|\\?"d\\?":\\?"|d:"|72 22",")M22 56 Q48 86 74 56/g;
const cuantos = (s, re) => (s.match(re) ?? []).length;
const veces = (s, t) => s.split(t).length - 1;

const EN_HTML = `<g id="${ID}" style="display:none" aria-hidden="true"><path transform="${T}" d="${D}"></path></g>`;
const EN_CARGA = JSON.stringify(['$', 'g', null, { id: ID, style: { display: 'none' }, 'aria-hidden': 'true', children: ['$', 'path', null, { transform: T, d: D }] }]);
const EN_GUION = JSON.stringify(EN_CARGA).slice(1, -1);
const literal = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EN_JS = new RegExp(literal('("g",{id:"IHS-Jn651",style:{display:"none"},"aria-hidden":"true",children:(0,') + '\\w+' + literal(`.jsx)("path",{transform:"${T}",d:"${D}"})})`), 'g');
const enFuente = (estilo) => new RegExp(`<g id="${ID}" ${literal(estilo)} aria-hidden="true">\\s*<path transform="${literal(T)}" d="${literal(D)}" />\\s*</g>`, 'g');

function revisar(rutas, medir) {
  const fallas = [];
  let logos = 0;
  for (const p of rutas) {
    const s = leer(p);
    const n = cuantos(s, LOGO);
    if (n === 0 && !s.includes(ID)) continue;
    logos += n;
    const bien = medir(s, p);
    if (bien !== n || veces(s, ID) !== n) fallas.push(`${p}: ${n} logos, ${bien} capas correctas, ${veces(s, ID)} veces el id`);
  }
  assert.deepEqual(fallas, []);
  return logos;
}

test('componentes de src/', () => {
  const n = revisar(archivos('src').filter((p) => /\.(astro|tsx|jsx|ts|html)$/.test(p)),
    (s, p) => cuantos(s, enFuente(p.endsWith('x') ? "style={{ display: 'none' }}" : 'style="display:none"')));
  assert.ok(n >= 6, `sólo ${n} logos`);
});

test('web-nueva: el dibujo de cada página HTML, logo por logo', () => {
  let logos = 0;
  const fallas = [];
  for (const p of archivos('web-nueva').filter((x) => x.endsWith('.html'))) {
    const marcado = leer(p).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    for (const [svg] of marcado.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/g)) {
      if (!cuantos(svg, LOGO)) continue;
      logos++;
      if (veces(svg, EN_HTML) !== 1 || veces(svg, ID) !== 1) fallas.push(p);
    }
  }
  assert.deepEqual(fallas, []);
  assert.ok(logos >= 69, `sólo ${logos} logos`);
});

test('web-nueva: la carga de React (.txt y guiones del HTML)', () => {
  const txt = revisar(archivos('web-nueva').filter((p) => p.endsWith('.txt')), (s) => veces(s, EN_CARGA));
  assert.ok(txt >= 57, `sólo ${txt} logos`);
  const fallas = [];
  for (const p of archivos('web-nueva').filter((x) => x.endsWith('.html'))) {
    const guiones = (leer(p).match(/<script\b[^>]*>[\s\S]*?<\/script>/g) ?? []).join('');
    const n = cuantos(guiones, LOGO);
    if (veces(guiones, EN_GUION) !== n || veces(guiones, ID) !== n) fallas.push(p);
  }
  assert.deepEqual(fallas, []);
});

test('web-nueva: los trozos de JavaScript que dibujan el logo en el navegador', () => {
  const n = revisar(archivos('web-nueva/_next').filter((p) => p.endsWith('.js')), (s) => cuantos(s, EN_JS));
  assert.ok(n >= 19, `sólo ${n} logos`);
});

test('los archivos publicados no llevan metadatos de texto', () => {
  const TEXTO = new Set(['tEXt', 'iTXt', 'zTXt']);
  const FIRMA = Buffer.from('89504e470d0a1a0a', 'hex');
  const fallas = [];
  for (const p of ['public', 'web-nueva'].flatMap(archivos)) {
    if (p.endsWith('.svg') && /<metadata\b/.test(leer(p))) fallas.push(p);
    if (!/\.(png|ico)$/.test(p)) continue;
    const b = readFileSync(join(RAIZ, p));
    // Un .ico puede traer varios PNG adentro: se recorre cada uno.
    for (let base = b.indexOf(FIRMA); base !== -1; base = b.indexOf(FIRMA, base + 8)) {
      for (let i = base + 8; i + 8 <= b.length;) {
        const tipo = b.toString('latin1', i + 4, i + 8);
        if (TEXTO.has(tipo)) fallas.push(`${p}: ${tipo}`);
        if (tipo === 'IEND') break;
        i += 12 + b.readUInt32BE(i);
      }
    }
  }
  assert.deepEqual(fallas, []);
});
