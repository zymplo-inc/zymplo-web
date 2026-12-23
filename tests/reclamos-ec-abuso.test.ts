/**
 * Libro de reclamos de Ecuador (EC-12 · #15841) · que el formulario no sirva para abusar del correo, y lo que la ley pide decir.
 *
 * Decisión D-EC12-2: la copia a la persona no lleva nada de lo que ella escribió (el correo puede ser el de un tercero) y el
 * aviso de datos dice por cuánto tiempo se guardan. Acá se prueba eso, los topes (por dirección y por correo de destino, también con
 * pedidos que llegan juntos y con el correo caído), el texto que se cuela en el correo al equipo y los topes de bytes del cuerpo.
 *
 * Ningún correo real sale de acá: el servicio de correo es un doble. Sin datos personales reales. Se corre con `npm run test:reclamos`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { onRequest } from '../functions/ec/api/reclamos';
import { CORREO_DE_LA_COPIA, LIMITES, PLAZO_DE_CONSERVACION_EN_MESES, RESPONSABLE, TEXTOS } from '../src/data/reclamos-ec';
import {
  almacenEnCache,
  almacenEnMemoria,
  cedulaValida,
  claveDelTope,
  correoParaElTope,
  correoParaLaPersona,
  procesarReclamo,
  rucValido,
  type Almacen,
  type Correo,
  type MemoriaDeCache,
} from '../src/lib/reclamos-ec';
import { armar, ceder, cedulaDe, reclamoBueno, solicitud } from './ayudas-reclamos-ec';

const IDIOMAS = ['es', 'pt', 'en'] as const;

// ─── La copia no lleva ningún texto de quien llenó el formulario ───────────────────────────────────────────────────────

test('la copia al correo de la persona no contiene NINGÚN texto que se haya enviado en el formulario, en es, pt y en', async () => {
  const marcas = ['NombreMarcaUno', 'ContactoMarcaDos', 'MotivoMarcaTres', 'PedidoMarcaCuatro', 'https://enlace-malo.example/pagar'];
  for (const idioma of IDIOMAS) {
    const { dep, enviados } = armar();
    const r = await procesarReclamo(
      solicitud(
        reclamoBueno({
          idioma,
          nombre: `${marcas[0]} Apellido`,
          contacto: `${marcas[1]} 12345`,
          motivo: `${marcas[2]} pasa por aquí ${marcas[4]}`,
          pedido: `${marcas[3]} ${marcas[4]}`,
        }),
      ),
      dep,
    );
    assert.equal(r.ok, true, idioma);
    if (!r.ok) return;
    const copia = enviados[1];
    const fijo = CORREO_DE_LA_COPIA[idioma];
    // El texto de la copia es EXACTAMENTE el fijo más el código del servidor: nada más.
    const esperado = [fijo.saludo, '', fijo.constancia, '', `${fijo.codigo}: ${r.codigo}`, '', fijo.siguiente, fijo.defensoria, '', fijo.noFuiste, '', fijo.firma].join('\n');
    assert.equal(copia.texto, esperado, idioma);
    assert.equal(copia.asunto, fijo.asuntoCopia.replace('{codigo}', r.codigo), idioma);
    assert.equal(copia.para, 'ana.prueba@example.com');
    for (const marca of marcas) assert.ok(!copia.texto.includes(marca) && !copia.asunto.includes(marca), `${idioma}: la copia trae «${marca}»`);
    assert.ok(!/https?:/i.test(copia.texto + copia.asunto), `${idioma}: la copia trae un enlace`);
  }
});

test('el texto fijo de la copia no trae enlaces ni espacios para rellenar con lo que escribió la persona, y la función no recibe esos datos', () => {
  for (const idioma of IDIOMAS) {
    for (const [clave, texto] of Object.entries(CORREO_DE_LA_COPIA[idioma])) {
      assert.ok(!/https?:|www\./i.test(texto), `${idioma}.${clave} trae un enlace`);
      const huecos = [...texto.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      assert.deepEqual(huecos, clave === 'asuntoCopia' ? ['codigo'] : [], `${idioma}.${clave}: el único hueco permitido es el código del asunto`);
    }
  }
  // Sólo recibe el correo de destino, el idioma y el código: ningún dato del formulario.
  assert.equal(correoParaLaPersona.length, 3);
});

// ─── El tope cuenta también por correo de destino ─────────────────────────────────────────────────────────────────────

test('un mismo correo de destino no recibe más de 3 copias, vengan de las direcciones que vengan', async () => {
  assert.equal(LIMITES.topePorCorreo, 3);
  const { dep, enviados } = armar();
  const estados: number[] = [];
  for (let i = 0; i < 30; i++) {
    const r = await procesarReclamo(solicitud(reclamoBueno({ correo: 'victima@example.com' })), { ...dep, direccion: `198.51.100.${i}` });
    estados.push(r.ok ? 201 : r.estado);
  }
  assert.equal(enviados.filter((c) => c.para === 'victima@example.com').length, LIMITES.topePorCorreo, 'el tercero recibió más copias que el tope');
  assert.equal(estados.filter((e) => e === 201).length, LIMITES.topePorCorreo);
  assert.equal(estados.filter((e) => e === 429).length, 30 - LIMITES.topePorCorreo);
  // Un pedido que el tope del correo rechazó no gastó el tope de SU dirección: esa dirección sigue pudiendo reclamar con otro correo.
  const otra = await procesarReclamo(solicitud(reclamoBueno({ correo: 'otra.persona@example.com' })), { ...dep, direccion: '198.51.100.29' });
  assert.equal(otra.ok, true);
});

test('el tope por correo no se esquiva con mayúsculas, con una etiqueta «+algo» ni con los puntos de gmail', async () => {
  assert.equal(correoParaElTope('Victima+uno@Example.com'), 'victima@example.com');
  assert.equal(correoParaElTope('victima@example.com'), 'victima@example.com');
  assert.equal(correoParaElTope('v.ictima@example.com'), 'v.ictima@example.com', 'los puntos sólo se ignoran en gmail');
  assert.equal(correoParaElTope('Ana.Prueba+x@Gmail.com'), 'anaprueba@gmail.com');
  assert.equal(correoParaElTope('ana.prueba@googlemail.com'), 'anaprueba@gmail.com');

  const { dep, enviados } = armar();
  const variantes = ['victima+uno@example.com', 'VICTIMA+dos@example.com', 'victima+tres@example.com', 'Victima+cuatro@example.com', 'victima@example.com'];
  const r = [];
  for (const [i, correo] of variantes.entries()) r.push(await procesarReclamo(solicitud(reclamoBueno({ correo })), { ...dep, direccion: `198.51.100.${i}` }));
  assert.deepEqual(r.map((x) => x.ok), [true, true, true, false, false]);
  assert.equal(enviados.filter((c) => c.para !== 'support@zymplo.com').length, LIMITES.topePorCorreo);
});

// ─── Pedidos que llegan juntos ────────────────────────────────────────────────────────────────────────────────────────

const treinta = (hacer: (i: number) => Promise<unknown>) => Promise.all(Array.from({ length: 30 }, (_, i) => hacer(i)));

test('30 pedidos que llegan JUNTOS de una misma dirección no pasan el tope: aceptados = tope, correos = 2 por cada uno', async () => {
  const enviados: Correo[] = [];
  const { dep } = armar({
    // Cada envío cede el turno dos veces: los treinta pedidos se entrelazan de verdad.
    enviar: async (c) => {
      await ceder();
      enviados.push(c);
      await ceder();
      return true;
    },
  });
  const r = (await treinta((i) => procesarReclamo(solicitud(reclamoBueno({ correo: `persona.${i}@example.com` })), dep))) as Awaited<ReturnType<typeof procesarReclamo>>[];
  assert.equal(r.filter((x) => x.ok).length, LIMITES.topePorDireccion, 'pasaron más pedidos que el tope');
  assert.equal(r.filter((x) => !x.ok && x.estado === 429).length, 30 - LIMITES.topePorDireccion);
  assert.equal(enviados.length, LIMITES.topePorDireccion * 2, 'salieron más correos que los del tope');
});

test('30 pedidos que llegan juntos al MISMO correo de destino: el tercero recibe como mucho las copias del tope', async () => {
  const enviados: Correo[] = [];
  const { dep } = armar({
    enviar: async (c) => {
      await ceder();
      enviados.push(c);
      return true;
    },
  });
  await treinta((i) => procesarReclamo(solicitud(reclamoBueno({ correo: 'victima@example.com' })), { ...dep, direccion: `198.51.100.${i}` }));
  assert.equal(enviados.filter((c) => c.para === 'victima@example.com').length, LIMITES.topePorCorreo);
});

/** Una memoria de Cloudflare de mentira, lenta y SIN atomicidad (como la verdadera): cada operación cede el turno. */
function cacheLenta(): MemoriaDeCache & { guardado: Map<string, string> } {
  const guardado = new Map<string, string>();
  return {
    guardado,
    async match(p) {
      await ceder();
      const g = guardado.get(p.url);
      return g === undefined ? undefined : new Response(g);
    },
    async put(p, r) {
      await ceder();
      guardado.set(p.url, await r.text());
    },
  };
}

