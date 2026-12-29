// Las tres guías de difusión no publican nombres de modelos, importes ni cifras sin fuente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PAGINAS = ['index.astro', 'c/index.astro', 'c-radical/index.astro'];

const REGLAS = [
  ['modelo de IA con nombre', new RegExp(['cl' + 'aude', 'gpt', 'grok', 'qwen', 'llms?\\b'].join('|'), 'i')],
  ['importe', /(R\$|US\$|[$€])\s?\d/],
  ['horas, meses o minutos como resultado', /(?<![\w.])\+?\d+\s?(h\b|h\/|horas?\b|meses\b|minutos?\b|min\b)/i],
  ['proyección de alcance o viralidad', /K-factor|\d+(\.\d+)?\s?[kM]\b\+?\s*(reach|views|impressions|UGC)|\+\d+k\/mes/i],
];

function texto(pagina) {
  const fuente = readFileSync(new URL(`../src/pages/social/${pagina}`, import.meta.url), 'utf8');
  return fuente.replace(/<style[\s\S]*?<\/style>/g, '');
}

for (const pagina of PAGINAS) {
  for (const [nombre, patron] of REGLAS) {
    test(`social/${pagina}: sin ${nombre}`, () => {
      const lineas = texto(pagina).split('\n').filter((l) => patron.test(l));
      assert.deepEqual(lineas, []);
    });
  }
}
