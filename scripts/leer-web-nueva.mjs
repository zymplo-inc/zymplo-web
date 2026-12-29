/**
 * Ejecuta en Node el código ya compilado de `web-nueva/` (los guiones de Turbopack), para preguntarle qué texto pinta en
 * cada país. No hay navegador en el build: esto corre el mismo diccionario y el mismo resolvedor que corre la pantalla.
 * Los nombres y números de módulo cambian en cada export: se buscan por lo que el módulo hace, y si no está, es un error.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export function cargarWebNueva(carpeta) {
  const fabricas = new Map();
  const mundo = vm.createContext({ console, URL, URLSearchParams, Intl, TextEncoder, TextDecoder, setTimeout, clearTimeout });
  mundo.self = mundo.window = mundo;
  for (const archivo of readdirSync(carpeta).filter((f) => f.endsWith('.js') && !f.startsWith('turbopack')).sort()) {
    mundo.TURBOPACK = [];
    vm.runInContext(readFileSync(join(carpeta, archivo), 'utf8'), mundo, { filename: archivo });
    for (const trozo of mundo.TURBOPACK) {
      let ids = [];
      for (const cosa of trozo.slice(1)) {
        if (typeof cosa !== 'function') { ids.push(cosa); continue; }
        for (const id of ids) fabricas.set(id, cosa);
        ids = [];
      }
    }
  }

  const modulos = new Map();
  const modulo = (id) => {
    let m = modulos.get(id);
    if (!m) modulos.set(id, (m = { exports: {}, esm: false }));
    return m;
  };
  const corridas = new Set();
  const pedir = (id) => {
    const fabrica = fabricas.get(id);
    if (!fabrica) throw new Error(`web-nueva: falta el módulo ${id}`);
    if (!corridas.has(fabrica)) {
      corridas.add(fabrica);
      const propio = modulo(id);
      const contexto = {
        i: pedir,
        r: pedir,
        s(lista, otro) {
          const quien = otro === undefined ? propio : modulo(otro);
          quien.esm = true;
          const destino = quien.exports;
          for (let n = 0; n < lista.length; ) {
            const nombre = lista[n++];
            if (lista[n] === 0) { destino[nombre] = lista[n + 1]; n += 2; continue; }
            const leer = lista[n++];
            if (typeof lista[n] === 'function') n++;
            Object.defineProperty(destino, nombre, { get: leer, enumerable: true, configurable: true });
          }
        },
        v(valor, otro) { (otro === undefined ? propio : modulo(otro)).exports = valor; },
        g: mundo,
      };
      fabrica(contexto, propio, propio.exports);
    }
    // Un módulo sin `s()` es CommonJS (los JSON del diccionario): quien lo importa espera `.default`.
    const m = modulo(id);
    return m.esm ? m.exports : { ...m.exports, default: m.exports };
  };

  /** Los exports de los módulos cuyo código cumple `es`. */
  const buscar = (es) => [...fabricas].filter(([, f]) => es(String(f))).map(([id]) => pedir(id));
  return { buscar };
}