test('los topes sobre la memoria de Cloudflare no se cuelan con pedidos juntos: treinta pedidos, sólo pasan los del tope', async () => {
  const almacen = almacenEnCache(cacheLenta());
  const r = (await treinta(() => almacen.reservar('una-clave', 5, 3600))) as boolean[];
  assert.equal(r.filter(Boolean).length, 5);
  // Y devolver lugares también es seguro con pedidos juntos: se devuelven cuatro de cinco, quedan cuatro libres.
  await treinta((i) => (i < 4 ? almacen.liberar('una-clave') : Promise.resolve()));
  const despues = (await treinta(() => almacen.reservar('una-clave', 5, 3600))) as boolean[];
  assert.equal(despues.filter(Boolean).length, 4);
});

test('los topes en la memoria del proceso: apartar es atómico y devolver no baja de cero', async () => {
  const almacen = almacenEnMemoria();
  const r = (await treinta(() => almacen.reservar('k', 5, 3600))) as boolean[];
  assert.equal(r.filter(Boolean).length, 5);
  for (let i = 0; i < 8; i++) await almacen.liberar('k');
  assert.equal(await almacen.reservar('k', 1, 3600), true);
  assert.equal(await almacen.reservar('k', 1, 3600), false);
});

function conRedFalsa<T>(respuesta: () => Promise<Response>, correr: (llamadas: string[]) => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  const llamadas: string[] = [];
  globalThis.fetch = (async (url: string) => {
    llamadas.push(String(url));
    return respuesta();
  }) as unknown as typeof fetch;
  return correr(llamadas).finally(() => {
    globalThis.fetch = original;
  });
}
const pedido = (cuerpo: unknown, ip: string) =>
  new Request('https://ec.zymplo.com/ec/api/reclamos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify(cuerpo),
  });

