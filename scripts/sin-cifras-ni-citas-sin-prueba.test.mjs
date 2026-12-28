// Control sobre dist/ (correr después de `npm run build`): rojo si vuelve una cifra o una cita
// que la web presentaba como real y no se pudo probar (2026-12-28).
// Cada regla mira sólo su zona, para no confundir textos legítimos de otras páginas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return archivos(p);
    return /\.(html|js|md|txt|json)$/.test(p) ? [p] : [];
  });
}

const texto = (p) =>
  readFileSync(p, 'utf8')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;|&#34;|&#x22;/g, '"')
    .replace(/&amp;|&#38;/g, '&')
    .replace(/\s+/g, ' ');

// Los nombres de los probadores no se escriben en el repo: sólo su huella (sha256 del nombre
// en minúsculas y sin tildes). Cada palabra de la zona se compara contra esas huellas.
const HUELLAS = new Set(JSON.parse(readFileSync(new URL('./huellas-probadores.json', import.meta.url), 'utf8')));
const huella = (palabra) =>
  createHash('sha256').update(palabra.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()).digest('hex');

const REGLAS = [
  {
    nombre: '/social: cifras, rótulo de MEI real y avales sin prueba',
    zona: /^social\//,
    prohibido: [
      /87 ?% de MEI/i, /147 mensajes/i, /en 3 minutos/i, /\+5h\/d[ií]a/i, /3 minutos = mi setup/i,
      /ROI recuperado/i, /De 2 horas a 2 minutos/i, /R\$ ?\d/, /MEI real\b/i, /Real MEI/i,
      /cliente real/i, /Screencast real/i, /stories reales/i, /testimoni/i, /12K MEI/i,
      /50 electricistas/i, /30 clientes/i, /2h\/dia/i, /\b10M\b/, /10 millones/i, /CAC [−-]/,
      /Retention \+/i, /K-factor/i, /1M (views|impressions|reach)/i, /100k UGC/i,
      /\d+ ?% (nuevos|de )?signups/i, /0% fee/i, /3\.5 ?%/, /Pro gr[aá]tis 1 ano/i, /Pro 1 año/i,
      /\d+ LLMs/i, /Cal\.com growth/i,
      // citas en primera persona sin autor real
      /No vuelvo a cobrar/i, /Vejo meu colega/i, /enquanto eu tomo caf/i,
    ],
  },
  {
    nombre: '/testers: citas, conteos y tarjetas sin nada que probar',
    zona: /^testers\//,
    prohibido: [
      /[«“]/, /relatos|reportes/i, /(Testado|Probado) · /i,
      /<p>Anotado\.<\/p>/,
      /\b\d{1,2}\/(08|09)\b/, /R\$ ?\d/, /✅✅✅/,
    ],
  },
  {
    nombre: 'soporte: plazo de respuesta prometido',
    zona: /legal\/support\//,
    prohibido: [
      /24 (business )?hours/i, /24 horas/i, /reply fast/i, /respondemos r[aá]pido/i,
      /respondemos en menos/i, /en un minuto/i, /em um minuto/i, /in a minute/i,
    ],
  },
  {
    nombre: 'AGENTS.md: países, cantidad de herramientas y tiempo del magic-link',
    zona: /^AGENTS\.md$/,
    prohibido: [/13 countries/i, /115\+/, /≤ ?30 ?(s\b|seconds)/i],
  },
  {
    nombre: 'todo dist: testimonios, «12 mil» y contadores fabricados',
    zona: /./,
    prohibido: [
      /12 mil personas/i, /847[^0-9].{0,40}(joined|se (juntaron|sumaron))/i, /useState\)?\(847\)/,
      /useState\)?\(1847\)/, /BRL: ?3247/, /4\.800\/mo/, /40 minutes a day saved/i,
      /No more chasing clients/i, /Tu ahorro estimado mensual/,
    ],
  },
];

test('dist/ existe y tiene páginas', () => {
  assert.ok(existsSync(DIST), 'falta dist/: corré antes npm run build');
  assert.ok(archivos(DIST).some((p) => p.endsWith('.html')), 'dist/ sin ningún HTML');
});

for (const { nombre, zona, prohibido } of REGLAS) {
  test(nombre, () => {
    const mirados = archivos(DIST).filter((p) => zona.test(p.slice(DIST.length + 1)));
    assert.ok(mirados.length > 0, `ningún archivo en la zona ${zona}: el control no miraría nada`);
    const hallados = [];
    for (const p of mirados) {
      const t = texto(p);
      for (const re of prohibido) if (re.test(t)) hallados.push(`${p.slice(DIST.length + 1)} · ${re}`);
    }
    assert.deepEqual(hallados, []);
  });
}

test('/testers: ningún nombre de probador (por huella)', () => {
  assert.ok(HUELLAS.size > 0, 'sin huellas: el control no miraría nada');
  const mirados = archivos(DIST).filter((p) => /^testers\//.test(p.slice(DIST.length + 1)));
  assert.ok(mirados.length > 0, 'ningún archivo en testers/: el control no miraría nada');
  const hallados = [];
  for (const p of mirados) {
    const palabras = new Set(texto(p).match(/[\p{L}\p{M}]+/gu) ?? []);
    for (const w of palabras) {
      const h = huella(w);
      // nunca se imprime el nombre: sólo el comienzo de su huella
      if (HUELLAS.has(h)) hallados.push(`${p.slice(DIST.length + 1)} · huella ${h.slice(0, 8)}`);
    }
  }
  assert.deepEqual(hallados, []);
});
