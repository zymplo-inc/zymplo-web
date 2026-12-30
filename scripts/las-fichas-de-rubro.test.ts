/**
 * Las páginas de rubro con ficha y sin ficha, y el control de las fichas. Corre dentro de `npm run build` y con `npm run test:fichas`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PROHIBIDAS, leerFichas, revisarFichas, textosPara, type Ficha } from './fichas-de-rubro';
import { contenidoDe, type Lugar } from './pagina-de-rubro';
import type { Portal } from './portales-rubros';

const fichas = leerFichas(join(process.cwd(), 'web-nueva', 'fichas'));
const ids = new Set((JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'rubros-267.json'), 'utf8')) as { rubros: { id: string }[] }).rubros.map((r) => r.id));
const EJEMPLOS = ['electricista', 'peluqueria', 'panaderia'];

const PORTAL: Portal = { anfitrion: '', idioma: 'es', prefijo: '', pais: 'otro', portada: 'index.html' };
const LUGAR: Lugar = {
  ui: { titulo: 'Lo que Zymplo hace para {rubro}', herramienta: 'Tu herramienta: {producto}', primerDia: 'Desde el primer día', hace: 'Lo que hace {producto}', empezar: 'Empezar', conocer: 'Conocer {producto}', otro: 'Elegir otro rubro', inicio: 'Ir al inicio' },
  casos: { oficio: { boton: '', producto: 'zymplo', nombre: 'Zymplo', pagina: '/zymplo', motto: 'Agenda y recibos', lineas: [{ strong: 'Hablas.', text: 'Un audio y queda agendado.' }], primerDia: [{ title: 'Agenda.', body: 'Con un audio.' }], hace: [], nota: '' } },
  saludo: 'Hola',
  whatsapp: 'https://wa.me/0',
  rubros: [{ id: 'electricista', n: 'electricista', caso: 'oficio', familia: 'Casa y obra' }],
};
const copia = (): Map<string, Ficha> => new Map(EJEMPLOS.map((id) => [id, structuredClone(fichas.get(id)!)]));

test('sin ficha, la página es la de siempre, letra por letra', () => {
  const { titulo, descripcion, cuerpo } = contenidoDe(PORTAL, LUGAR, 'electricista', '<svg></svg>', undefined, 'otro');
  assert.equal(titulo, 'Lo que Zymplo hace para electricista');
  assert.equal(descripcion, 'Zymplo: Agenda y recibos. Hablas. Un audio y queda agendado.');
  assert.equal(
    cuerpo,
    '<header class="ru-ancho ru-cabeza"><a class="ru-marca font-display" href="/"><svg></svg>Zymplo</a><a class="ru-enlace" href="/#rubros">Elegir otro rubro</a></header><main id="contenido">' +
      '<div class="theme-dark bg-background text-foreground"><div class="ru-ancho" style="padding-top:2rem;padding-bottom:2rem"><div data-product="zymplo" class="product-plate caja-entra ru-placa"><p class="ru-sub">Casa y obra</p>' +
      '<span aria-hidden="true" class="product-bar" style="display:block;width:4rem;height:.375rem;border-radius:999px"></span><h1 class="ru-titulo font-display">Lo que Zymplo hace para electricista</h1><p class="ru-sub">Tu herramienta: Zymplo · Agenda y recibos</p>' +
      '<ul class="ru-lineas"><li><span aria-hidden="true" class="ru-tilde caja-tilde" style="--i:0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></span><span><strong class="font-display">Hablas.</strong> Un audio y queda agendado.</span></li></ul>' +
      '<div class="ru-acciones"><a class="ru-boton" data-empezar="electricista" href="https://wa.me/0?text=Hola%3A%20electricista" rel="noopener noreferrer">Empezar</a><a class="ru-enlace" href="/zymplo/">Conocer Zymplo</a></div></div></div></div>' +
      '<section class="ru-ancho ru-seccion sol-entra"><h2 class="ru-encabezado font-display">Desde el primer día</h2><ul class="ru-tarjetas"><li class="ru-tarjeta"><h3 class="font-display">Agenda.</h3><p>Con un audio.</p></li></ul></section>' +
      '<div class="ru-ancho ru-seccion"><div class="ru-acciones"><a class="ru-boton" href="https://wa.me/0?text=Hola%3A%20electricista" rel="noopener noreferrer">Empezar</a><a class="ru-enlace" href="/">Ir al inicio</a></div></div></main>',
  );
});

test('con ficha, la página es la de ese rubro, en los tres idiomas', () => {
  for (const idioma of ['es', 'pt', 'en'] as const) {
    const ficha = fichas.get('electricista')!;
    const t = ficha.textos[idioma];
    const { titulo, cuerpo } = contenidoDe({ ...PORTAL, idioma }, LUGAR, 'electricista', '<svg></svg>', ficha, 'otro');
    assert.equal(titulo, t.titulo);
    assert.equal(cuerpo.match(/<li class="fi-fila/g)?.length, t.resuelve.length);
    assert.equal(cuerpo.match(/data-estado="en_camino"/g)?.length ?? 0, t.resuelve.filter((r) => r.estado === 'en_camino').length);
    assert.deepEqual([...cuerpo.matchAll(/data-ficha-seccion="([a-z]+)"/g)].map((m) => m[1]), ['dolores', 'resuelve', 'viene', 'preguntas']);
    // Un botón arriba y otro en el cierre, y ningún enlace más dentro de la primera pantalla.
    assert.equal(cuerpo.match(/class="fi-boton"/g)?.length, 2);
    assert.ok(!cuerpo.includes('ru-boton'));
    assert.doesNotMatch(cuerpo.replace(/<[^>]*>/g, ' '), PROHIBIDAS);
  }
});

test('voseo en Argentina, Paraguay y Uruguay; tú en los demás', () => {
  const f = fichas.get('electricista')!;
  for (const pais of ['ar', 'py', 'uy']) assert.match(textosPara(f, 'es', pais).titulo, /^Vos /);
  for (const pais of ['otro', 'mx', 'es']) assert.match(textosPara(f, 'es', pais).titulo, /^Tú /);
});

test('en un país sin ruta de nota no se nombran facturas', () => {
  for (const [id, f] of fichas) {
    for (const pais of ['ar', 'us']) {
      for (const idioma of ['es', 'pt', 'en'] as const) assert.doesNotMatch(JSON.stringify(textosPara(f, idioma, pais)), /factur|fatur|invoic|nota fiscal/i, `${id} ${pais} ${idioma}`);
    }
  }
});

test('las fichas publicadas pasan el control', () => {
  for (const id of EJEMPLOS) assert.ok(fichas.has(id), `falta la ficha de ${id}`);
  assert.deepEqual(revisarFichas(fichas, ids), []);
});

test('rotura 1: un «hoy» sin respaldo da rojo', () => {
  const rotas = copia();
  for (const idioma of ['es', 'pt', 'en'] as const) Object.assign(rotas.get('electricista')!.textos[idioma].resuelve[0], { funcion: 'presupuestos', estado: 'hoy' });
  assert.match(revisarFichas(rotas, ids).join('\n'), /«hoy» sin respaldo \(«presupuestos»/);
});

test('rotura 2: un idioma que falta da rojo', () => {
  const rotas = copia();
  delete (rotas.get('peluqueria')!.textos as Partial<Ficha['textos']>).pt;
  assert.match(revisarFichas(rotas, ids).join('\n'), /«peluqueria»: pt: falta el idioma/);
});

test('rotura 3: título largo, bajada larga y palabra prohibida dan rojo', () => {
  const rotas = copia();
  rotas.get('panaderia')!.textos.es.titulo = 'a'.repeat(71);
  rotas.get('panaderia')!.textos.en.bajada = 'a'.repeat(161);
  rotas.get('panaderia')!.textos.pt.bajada = 'Um software para a sua semana';
  const dicho = revisarFichas(rotas, ids).join('\n');
  assert.match(dicho, /es: título de 71 letras/);
  assert.match(dicho, /en: bajada de 161 letras/);
  assert.match(dicho, /pt: palabra o signo prohibido «software»/);
});
