/** El botón de la cabecera en las páginas de los cuatro productos, medido sobre la web que se publica y sobre su componente. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PEDIR_ACCESO, cambiarComponente, cambiarPagina } from './entrar-de-productos';

const RAIZ = join(process.cwd(), 'web-nueva');
const VOCES = ['es', 'pt', 'en', 'voseo/es'];
// Escritos acá: si uno sale de la lista del paso, esta prueba lo tiene que ver.
const PRODUCTOS = ['zybiz', 'zychat', 'zycall', 'zymap'];

for (const voz of VOCES)
  for (const producto of PRODUCTOS)
    test(`${voz}/${producto}: pide acceso y lleva a la consulta del producto`, () => {
      const html = cambiarPagina(readFileSync(join(RAIZ, voz, producto, 'index.html'), 'utf8'), producto);
      const idioma = voz.split('/').at(-1) as keyof typeof PEDIR_ACCESO;
      const consulta = /<a href="([^"]+)" data-empezar=""/.exec(html)![1];
      assert.doesNotMatch(html, /data-entrar|quiero%20entrar|quero%20entrar|to%20sign%20in/);
      assert.match(html, new RegExp(`<a href="${consulta.replace(/[.?]/g, '\\$&')}"[^>]*>${PEDIR_ACCESO[idioma]}<span`));
    });

test('el componente cambia la cabecera y el menú, y deja igual las demás páginas', () => {
  const carpeta = join(RAIZ, '_next/static/chunks');
  const cambiados = readdirSync(carpeta)
    .filter((n) => n.endsWith('.js'))
    .map((n) => cambiarComponente(readFileSync(join(carpeta, n), 'utf8')))
    .filter((r) => r.cambios);
  assert.equal(cambiados.reduce((n, r) => n + r.cambios, 0), 2);

  // Se evalúa cada enlace cambiado, con el ingreso apagado y prendido.
  for (const { codigo } of cambiados) {
    const enlaces = [...codigo.matchAll(/\("a",\{href:\["zybiz"/g)].map((m) => {
      const desde = m.index + '("a",'.length;
      return `${codigo.slice(desde, codigo.indexOf('&&(0,', codigo.indexOf('children:[', desde)))}]}`;
    });
    assert.equal(enlaces.length, 2);
    for (const objeto of enlaces) {
      const [, pagina] = /\.includes\(([\w$]+)\)/.exec(objeto)!;
      const [, idioma, pais] = /\.h\)\(([\w$]+),([\w$]+)\)/.exec(objeto)!;
      const [, ing] = /([\w$]+)\.t\?\(0/.exec(objeto)!;
      const [, urls] = /\(0,([\w$]+)\.g\)/.exec(objeto)!;
      const [, wa] = /\(0,([\w$]+)\.h\)/.exec(objeto)!;
      const [, textos] = /:([\w$]+)\.nav\.signIn/.exec(objeto)!;
      const clase = [...objeto.matchAll(/onClick:([\w$]+)/g)].map((m) => m[1]);
      const armar = new Function(pagina, idioma, pais, ing, urls, wa, textos, ...clase, `return (${objeto})`);
      for (const ingreso of ['', 'https://ingreso.invalid']) {
        const correr = (p: string) =>
          armar(p, 'pt', 'br', { t: ingreso }, { g: () => 'ingreso' }, { h: () => 'entrar', m: (x: string) => `consulta:${x}` }, { nav: { signIn: 'Entrar' } }, ...clase.map(() => null));
        for (const producto of PRODUCTOS) {
          const a = correr(producto);
          assert.equal(a.href, `consulta:${producto}`);
          assert.equal(a.children[0], 'Pedir\u00a0acesso');
          assert.equal('data-entrar' in a, false);
          assert.equal(a.target, '_blank');
        }
        for (const otra of ['home', 'zymplo']) {
          const a = correr(otra);
          assert.equal(a.href, ingreso ? 'ingreso' : 'entrar');
          assert.equal(a.children[0], 'Entrar');
          assert.equal('data-entrar' in a, true);
          assert.equal(a.target, ingreso ? undefined : '_blank');
        }
      }
    }
  }
});
