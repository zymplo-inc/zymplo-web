// El control de rótulos tiene que ver también la palabra sola que pinta el JS, sin marcar nombres técnicos.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const marcadas = (casos) => {
  const dist = mkdtempSync(join(tmpdir(), 'check-pie-'));
  mkdirSync(join(dist, '_next'));
  casos.forEach((texto, i) => writeFileSync(join(dist, '_next', `caso-${i}.js`), texto));
  const r = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/check-pie.ts', dist], { encoding: 'utf8' });
  rmSync(dist, { recursive: true, force: true });
  // El control lista hasta 15: por eso cada tanda es más chica que eso.
  return casos.map((_, i) => r.stderr.includes(`_next/caso-${i}.js:`));
};

test('marca el rótulo de una sola palabra en el JS', () => {
  const casos = [
    'x={label:"Demo"}', 'x={label:"Ejemplo:"}', "x={title:'Exemplo'}", 'x={children:"example"}',
    'x={"aria-label":"demo"}', '{"children":["Demo"]}', 'e("span",null,`Example`)', 'x={k:"ejemplo…"}',
  ];
  assert.deepEqual(marcadas(casos), casos.map(() => true));
});

test('deja pasar los nombres técnicos', () => {
  const casos = [
    '{"demo":{"heading":"x"}}', '{"data-section":"demo"}', 't("demo"),className:x', 'x={kind:"example"}',
    'x={label:tuCaso.demo}', 'x={"Demo":1}',
  ];
  assert.deepEqual(marcadas(casos), casos.map(() => false));
});
