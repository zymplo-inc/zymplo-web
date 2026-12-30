/** El botón de la cabecera en las páginas de los cuatro productos, medido sobre la web que entra al armado y sobre su componente. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cambiarComponente, cambiarPagina } from './entrar-de-productos';
import { FRASES, PRODUCTOS, revisarPagina } from './lo-que-dice-el-boton';

const RAIZ = join(process.cwd(), 'web-nueva');
const VOCES = ['es', 'pt', 'en', 'voseo/es'];

for (const voz of VOCES)
  for (const producto of PRODUCTOS)
    test(`${voz}/${producto}: dice que abre WhatsApp y lleva a la consulta que nombra el producto`, () => {
      const html = cambiarPagina(readFileSync(join(RAIZ, voz, producto, 'index.html'), 'utf8'), producto);
      revisarPagina(html, voz.split('/').at(-1) as keyof (typeof FRASES)['zybiz'], producto);
    });

const carpeta = join(RAIZ, '_next/static/chunks');
const cambiados = readdirSync(carpeta)
  .filter((n) => n.endsWith('.js'))
  .map((n) => cambiarComponente(readFileSync(join(carpeta, n), 'utf8')))
  .filter((r) => r.cambios);

test('el componente cambia la cabecera y el menú, y deja igual las demás páginas', () => {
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
          assert.equal(a.children[0], 'Conversar pelo\u00a0WhatsApp');
          assert.equal('data-entrar' in a, false);
          assert.equal('data-consulta-producto' in a, true);
          assert.equal(a.target, '_blank');
        }
        for (const otra of ['home', 'zymplo']) {
          const a = correr(otra);
          assert.equal(a.href, ingreso ? 'ingreso' : 'entrar');
          assert.equal(a.children[0], 'Entrar');
          assert.equal('data-entrar' in a, true);
          assert.equal('data-consulta-producto' in a, false);
          assert.equal(a.target, ingreso ? undefined : '_blank');
        }
      }
    }
  }
});

test('el cartel del QR abierto desde el botón de producto no ofrece la cuenta', () => {
  for (const { codigo, carteles } of cambiados) {
    assert.equal(carteles, 1);
    // De dónde sale el ingreso del cartel y cuándo se dibuja el acceso a la cuenta, evaluados como quedan.
    const ingreso = /,([\w$]+)=([\w$]+)\.t&&!([\w$]+)\.origin\?\.hasAttribute\("data-consulta-producto"\)\?([\w$]+)\.x\[([\w$]+)\]:null,/.exec(codigo)!;
    const [, h, ing, datos, urls, idioma] = ingreso;
    const cuenta = /!([\w$]+)&&!([\w$]+)\.origin\?\.hasAttribute\("data-consulta-producto"\)&&\(0,[\w$]+\.jsx\)\(/.exec(codigo)!;
    assert.deepEqual([cuenta[1], cuenta[2]], [h, datos]);
    const [, h2] = cuenta;
    const evaluar = new Function(ing, urls, idioma, datos, `const ${h}=${ingreso[0].slice(ingreso[0].indexOf('=') + 1, -1)}; return [${h}, ${cuenta[0].slice(0, cuenta[0].indexOf('&&(0,')).replaceAll(`!${h2}`, `!${h}`)}];`);
    const boton = (producto: boolean) => ({ origin: { hasAttribute: () => producto } });
    for (const ingresoPrendido of ['', 'https://ingreso.invalid']) {
      const correr = (producto: boolean) => evaluar({ t: ingresoPrendido }, { x: { pt: 'ingreso' } }, 'pt', boton(producto));
      assert.deepEqual(correr(true), [null, false]);
      assert.deepEqual(correr(false), ingresoPrendido ? ['ingreso', false] : [null, true]);
    }
  }
});