test('el punto de Pages con la memoria de Cloudflare presente: 30 pedidos juntos de una dirección, sólo el tope recibe 201', async () => {
  const global = globalThis as unknown as { caches?: { default: MemoriaDeCache } };
  const antes = global.caches;
  global.caches = { default: cacheLenta() };
  try {
    await conRedFalsa(
      async () => {
        await ceder();
        return new Response('{}', { status: 200 });
      },
      async () => {
        const env = { RESEND_API_KEY: 'clave-de-prueba' };
        const r = (await treinta((i) => onRequest({ request: pedido(reclamoBueno({ correo: `persona.${i}@example.com` }), '203.0.113.80'), env }))) as Response[];
        const estados = r.map((x) => x.status);
        assert.equal(estados.filter((e) => e === 201).length, LIMITES.topePorDireccion);
        assert.equal(estados.filter((e) => e === 429).length, 30 - LIMITES.topePorDireccion);
      },
    );
  } finally {
    global.caches = antes;
  }
});

// ─── Un pedido que no llegó a enviarse no gasta el tope ───────────────────────────────────────────────────────────────

test('5 caídas del correo al equipo no gastan el tope: después de caer 8 veces, el siguiente reclamo sale', async () => {
  const intentos: Correo[] = [];
  let sirve = false;
  const { dep, almacen } = armar({
    enviar: async (c) => {
      intentos.push(c);
      return sirve;
    },
  });
  for (let i = 0; i < 8; i++) {
    const r = await procesarReclamo(solicitud(reclamoBueno()), dep);
    assert.deepEqual(r, { ok: false, estado: 503, error: 'no-recibido' }, `caída ${i + 1}`);
  }
  assert.equal(intentos.length, 8);
  assert.equal(almacen.datos.size, 0, 'las caídas dejaron algo contado');
  sirve = true;
  const r = await procesarReclamo(solicitud(reclamoBueno()), dep);
  assert.equal(r.ok, true, 'el reclamo siguiente tiene que salir: nada se gastó');
});

