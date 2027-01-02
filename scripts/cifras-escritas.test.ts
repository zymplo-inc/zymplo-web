import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cifrasEn, leerExcepciones, type Clase } from './cifras-escritas';
import { sinCifraDeHerramientas } from './sin-cifra-de-herramientas';

const ROJO: Record<Clase, string[]> = {
  rubros: [
    // en palabras
    'duzentos ramos', 'doscientos oficios', 'two hundred trades', 'cientos de oficios', 'centenas de ofícios', 'mil oficios',
    'a thousand trades', 'doscientos sesenta y dos oficios', 'two hundred and sixty-two trades', 'trezentas profissões', 'dozens of trades',
    // una palabra en el medio
    '262 different trades', '262 distintos oficios', '262 diferentes rubros', '262 outras profissões', '262 tipos diferentes de trabalho', '262 mil oficios',
    // bloques separados
    '<div>262</div><div>oficios</div>', '<p>262</p><p>ramos</p>', '262<br>oficios', '<li>262</li>\n<li>trades</li>', '<h2>262</h2> <small>oficios</small>',
    // entidades y marcas
    '262&#160;oficios', '262&#xa0;oficios', '262&nbsp;oficios', '262\\u00a0oficios', '262<sup>+</sup> trades', '*262* rubros', '__262__ rubros', '_262_ rubros', '**262** activities',
    // el otro orden
    'Rubros: 262', 'oficios (262)', 'Trades: +262', '<dt>Rubros:</dt><dd>262</dd>',
    // los otros nombres
    '262 sectores', '262 setores', '262 sectors', '262 categorías', '262 categorias', '262 categories', '262 industries', '262 segmentos', '262 segments',
    '262 negocios', '262 negócios', '262 businesses', '262 especialidades', '262 specialties',
    // lo que ya veía
    '262 rubros', 'más de 262 oficios', '262+ trades', '+262 ramos', '262 types of work', '262 tipos de negócio', '1.262 professions',
    // una palabra entre el nombre y la cifra; tipos de empresa
    'Trades covered: 262', 'Oficios cubiertos: 262', '262 kinds of company', '262 types of companies', '262 tipos de empresa',
    // de la primera lectura (B1)
    'un centenar de oficios', '262-rubros', '262 servicios', '262 serviços', '262 services', '262 profesionales', '262 profissionais', '262 professionals',
    'a hundred and one trades', 'a hundred and one different trades',
  ],
  paises: [
    '13 países', '13 paises', '13 countries', '13 COUNTRIES', 'trece países', 'treze países', 'thirteen countries', 'em dois países', 'en dos países', 'Dos países',
    '13 distintos países', '<div>13</div><div>países</div>', '13&#160;countries', '13 pa&iacute;ses', 'Países: 13', 'countries (13)', '**13** países',
    // de la primera lectura (B1)
    'en 13 mercados', '13 markets', '13 naciones', '13 nações', '13 nations', 'una veintena de países', 'uma centena de países', 'trece (13) países',
    'Countries: thirteen', '13-country coverage',
  ],
  herramientas: [
    'cinco herramientas', 'Cinco ferramentas', 'Five tools', '5 tools', 'las cinco mejores herramientas', '<span>Cinco</span> <span>herramientas.</span>',
    '5<br>herramientas', 'Herramientas: 5', 'ferramentas (5)',
    // de la primera lectura (B1)
    '5 apps', '5 productos', '5 produtos', '5 products', '5 en 1', '5 em 1', '5-in-1', 'Cinco en uno', '5 excellent and useful tools', '5×tools', '5&times;tools',
  ],
};

for (const clase of Object.keys(ROJO) as Clase[]) {
  test(`${clase}: cada forma de escribir la cifra se ve`, () => {
    const pasan = ROJO[clase].filter((forma) => !cifrasEn(forma, clase).length);
    assert.deepEqual(pasan, []);
  });
}

// Los textos legítimos que la lectura de la PR 113 escribe, más algunos del sitio.
const VERDE = [
  '1 type of work found', '1 rubro', '1 ramo', '1 trade', '3 Eliges tu oficio', 'Paso 2: elige tus actividades', '[importe] actividades',
  'En 2026 actividades económicas', 'In 2027 trades will change', 'Resolução 140 ocupações', 'Art. 5 actividades', '0 activities',
  '5 actividades pendientes', '3 activities scheduled today', '2 types of business accounts',
  'um dos países', 'as leis dos países', 'Nos dois Meus serviços e preços', 'responde 2 en 1 minuto', 'Paso 1 en 1 minuto', 'negocios (dos clientes e os seus)', 'un país', 'una herramienta', '3 idiomas · países', 'cada país de esta lista', '24/7 tools', 'Las herramientas.',
];

test('los textos legítimos pasan', () => {
  const frenados = VERDE.flatMap((t) => (['rubros', 'paises', 'herramientas'] as const).flatMap((c) => cifrasEn(t, c).map((x) => `${t} → ${x.hallado}`)));
  assert.deepEqual(frenados, []);
});

// Se escriben igual que una cifra de alcance: el control las frena.
test('lo que no se puede distinguir de una cifra de rubros se frena', () => {
  for (const t of ['466 ocupações', '12 tipos de trabajo', '2 ocupaciones', '<span>2</span> <strong>Trades</strong>']) assert.equal(cifrasEn(t, 'rubros').length, 1, t);
});

// React lee estas respuestas por su largo en bytes: si cambia, la portada se corta al cargar (error 412).
test('las frases de preguntas frecuentes se redactan sin cifra y sin cambiar de largo', () => {
  for (const frase of ['Reúne cinco herramientas', 'Ele reúne cinco ferramentas', 'It brings together five tools']) {
    const nueva = sinCifraDeHerramientas(frase);
    assert.deepEqual(cifrasEn(nueva, 'herramientas'), []);
    assert.equal(Buffer.byteLength(nueva), Buffer.byteLength(frase), nueva);
  }
});

test('una excepción deja pasar sólo su frase exacta', () => {
  const frase = '27 países de la Unión Europea';
  assert.deepEqual(cifrasEn(`<p>Rige en los ${frase}.</p>`, 'paises', [frase]), []);
  assert.equal(cifrasEn(`<p>${frase}</p><p>Estamos en 13 países</p>`, 'paises', [frase]).length, 1);
  assert.equal(cifrasEn('<p>127 países de la Unión Europea</p>', 'paises', [frase]).length, 1);
  assert.equal(cifrasEn(`<p>${frase}</p>`, 'paises').length, 1);
  assert.deepEqual(cifrasEn('Son dos\n negocios distintos', 'rubros', ['Son dos negocios distintos']), []);
});

test('cada excepción lleva frase, archivo y motivo', () => {
  assert.deepEqual(leerExcepciones('# nota\n\n27 países | a/index.html | es la Unión Europea\n'), [
    { frase: '27 países', archivo: 'a/index.html', motivo: 'es la Unión Europea' },
  ]);
  for (const mala of ['27 países | a/index.html', '27 países | a/index.html | ', 'a | b | c | d']) assert.throws(() => leerExcepciones(mala), mala);
});
