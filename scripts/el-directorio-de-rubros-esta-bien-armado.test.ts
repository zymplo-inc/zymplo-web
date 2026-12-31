import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controlarLista, controlarPublicado, familiasDeLaCarga, type Lista } from './control-del-directorio';

const lista: Lista = { filas: 2, familias: ['a', 'b'], rubros: [{ id: 'uno', caso: 'oficio', familia: 'a' }, { id: 'dos', caso: 'oficio', familia: 'b' }] };
const bien = [
  { id: 'a', nombre: 'A', rubros: [{ id: 'uno', n: 'uno' }] },
  { id: 'b', nombre: 'B', rubros: [{ id: 'dos', n: 'dos' }] },
];
const dice = (p: string[], re: RegExp) => assert.ok(p.some((x) => re.test(x)), `esperaba ${re} y salió ${JSON.stringify(p)}`);

test('la lista de la web está bien armada', () => {
  assert.deepEqual(controlarLista(JSON.parse(readFileSync(new URL('./rubros-267.json', import.meta.url), 'utf8'))), []);
});
test('un directorio sano pasa', () => {
  assert.deepEqual(controlarLista(lista), []);
  assert.deepEqual(controlarPublicado(bien, lista), []);
});
test('frena un id repetido', () => {
  dice(controlarLista({ ...lista, filas: 3, rubros: [...lista.rubros, lista.rubros[0]] }), /repetidos/);
  dice(controlarPublicado([...bien, { id: 'b', nombre: 'B', rubros: [{ id: 'uno', n: 'uno' }] }], lista), /repetidos/);
});
test('frena un nombre vacío', () => {
  dice(controlarPublicado([{ id: 'a', nombre: 'A', rubros: [{ id: 'uno', n: ' ' }] }, bien[1]], lista), /no tiene nombre/);
  dice(controlarPublicado([{ ...bien[0], nombre: '' }, bien[1]], lista), /familia «a» no tiene nombre/);
});
test('frena una familia que no existe', () => {
  dice(controlarLista({ ...lista, familias: ['a'] }), /no existe/);
  dice(controlarPublicado([{ ...bien[0], id: 'z' }, bien[1]], lista), /no está en la lista/);
});
test('lee las familias de la carga de React', () => {
  const carga = JSON.stringify(JSON.stringify({ familias: [{ id: 'a', icono: 'Car', nombre: 'A', rubros: [{ id: 'uno', n: 'uno', caso: 'oficio', b: 'uno' }] }] }));
  assert.deepEqual(familiasDeLaCarga(carga), [bien[0]]);
});