test('si sólo cae la copia, el reclamo se recibió (cuenta para su dirección) pero ese correo no recibió nada (no se le cuenta)', async () => {
  const { dep, almacen } = armar({}, false, true);
  const r = await procesarReclamo(solicitud(reclamoBueno()), dep);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.copiaEnviada, false);
  assert.equal(almacen.datos.size, 1, 'queda contada la dirección y no el correo de destino');
  assert.equal([...almacen.datos.values()][0].n, 1);
});

test('si algo revienta a mitad del proceso, lo que se había apartado se devuelve', async () => {
  const { dep, almacen } = armar({
    azar: () => {
      throw new Error('sin azar');
    },
  });
  await assert.rejects(() => procesarReclamo(solicitud(reclamoBueno()), dep), /sin azar/);
  assert.equal(almacen.datos.size, 0);
});

test('un reclamo con datos mal escritos, el campo trampa o sin clave del servicio de correo no aparta ningún lugar', async () => {
  const malo = armar();
  await procesarReclamo(solicitud(reclamoBueno({ correo: 'malo' })), malo.dep);
  await procesarReclamo(solicitud(reclamoBueno({ confirmacion_interna: 'x' })), malo.dep);
  assert.equal(malo.almacen.datos.size, 0);
  const sinClave = armar({ entorno: {} });
  await procesarReclamo(solicitud(reclamoBueno()), sinClave.dep);
  assert.equal(sinClave.almacen.datos.size, 0);
});

// ─── M1 · el vencimiento del tope ─────────────────────────────────────────────────────────────────────────────────────

test('el tope se aparta con su límite y su ventana: 5 por dirección, 3 por correo, una hora (3600 segundos)', async () => {
  assert.equal(LIMITES.ventanaEnSegundos, 3600);
  assert.equal(LIMITES.topePorDireccion, 5);
  const llamadas: { tope: number; ttl: number }[] = [];
  const base = almacenEnMemoria();
  const espia: Almacen = {
    reservar: async (clave, tope, ttl) => {
      llamadas.push({ tope, ttl });
      return base.reservar(clave, tope, ttl);
    },
    liberar: (clave) => base.liberar(clave),
  };
  const { dep } = armar({ almacen: espia });
  await procesarReclamo(solicitud(reclamoBueno()), dep);
  assert.deepEqual(llamadas, [
    { tope: 5, ttl: 3600 },
    { tope: 3, ttl: 3600 },
  ]);
});

test('la ventana del tope dura una hora: antes de que pase sigue el 429 y después se vacía', async () => {
  const { dep, reloj } = armar();
  const reclamo = (i: number) => procesarReclamo(solicitud(reclamoBueno({ correo: `ana.${i}@example.com` })), dep);
  for (let i = 0; i < LIMITES.topePorDireccion; i++) assert.equal((await reclamo(i)).ok, true, `reclamo ${i + 1}`);
  assert.equal((await reclamo(10)).ok, false);
  reloj.avanzar(3599);
  assert.equal((await reclamo(11)).ok, false, 'a los 3599 segundos todavía rige el tope');
  reloj.avanzar(2);
  assert.equal((await reclamo(12)).ok, true, 'pasada la hora el tope se vació');
});

