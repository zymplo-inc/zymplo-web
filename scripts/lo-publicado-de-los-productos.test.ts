/** Lo que se publica en `dist/`, leído después de `entrar-de-productos.ts`. No llama al paso: mide lo que dejó. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { PRODUCTOS, revisarPagina, type BOTON } from './lo-que-dice-el-boton';

const DIST = join(process.cwd(), 'dist');
const recorrer = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(join(dir, e.name)) : [join(dir, e.name)]));

assert.ok(existsSync(DIST), 'falta dist/: antes va `npm run build`');
const paginas = recorrer(DIST).filter((r) => basename(r) === 'index.html' && (PRODUCTOS as readonly string[]).includes(basename(dirname(r))));
// La web nueva es la que trae el componente `_next`; cada una declara su idioma.
const nuevas = paginas.map((ruta) => ({ ruta, html: readFileSync(ruta, 'utf8') })).filter((p) => p.html.includes('/_next/static/'));

test('las páginas de producto publicadas dicen «Hablar por WhatsApp» y abren la consulta del producto', () => {
  assert.equal(nuevas.length, paginas.length);
  for (const producto of PRODUCTOS)
    for (const voz of ['es', 'pt', 'en']) assert.ok(existsSync(join(DIST, voz, producto, 'index.html')), `falta ${voz}/${producto}`);
  for (const { ruta, html } of nuevas) {
    const idioma = /<html[^>]*\blang="(es|pt|en)/.exec(html)![1] as keyof typeof BOTON;
    try {
      revisarPagina(html, idioma, basename(dirname(ruta)) as (typeof PRODUCTOS)[number]);
    } catch (e) {
      throw new Error(`${ruta.slice(DIST.length + 1)}: ${(e as Error).message}`);
    }
  }
});

test('el componente que esas páginas cargan es el cambiado', () => {
  const leidos = new Map<string, string>();
  const leer = (ruta: string) => leidos.get(ruta) ?? leidos.set(ruta, readFileSync(ruta, 'utf8')).get(ruta)!;
  for (const { ruta, html } of nuevas) {
    // Cada portada trae su copia de `_next`: la dirección del guion dice cuál.
    const guiones = [...html.matchAll(/<script[^>]* src="(\/[^"]*_next\/static\/[^"]+\.js)/g)].map((m) => join(DIST, m[1]));
    for (const guion of guiones) assert.ok(existsSync(guion), `${ruta}: no está ${guion}`);
    const conCartel = guiones.filter((g) => leer(g).includes('"data-cartel"'));
    assert.ok(conCartel.length > 0, `${ruta}: no carga el componente del cartel`);
    for (const guion of conCartel) assert.match(leer(guion), /"data-consulta-producto"[\s\S]*Conversar pelo\s+WhatsApp|Conversar pelo\s+WhatsApp[\s\S]*"data-consulta-producto"/, `${ruta}: ${basename(guion)} es el componente sin cambiar`);
  }
});