test('un pedido que el tope del correo de destino rechaza no gasta el tope de su dirección', async () => {
  const { dep, almacen } = armar();
  for (let i = 0; i < LIMITES.topePorCorreo; i++) {
    assert.equal((await procesarReclamo(solicitud(reclamoBueno({ correo: 'victima@example.com' })), dep)).ok, true, `pedido ${i + 1}`);
  }
  for (let i = 0; i < 20; i++) {
    const r = await procesarReclamo(solicitud(reclamoBueno({ correo: 'victima@example.com' })), dep);
    assert.deepEqual([r.ok, r.ok ? 0 : r.estado], [false, 429], `rechazo ${i + 1}`);
  }
  const clave = await claveDelTope('clave-de-prueba', 'direccion', '203.0.113.7');
  assert.equal(almacen.datos.get(clave)?.n, LIMITES.topePorCorreo, 'los pedidos rechazados gastaron el tope de la dirección');
  // La dirección sigue pudiendo reclamar con otros correos hasta su propio tope.
  for (let i = 0; i < LIMITES.topePorDireccion - LIMITES.topePorCorreo; i++) {
    assert.equal((await procesarReclamo(solicitud(reclamoBueno({ correo: `otra.${i}@example.com` })), dep)).ok, true, `otro correo ${i + 1}`);
  }
  assert.equal((await procesarReclamo(solicitud(reclamoBueno({ correo: 'otra.final@example.com' })), dep)).ok, false);
});

test('la ventana de la memoria del proceso corre desde el primer pedido y no se estira con los siguientes', async () => {
  let ms = 1_000_000;
  const almacen = almacenEnMemoria(() => ms);
  assert.equal(await almacen.reservar('k', 3, 3600), true);
  ms += 3000 * 1000;
  assert.equal(await almacen.reservar('k', 3, 3600), true, 'el segundo pedido, dentro de la ventana');
  ms += 601 * 1000; // ya pasaron 3601 segundos desde el primero
  assert.equal(await almacen.reservar('k', 1, 3600), true, 'a los 3601 segundos del primero la ventana se vació');
  assert.equal(await almacen.reservar('k', 1, 3600), false);
});

// ─── M2 · nada de lo escrito puede fingir una línea del correo al equipo ──────────────────────────────────────────────

async function lineasAlEquipo(extra: Record<string, unknown>): Promise<string[]> {
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno(extra)), dep);
  assert.equal(r.ok, true);
  return enviados[0].texto.split('\n');
}

test('ningún campo escrito puede fingir una línea del correo al equipo con saltos de línea', async () => {
  const limpio = await lineasAlEquipo({});
  const ataque = '\nCorreo: falso@example.com\r\nPedido: nada Motivo: nada Documento (cédula): 0\u0085Teléfono o dirección: 1';
  const bases: Record<string, string> = { nombre: 'Ana Prueba', contacto: '0990000000', motivo: 'El cobro salió dos veces en mi tarjeta.', pedido: 'Que me devuelvan el cobro.' };
  for (const campo of ['nombre', 'contacto', 'motivo', 'pedido']) {
    const lineas = await lineasAlEquipo({ [campo]: `${bases[campo]}${ataque}` });
    assert.equal(lineas.length, limpio.length, `${campo}: el correo cambió de forma`);
    for (const prefijo of ['Correo:', 'Pedido:', 'Motivo:', 'Documento (cédula):', 'Teléfono o dirección:', 'Nombres completos:', 'Fecha del inconveniente:']) {
      assert.equal(lineas.filter((l) => l.startsWith(prefijo)).length, 1, `${campo}: la línea «${prefijo}» se repite o falta`);
    }
    assert.equal(lineas.find((l) => l.startsWith('Correo:')), 'Correo: ana.prueba@example.com', `${campo}: cambió la línea del correo`);
  }
});

test('el correo al equipo no trae marcas de dirección de texto, separadores de línea ni controles, y lo escrito queda legible', async () => {
  const sucio = 'abc\u202Edef\u2066ghi\u200Fjkl\u061Cmno\u2028pqr\u2029stu\u0085vwx\u0007yz';
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno({ nombre: `Ana ${sucio}`, contacto: `0990000000 ${sucio}`, motivo: `Cobro doble ${sucio}`, pedido: `Devolver ${sucio}` })), dep);
  assert.equal(r.ok, true);
  const texto = enviados[0].texto;
  assert.ok(!/[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C\u2028\u2029\u0085]/.test(texto), 'quedó una marca de dirección o un separador');
  assert.ok(!/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/.test(texto), 'quedó un control');
  assert.ok(texto.includes('Motivo: Cobro doble abcdefghijklmno pqr stu vwxyz'), 'lo escrito se lee: los separadores pasan a espacio y las marcas se quitan');
});

test('el motivo y el pedido caben en una sola línea del correo al equipo, con lo escrito dentro', async () => {
  const lineas = await lineasAlEquipo({ motivo: 'Primera línea del motivo.\n\nSegunda línea del motivo.', pedido: 'Uno\ndos\r\ntres' });
  assert.ok(lineas.includes('Motivo: Primera línea del motivo. Segunda línea del motivo.'));
  assert.ok(lineas.includes('Pedido: Uno dos tres'));
});

// ─── M3 · el cuerpo tiene un tope de BYTES ────────────────────────────────────────────────────────────────────────────

test('el tope del cuerpo cuenta bytes, no letras: un cuerpo de 11.000 «ñ» pasa de 20.000 bytes y da 413', async () => {
  const cuerpo = JSON.stringify(reclamoBueno({ motivo: 'ñ'.repeat(11_000) }));
  assert.ok(cuerpo.length < LIMITES.cuerpoEnBytes, 'por letras todavía cabe');
  assert.ok(new TextEncoder().encode(cuerpo).length > LIMITES.cuerpoEnBytes, 'por bytes no cabe');
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(cuerpo), dep);
  assert.deepEqual(r, { ok: false, estado: 413, error: 'grande' });
  assert.equal(enviados.length, 0);
});

test('el punto de Pages deja de leer el cuerpo al pasar el tope de bytes, sin esperar a que el envío termine', async () => {
  let pedidos = 0;
  const trozo = new TextEncoder().encode('x'.repeat(1000));
  const flujo = new ReadableStream<Uint8Array>({
    pull(c) {
      pedidos += 1;
      if (pedidos > 300) c.close();
      else c.enqueue(trozo);
    },
  });
  const request = new Request('https://ec.zymplo.com/ec/api/reclamos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.90' },
    body: flujo,
    duplex: 'half',
  } as RequestInit);
  const r = await onRequest({ request, env: { RESEND_API_KEY: 'clave-de-prueba' } });
  assert.equal(r.status, 413);
  assert.ok(pedidos < 40, `leyó ${pedidos} trozos de 1000 bytes antes de cortar (el tope es de ${LIMITES.cuerpoEnBytes})`);
});

test('el campo trampa también atrapa un número, un verdadero o un objeto, no sólo un texto', async () => {
  for (const valor of [1, 0, true, ['x'], { a: 1 }, 'x']) {
    const { dep, enviados, almacen } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ confirmacion_interna: valor })), dep);
    assert.deepEqual(r, { ok: false, estado: 400, error: 'rechazado' }, JSON.stringify(valor));
    assert.equal(enviados.length, 0);
    assert.equal(almacen.datos.size, 0);
  }
  for (const valor of [undefined, null, false, '', '   ']) {
    const { dep } = armar();
    assert.equal((await procesarReclamo(solicitud(reclamoBueno({ confirmacion_interna: valor })), dep)).ok, true, JSON.stringify(valor));
  }
});

// ─── Cédula y RUC ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('la cédula valida la provincia (01 a 24 y 30) y rechaza 0000000000; el RUC también', async () => {
  assert.equal(cedulaValida('0000000000'), false);
  for (const provincia of ['00', '25', '26', '29', '31', '40', '99']) {
    assert.equal(cedulaValida(cedulaDe(`${provincia}1003406`)), false, `provincia ${provincia}`);
  }
  for (const provincia of ['01', '09', '17', '24', '30']) {
    assert.equal(cedulaValida(cedulaDe(`${provincia}1003406`)), true, `provincia ${provincia}`);
  }
  assert.equal(rucValido('9999999999999'), false);
  assert.equal(rucValido('0000000000000'), false);
  assert.equal(rucValido('2500000000001'), false);
  assert.equal(rucValido('1790000000001'), true);
  assert.equal(rucValido('3090000000001'), true);
  assert.equal(rucValido('179000000000'), false, 'doce dígitos no es un RUC');

  // Y el servidor lo aplica: un documento con dígito verificador bueno pero provincia inventada es «inválido».
  for (const documento of ['0000000000', cedulaDe('991003406')]) {
    const { dep, enviados } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ documento })), dep);
    assert.equal(r.ok, false, documento);
    if (!r.ok && r.error === 'datos') assert.equal(r.campos.documento, 'invalido', documento);
    assert.equal(enviados.length, 0);
  }
  const { dep } = armar();
  const ruc = await procesarReclamo(solicitud(reclamoBueno({ empresa: true, ruc: '9999999999999' })), dep);
  assert.equal(ruc.ok, false);
  if (!ruc.ok && ruc.error === 'datos') assert.equal(ruc.campos.ruc, 'invalido');
});

// ─── El correo es opcional ────────────────────────────────────────────────────────────────────────────────────────────

test('el correo es opcional: sin correo se recibe el reclamo, no sale ninguna copia y el equipo lo ve', async () => {
  for (const correo of ['', '   ', undefined]) {
    const { dep, enviados, almacen } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ correo })), dep);
    assert.equal(r.ok, true, `correo ${JSON.stringify(correo)}`);
    if (!r.ok) return;
    assert.equal(r.copiaEnviada, false);
    assert.equal(enviados.length, 1, 'sin correo no hay copia');
    assert.equal(enviados[0].para, 'support@zymplo.com');
    assert.equal(enviados[0].responderA, undefined);
    assert.ok(enviados[0].texto.includes('Correo: (no dejó correo)'));
    assert.equal(almacen.datos.size, 1, 'sólo cuenta la dirección: no hay correo de destino');
  }
  // Un correo escrito, sí tiene que ser un correo.
  const { dep } = armar();
  const mal = await procesarReclamo(solicitud(reclamoBueno({ correo: 'sin-arroba' })), dep);
  assert.equal(mal.ok, false);
  if (!mal.ok && mal.error === 'datos') assert.equal(mal.campos.correo, 'invalido');
});

// ─── El aviso de datos ────────────────────────────────────────────────────────────────────────────────────────────────

const PLAZO_LITERAL: Record<(typeof IDIOMAS)[number], string> = {
  es: 'Conservamos tu reclamo y los correos que lo acompañan 24 meses desde que lo presentas y después los borramos (Ley Orgánica de Protección de Datos Personales, art. 10 letra i y art. 12 n.º 4).',
  pt: 'Guardamos a sua reclamação e os e-mails que a acompanham por 24 meses a partir do registro e depois os apagamos (Lei Orgânica de Proteção de Dados Pessoais do Equador, art. 10, letra i, e art. 12, nº 4).',
  en: "We keep your complaint and its emails for 24 months from filing, then delete them (Ecuador's Personal Data Protection Law, art. 10 letter i and art. 12 no. 4).",
};

test('el aviso de datos dice los 24 meses en es, pt y en, y lo que le falta del art. 12: responsable, proveedores, qué pasa sin los datos, derechos y autoridad', () => {
  assert.equal(PLAZO_DE_CONSERVACION_EN_MESES, 24);
  const pidiendo: Record<(typeof IDIOMAS)[number], RegExp> = { es: /no podemos registrar tu reclamo/, pt: /não podemos registrar a sua reclamação/, en: /we cannot register your complaint/ };
  for (const idioma of IDIOMAS) {
    const aviso = TEXTOS[idioma].datos.texto;
    const todo = aviso.join('\n');
    assert.ok(aviso.includes(PLAZO_LITERAL[idioma]), `${idioma}: falta la frase del plazo de conservación`);
    assert.ok(todo.includes(RESPONSABLE.nombre) && todo.includes(RESPONSABLE.correo), `${idioma}: falta el responsable y su correo`);
    assert.ok(todo.includes('Newark, DE 19713'), `${idioma}: falta el domicilio del responsable`);
    assert.ok(todo.includes('Cloudflare') && todo.includes('Resend'), `${idioma}: faltan los proveedores fuera de Ecuador`);
    assert.match(todo, pidiendo[idioma], `${idioma}: falta qué pasa si no se dan los datos`);
    assert.ok(todo.includes('Superintendencia de Protección de Datos Personales'), `${idioma}: falta la autoridad`);
    assert.ok(/art\. 7/.test(todo), `${idioma}: falta la base legal`);
  }
});

test('el texto de la página y de los correos en español no usa el voseo: es de tú', () => {
  const voseo = /\b(vos|sos|podés|tenés|querés|sabés|hacés|decís|escribís|enviás|pedís|conectás|activás|dejá|mirá|escribinos|contanos|avisanos|ejercé|pedinos|notás|elegís)\b/i;
  const textos = [...JSON.stringify(TEXTOS.es).split('"'), ...Object.values(CORREO_DE_LA_COPIA.es)];
  for (const t of textos) assert.ok(!voseo.test(t), `voseo en «${t.slice(0, 60)}»`);
  const privacidad = readFileSync(join(process.cwd(), 'src/components/Legal/Privacy/Es.astro'), 'utf8');
  const hallados = [...privacidad.matchAll(new RegExp(voseo.source, 'gi'))].map((m) => m[0]);
  assert.deepEqual(hallados, [], 'la política de privacidad en español, a la que enlaza la página, usa voseo');
});

// ─── Lo que se mide en los archivos del repositorio ──────────────────────────────────────────────────────────────────

test('public/_routes.json sólo invoca la función en /ec/api/*: el resto del sitio no gasta invocaciones', () => {
  const rutas = JSON.parse(readFileSync(join(process.cwd(), 'public/_routes.json'), 'utf8')) as { include: string[]; exclude: string[] };
  assert.deepEqual(rutas.include, ['/ec/api/*']);
  assert.ok(!rutas.exclude.some((e) => '/ec/api/reclamos'.startsWith(e.replace(/\*$/, ''))), 'las rutas de Pages dejan afuera al punto del servidor');
});

test('«Libro de reclamos» del pie sale del diccionario de textos, no está escrito a mano en el componente', () => {
  const fuente = readFileSync(join(process.cwd(), 'src/components/Footer/Footer.astro'), 'utf8');
  assert.ok(!/Libro de reclamos/.test(fuente), 'el texto del enlace está escrito directo en Footer.astro');
  assert.ok(/ENLACE_DEL_PIE\[idiomaDelTema\]\.texto/.test(fuente));
  assert.ok(/slug === 'ec' && <li><a href=\{ENLACE_DEL_PIE\[idiomaDelTema\]\.href\}/.test(fuente));
});

test('la clave del tope sale de HMAC y nunca es una dirección ni un correo', async () => {
  const clave = await claveDelTope('sal-de-prueba', 'direccion', '203.0.113.7');
  assert.match(clave, /^[0-9a-f]{32}$/);
  assert.notEqual(clave, await claveDelTope('sal-de-prueba', 'correo', '203.0.113.7'), 'una dirección y un correo no comparten clave');
  assert.notEqual(clave, await claveDelTope('otra-sal', 'direccion', '203.0.113.7'));
});
