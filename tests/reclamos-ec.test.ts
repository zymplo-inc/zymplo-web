/**
 * Libro de reclamos de Ecuador (EC-12 · #15841) · pruebas del punto del servidor.
 *
 * Ningún correo real sale de acá: el servicio de correo es un doble (`enviar`) y, donde se usa `fetch`, también. Las claves de estas
 * pruebas son textos inventados. Sin datos personales reales: nombres genéricos, correos de `example.com`, un documento con dígito
 * verificador válido calculado acá.
 *
 * Se corre con `npm run test:reclamos` (node --import tsx --test).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequest } from '../functions/ec/api/reclamos';
import { CORREO_DE_SOPORTE, LIMITES, TEXTOS } from '../src/data/reclamos-ec';
import {
  ALFABETO_DEL_CODIGO,
  FORMA_DEL_CODIGO,
  almacenEnCache,
  aRespuesta,
  azarDelSistema,
  cedulaValida,
  enviarConResend,
  generarCodigo,
  hoyEnEcuador,
  procesarReclamo,
} from '../src/lib/reclamos-ec';
import { AHORA, CEDULA_DE_PRUEBA, armar, reclamoBueno, solicitud } from './ayudas-reclamos-ec';

// ─── Punto 1 · un reclamo bueno llega al buzón de soporte y la persona recibe su copia con el código ──────────────────

test('un reclamo válido da 201 con un código de seguimiento y manda dos correos: al equipo y la copia a la persona', async () => {
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno()), dep);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.estado, 201);
  assert.match(r.codigo, FORMA_DEL_CODIGO);
  assert.equal(r.copiaEnviada, true);
  assert.equal(enviados.length, 2);

  const [alEquipo, laCopia] = enviados;
  assert.equal(alEquipo.para, CORREO_DE_SOPORTE);
  assert.equal(alEquipo.responderA, 'ana.prueba@example.com');
  assert.ok(alEquipo.asunto.includes(r.codigo));
  for (const dato of ['Ana Prueba Ejemplo', CEDULA_DE_PRUEBA, '0990000000', 'ana.prueba@example.com', '2026-12-20', 'cobro del mes', 'devuelvan']) {
    assert.ok(alEquipo.texto.includes(dato), `el correo al equipo no trae «${dato}»`);
  }
  assert.ok(alEquipo.texto.includes(`Código de seguimiento: ${r.codigo}`));

  assert.equal(laCopia.para, 'ana.prueba@example.com');
  assert.equal(laCopia.responderA, CORREO_DE_SOPORTE);
  assert.ok(laCopia.asunto.includes(r.codigo));
  assert.ok(laCopia.texto.includes(r.codigo));
  // La copia no repite NADA de lo que escribió la persona (D-EC12-2): ni nombre, ni documento, ni teléfono, ni fecha, ni motivo, ni pedido.
  for (const dato of ['Ana Prueba Ejemplo', CEDULA_DE_PRUEBA, '0990000000', '2026-12-20', 'cobro del mes', 'devuelvan']) {
    assert.ok(!laCopia.texto.includes(dato), `la copia trae «${dato}»`);
  }
});

test('la copia sale en el idioma de la persona (es, pt, en) y el idioma desconocido cae en español', async () => {
  const esperado: Record<string, string> = { es: 'constancia', pt: 'comprovante', en: 'proof' };
  for (const idioma of ['es', 'pt', 'en']) {
    const { dep, enviados } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ idioma })), dep);
    assert.equal(r.ok, true);
    assert.ok(enviados[1].texto.includes(esperado[idioma]), `la copia en «${idioma}» no dice «${esperado[idioma]}»`);
  }
  const { dep, enviados } = armar();
  await procesarReclamo(solicitud(reclamoBueno({ idioma: 'xx' })), dep);
  assert.ok(enviados[1].texto.includes('constancia'));
});

test('una empresa lleva su RUC en el correo al equipo', async () => {
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno({ empresa: true, ruc: '1790000000001' })), dep);
  assert.equal(r.ok, true);
  assert.ok(enviados[0].texto.includes('RUC de la empresa: 1790000000001'));
  const sinEmpresa = armar();
  await procesarReclamo(solicitud(reclamoBueno({ ruc: '1790000000001' })), sinEmpresa.dep);
  assert.ok(!sinEmpresa.enviados[0].texto.includes('RUC'), 'un RUC suelto, sin marcar empresa, no se guarda');
});

// ─── Punto 2 · el código lo genera el servidor y no se repite ────────────────────────────────────────────────────────

test('el código lo genera el servidor: lo que mande el navegador como código se ignora', async () => {
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno({ codigo: 'ZY-EC-000000-HACKEADO', codigoDeSeguimiento: 'HACK' })), dep);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.notEqual(r.codigo, 'ZY-EC-000000-HACKEADO');
  assert.ok(!enviados[0].texto.includes('HACK'));
  assert.ok(!enviados[1].texto.includes('HACK'));
});

test('veinte mil códigos seguidos no se repiten, todos con la forma ZY-EC-AAMMDD-XXXXXXXX y la fecha de Ecuador', () => {
  const vistos = new Set<string>();
  for (let i = 0; i < 20_000; i++) {
    const c = generarCodigo(AHORA, azarDelSistema);
    assert.match(c, FORMA_DEL_CODIGO);
    assert.ok(c.startsWith('ZY-EC-261223-'), c);
    vistos.add(c);
  }
  assert.equal(vistos.size, 20_000);
});

test('el alfabeto del código no trae símbolos que se confunden (I, O, 0, 1) y cada byte cae sin sesgo en 32 símbolos', () => {
  assert.equal(ALFABETO_DEL_CODIGO.length, 32);
  for (const malo of ['I', 'O', '0', '1']) assert.ok(!ALFABETO_DEL_CODIGO.includes(malo));
  // Con bytes conocidos el código es el esperado (y sólo cuentan los 5 bits de abajo).
  const c = generarCodigo(AHORA, () => new Uint8Array([0, 1, 2, 31, 32, 33, 255, 128]));
  assert.equal(c, 'ZY-EC-261223-ABC9AB9A');
});

test('la fecha del código es la de Ecuador (UTC-5): a las 02:00 UTC todavía es el día anterior', () => {
  assert.equal(hoyEnEcuador(new Date('2026-12-24T02:00:00Z')), '2026-12-23');
  assert.equal(hoyEnEcuador(new Date('2026-12-24T05:00:00Z')), '2026-12-24');
});

// ─── Punto 3 · validación: los campos que pide la ley, y nada más ────────────────────────────────────────────────────

test('cada dato obligatorio que falta da 400 con el campo señalado y no se envía nada', async () => {
  for (const campo of ['nombre', 'documento', 'contacto', 'fecha', 'motivo', 'pedido']) {
    const { dep, enviados } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ [campo]: '' })), dep);
    assert.equal(r.ok, false, campo);
    if (r.ok || r.estado !== 400 || r.error !== 'datos') assert.fail(`${campo}: esperaba 400 datos`);
    assert.equal((r.campos as Record<string, string>)[campo], 'requerido', campo);
    assert.equal(enviados.length, 0);
  }
});

test('la cédula se valida con su dígito verificador; el pasaporte, por largo y símbolos', async () => {
  assert.equal(cedulaValida(CEDULA_DE_PRUEBA), true);
  assert.equal(cedulaValida(`${CEDULA_DE_PRUEBA.slice(0, 9)}${(Number(CEDULA_DE_PRUEBA[9]) + 1) % 10}`), false);
  assert.equal(cedulaValida('123'), false);
  assert.equal(cedulaValida('17100340a6'), false);

  const mala = armar();
  const r1 = await procesarReclamo(solicitud(reclamoBueno({ documento: '1710034060' === CEDULA_DE_PRUEBA ? '1710034061' : '1710034060' })), mala.dep);
  assert.equal(r1.ok, false);
  if (!r1.ok && r1.error === 'datos') assert.equal(r1.campos.documento, 'invalido');

  const pasaporteBueno = armar();
  const r2 = await procesarReclamo(solicitud(reclamoBueno({ documentoTipo: 'pasaporte', documento: 'AB1234567' })), pasaporteBueno.dep);
  assert.equal(r2.ok, true);
  const pasaporteMalo = armar();
  const r3 = await procesarReclamo(solicitud(reclamoBueno({ documentoTipo: 'pasaporte', documento: 'AB-12 $5' })), pasaporteMalo.dep);
  assert.equal(r3.ok, false);
  const sinTipo = armar();
  const r4 = await procesarReclamo(solicitud(reclamoBueno({ documentoTipo: 'licencia' })), sinTipo.dep);
  assert.equal(r4.ok, false);
  if (!r4.ok && r4.error === 'datos') assert.equal(r4.campos.documentoTipo, 'requerido');
});

test('si reclama una empresa el RUC es obligatorio y tiene 13 dígitos', async () => {
  for (const ruc of ['', '123', '12345678901ab', '17900000000012']) {
    const { dep, enviados } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ empresa: true, ruc })), dep);
    assert.equal(r.ok, false, `RUC «${ruc}»`);
    if (!r.ok && r.error === 'datos') assert.equal(r.campos.ruc, ruc === '' ? 'requerido' : 'invalido');
    assert.equal(enviados.length, 0);
  }
});

test('la fecha: real, no futura (según Ecuador) y no anterior al año 2000', async () => {
  const casos: [string, string][] = [
    ['2026-12-24', 'futuro'], // mañana en Ecuador
    ['2027-01-01', 'futuro'],
    ['2026-02-30', 'invalido'],
    ['23/12/2026', 'invalido'],
    ['1999-12-31', 'invalido'],
  ];
  for (const [fecha, problema] of casos) {
    const { dep } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ fecha })), dep);
    assert.equal(r.ok, false, fecha);
    if (!r.ok && r.error === 'datos') assert.equal(r.campos.fecha, problema, fecha);
  }
  // Hoy en Ecuador sí vale, aunque en UTC ya sea el día siguiente.
  const tarde = armar({ ahora: () => new Date('2026-12-24T02:00:00Z') });
  assert.equal((await procesarReclamo(solicitud(reclamoBueno({ fecha: '2026-12-23' })), tarde.dep)).ok, true);
});

test('el correo, los largos mínimos y los máximos', async () => {
  const casos: [string, string, string][] = [
    ['correo', 'sin-arroba', 'invalido'],
    ['correo', 'a@b', 'invalido'],
    ['correo', 'a b@example.com', 'invalido'],
    ['correo', 'a@example.com,b@example.com', 'invalido'],
    ['nombre', 'Ab', 'corto'],
    ['nombre', '1234567', 'invalido'],
    ['nombre', 'x'.repeat(LIMITES.nombre.max + 1), 'largo'],
    ['motivo', 'muy corto', 'corto'],
    ['motivo', 'x'.repeat(LIMITES.motivo.max + 1), 'largo'],
    ['pedido', 'no', 'corto'],
    ['contacto', '123', 'corto'],
  ];
  for (const [campo, valor, problema] of casos) {
    const { dep, enviados } = armar();
    const r = await procesarReclamo(solicitud(reclamoBueno({ [campo]: valor })), dep);
    assert.equal(r.ok, false, `${campo}=${valor.slice(0, 20)}`);
    if (!r.ok && r.error === 'datos') assert.equal((r.campos as Record<string, string>)[campo], problema, `${campo}=${valor.slice(0, 20)}`);
    assert.equal(enviados.length, 0);
  }
});

test('un salto de línea dentro del nombre o del correo no llega al asunto ni cambia a quién se escribe', async () => {
  const { dep, enviados } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno({ nombre: 'Ana\r\nBcc: otro@example.com', correo: 'ana.prueba@example.com' })), dep);
  assert.equal(r.ok, true);
  for (const c of enviados) {
    assert.ok(!/[\r\n]/.test(c.asunto), 'el asunto trae un salto de línea');
    assert.equal(c.para === CORREO_DE_SOPORTE || c.para === 'ana.prueba@example.com', true);
  }
  assert.ok(!enviados[0].texto.includes('\r'), 'el cuerpo no deja un retorno de carro suelto');
});

// ─── Punto 4 · sin la clave del servicio de correo, el servidor lo dice y no inventa un código ──────────────────────

test('sin clave del servicio de correo: 503 «no-recibido», ningún correo y ningún código', async () => {
  const { dep, enviados, almacen } = armar({ entorno: {} });
  const r = await procesarReclamo(solicitud(reclamoBueno()), dep);
  assert.deepEqual(r, { ok: false, estado: 503, error: 'no-recibido' });
  assert.equal(enviados.length, 0);
  assert.equal(almacen.datos.size, 0, 'un reclamo que no se pudo recibir no gasta el tope de la persona');
  const cuerpo = await aRespuesta(r).json();
  assert.deepEqual(cuerpo, { ok: false, error: 'no-recibido' });
  const vacia = armar({ entorno: { RESEND_API_KEY: '' } });
  assert.equal((await procesarReclamo(solicitud(reclamoBueno()), vacia.dep)).ok, false);
});

test('si el correo al equipo falla, el reclamo NO se recibió: 503 y sin código; si falla sólo la copia, se recibió y se avisa', async () => {
  const caeEquipo = armar({}, true);
  const r1 = await procesarReclamo(solicitud(reclamoBueno()), caeEquipo.dep);
  assert.deepEqual(r1, { ok: false, estado: 503, error: 'no-recibido' });
  assert.equal(caeEquipo.enviados.length, 1, 'si el equipo no lo recibió no se manda copia de algo que no existe');
  assert.equal(caeEquipo.almacen.datos.size, 0, 'un reclamo que no llegó a enviarse no gasta ningún tope');

  const caeCopia = armar({}, false, true);
  const r2 = await procesarReclamo(solicitud(reclamoBueno()), caeCopia.dep);
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.copiaEnviada, false);

  const revienta = armar({ enviar: async () => { throw new Error('red caída'); } });
  assert.deepEqual(await procesarReclamo(solicitud(reclamoBueno()), revienta.dep), { ok: false, estado: 503, error: 'no-recibido' });
});

// ─── Punto 5 · el campo trampa ───────────────────────────────────────────────────────────────────────────────────────

test('el campo trampa lleno rechaza el reclamo sin enviar nada, ni gastar el tope', async () => {
  const { dep, enviados, almacen } = armar();
  const r = await procesarReclamo(solicitud(reclamoBueno({ confirmacion_interna: 'http://spam.example' })), dep);
  assert.deepEqual(r, { ok: false, estado: 400, error: 'rechazado' });
  assert.equal(enviados.length, 0);
  assert.equal(almacen.datos.size, 0);
  // Vacío o con sólo espacios: es una persona.
  const persona = armar();
  assert.equal((await procesarReclamo(solicitud(reclamoBueno({ confirmacion_interna: '   ' })), persona.dep)).ok, true);
});

// ─── Punto 6 · el tope por dirección ─────────────────────────────────────────────────────────────────────────────────

test('el tope por dirección: pasado el límite, 429 con Retry-After; otra dirección sigue; los datos mal escritos no cuentan', async () => {
  const { dep, enviados } = armar();
  for (let i = 0; i < LIMITES.topePorDireccion; i++) {
    const r = await procesarReclamo(solicitud(reclamoBueno({ correo: `ana.${i}@example.com` })), dep);
    assert.equal(r.ok, true, `reclamo ${i + 1}`);
    // Un intento con datos mal escritos entre medio no gasta el tope.
    await procesarReclamo(solicitud(reclamoBueno({ correo: 'malo' })), dep);
  }
  const pasado = await procesarReclamo(solicitud(reclamoBueno({ correo: 'ana.otra@example.com' })), dep);
  assert.equal(pasado.ok, false);
  if (pasado.ok || pasado.error !== 'limite') return assert.fail('esperaba 429');
  assert.equal(pasado.estado, 429);
  const http = aRespuesta(pasado);
  assert.equal(http.status, 429);
  assert.equal(http.headers.get('Retry-After'), String(LIMITES.ventanaEnSegundos));
  assert.equal(enviados.length, LIMITES.topePorDireccion * 2, 'el reclamo pasado del tope no mandó nada');

  const otra = { ...dep, direccion: '203.0.113.99' };
  assert.equal((await procesarReclamo(solicitud(reclamoBueno({ correo: 'ana.nueva@example.com' })), otra)).ok, true);
});

test('el tope no guarda ni la dirección ni el correo en claro: las claves son un resumen con sal', async () => {
  const { dep, almacen } = armar();
  await procesarReclamo(solicitud(reclamoBueno()), dep);
  const claves = [...almacen.datos.keys()];
  assert.equal(claves.length, 2, 'una clave por la dirección y otra por el correo de destino');
  for (const clave of claves) {
    assert.match(clave, /^[0-9a-f]{32}$/);
    assert.ok(!clave.includes('203') && !clave.includes('ana'));
  }
});

test('la clave del tope lleva sal: no es el hash pelado de la dirección y cambia si cambia la sal', async () => {
  const sinSal = async (texto: string) => {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return [...new Uint8Array(h)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  const claveCon = async (entorno: { RESEND_API_KEY: string; RECLAMOS_SAL?: string }, direccion = '203.0.113.7') => {
    const a = armar({ entorno, direccion });
    await procesarReclamo(solicitud(reclamoBueno({ correo: '' })), a.dep);
    return [...a.almacen.datos.keys()];
  };
  const [normal] = await claveCon({ RESEND_API_KEY: 'clave-de-prueba' });
  // Lo que se guardaba antes (un hash sin sal) ya no aparece: quien lea el contador no puede probar las direcciones y compararlas.
  for (const viejo of ['reclamos-ec|203.0.113.7', 'reclamos-ec|direccion|203.0.113.7', '203.0.113.7']) assert.notEqual(normal, await sinSal(viejo));
  // La sal propia manda sobre la clave del correo; otra sal, otra clave; la misma sal, la misma clave.
  const [conSal] = await claveCon({ RESEND_API_KEY: 'clave-de-prueba', RECLAMOS_SAL: 'sal-de-prueba-uno' });
  const [conOtraSal] = await claveCon({ RESEND_API_KEY: 'clave-de-prueba', RECLAMOS_SAL: 'sal-de-prueba-dos' });
  const [conSalOtraVez] = await claveCon({ RESEND_API_KEY: 'otra-clave', RECLAMOS_SAL: 'sal-de-prueba-uno' });
  assert.notEqual(conSal, normal);
  assert.notEqual(conSal, conOtraSal);
  assert.equal(conSal, conSalOtraVez);
  // Sin sal propia se usa la clave del servicio de correo: otra clave, otra clave del tope.
  const [conOtraClave] = await claveCon({ RESEND_API_KEY: 'otra-clave' });
  assert.notEqual(conOtraClave, normal);
  // Y una dirección distinta da otra clave.
  const [otraDireccion] = await claveCon({ RESEND_API_KEY: 'clave-de-prueba' }, '203.0.113.8');
  assert.notEqual(otraDireccion, normal);
});

test('el tope en la memoria de Cloudflare: guarda el conteo con su vencimiento, lo lee de vuelta y la ventana no se estira', async () => {
  const guardado = new Map<string, { texto: string; cabecera: string | null }>();
  let ms = AHORA.getTime();
  const cache = {
    async match(p: Request) {
      const g = guardado.get(p.url);
      return g ? new Response(g.texto) : undefined;
    },
    async put(p: Request, r: Response) {
      guardado.set(p.url, { texto: await r.clone().text(), cabecera: r.headers.get('Cache-Control') });
    },
  };
  const almacen = almacenEnCache(cache, () => ms);
  assert.equal(await almacen.reservar('abc', 3, 3600), true);
  const [g] = [...guardado.values()];
  assert.equal(g.cabecera, 'public, max-age=3600');
  // Pasan 1000 segundos: el siguiente reclamo guarda lo que RESTA de la ventana, no una ventana nueva.
  ms += 1000 * 1000;
  assert.equal(await almacen.reservar('abc', 3, 3600), true);
  assert.equal([...guardado.values()][0].cabecera, 'public, max-age=2600');
  assert.equal(await almacen.reservar('abc', 3, 3600), true);
  assert.equal(await almacen.reservar('abc', 3, 3600), false, 'el tercero llenó el tope');
  assert.equal(await almacen.reservar('otra', 3, 3600), true, 'otra clave tiene su propio tope');
  // Pasada la ventana, el tope se vacía solo.
  ms += 2600 * 1000;
  assert.equal(await almacen.reservar('abc', 3, 3600), true);
  // Devolver un lugar lo libera; devolver de más no baja de cero.
  await almacen.liberar('abc');
  await almacen.liberar('abc');
  assert.equal(await almacen.reservar('abc', 1, 3600), true);
  assert.equal(await almacen.reservar('abc', 1, 3600), false);
});

// ─── Punto 7 · forma de la solicitud ─────────────────────────────────────────────────────────────────────────────────

test('método, formato y tamaño: GET 405, formulario clásico 415, cuerpo grande 413, JSON roto o que no es un objeto 400', async () => {
  const { dep, enviados } = armar();
  assert.equal((await procesarReclamo(solicitud(reclamoBueno(), { metodo: 'GET' }), dep)).estado, 405);
  assert.equal((await procesarReclamo(solicitud(reclamoBueno(), { tipoDeContenido: 'application/x-www-form-urlencoded' }), dep)).estado, 415);
  assert.equal((await procesarReclamo(solicitud(reclamoBueno(), { tipoDeContenido: null }), dep)).estado, 415);
  assert.equal((await procesarReclamo(solicitud(reclamoBueno(), { largoDeclarado: LIMITES.cuerpoEnBytes + 1 }), dep)).estado, 413);
  assert.equal((await procesarReclamo(solicitud(reclamoBueno({ motivo: 'x'.repeat(LIMITES.cuerpoEnBytes) })), dep)).estado, 413);
  assert.equal((await procesarReclamo({ ...solicitud('{}'), cuerpo: null }, dep)).estado, 413);
  assert.equal((await procesarReclamo(solicitud('{no es json'), dep)).estado, 400);
  assert.equal((await procesarReclamo(solicitud('[1,2,3]'), dep)).estado, 400);
  assert.equal((await procesarReclamo(solicitud('null'), dep)).estado, 400);
  assert.equal(enviados.length, 0);
  assert.equal(aRespuesta({ ok: false, estado: 405, error: 'metodo' }).headers.get('Allow'), 'POST');
});

// ─── El servicio de correo real, con un doble de `fetch` ────────────────────────────────────────────────────────────

test('el envío por el servicio de correo: la clave va sólo en la cabecera de autorización, el remitente sale del entorno o es el de soporte', async () => {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const pedir = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, init });
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;

  const enviar = enviarConResend({ RESEND_API_KEY: 'clave-de-prueba' }, pedir);
  assert.equal(await enviar({ para: 'x@example.com', asunto: 'Hola', texto: 'cuerpo', responderA: 'y@example.com' }), true);
  assert.equal(pedidos[0].url, 'https://api.resend.com/emails');
  assert.equal((pedidos[0].init.headers as Record<string, string>).Authorization, 'Bearer clave-de-prueba');
  const cuerpo = JSON.parse(String(pedidos[0].init.body));
  assert.deepEqual(cuerpo.to, ['x@example.com']);
  assert.equal(cuerpo.reply_to, 'y@example.com');
  assert.equal(cuerpo.from, `Zymplo <${CORREO_DE_SOPORTE}>`);
  assert.ok(!JSON.stringify(cuerpo).includes('clave-de-prueba'), 'la clave no viaja en el cuerpo');

  const propio = enviarConResend({ RESEND_API_KEY: 'k', RECLAMOS_REMITENTE: 'Zymplo <reclamos@example.com>' }, pedir);
  await propio({ para: 'x@example.com', asunto: 'a', texto: 'b' });
  assert.equal(JSON.parse(String(pedidos[1].init.body)).from, 'Zymplo <reclamos@example.com>');

  const rechaza = enviarConResend({ RESEND_API_KEY: 'k' }, (async () => new Response('no', { status: 422 })) as unknown as typeof fetch);
  assert.equal(await rechaza({ para: 'x@example.com', asunto: 'a', texto: 'b' }), false);
});

// ─── El punto del servidor de Pages, de punta a punta con la red reemplazada ───────────────────────────────────────

function conRedFalsa<T>(respuesta: () => Response, correr: (llamadas: string[]) => Promise<T>): Promise<T> {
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
const pedido = (cuerpo: unknown, cabeceras: Record<string, string> = {}, metodo = 'POST') =>
  new Request('https://ec.zymplo.com/ec/api/reclamos', {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.50', ...cabeceras },
    ...(metodo === 'POST' ? { body: JSON.stringify(cuerpo) } : {}),
  });

test('el punto de Pages: con clave recibe, manda por el servicio de correo y contesta 201 con el código', async () => {
  await conRedFalsa(
    () => new Response('{}', { status: 200 }),
    async (llamadas) => {
      const r = await onRequest({ request: pedido(reclamoBueno(), { 'CF-Connecting-IP': '203.0.113.51' }), env: { RESEND_API_KEY: 'clave-de-prueba' } });
      assert.equal(r.status, 201);
      assert.equal(r.headers.get('Cache-Control'), 'no-store');
      const j = (await r.json()) as { ok: boolean; codigo: string; copiaEnviada: boolean };
      assert.equal(j.ok, true);
      assert.match(j.codigo, FORMA_DEL_CODIGO);
      assert.deepEqual(llamadas, ['https://api.resend.com/emails', 'https://api.resend.com/emails']);
    },
  );
});

test('el punto de Pages: sin clave contesta que no pudo recibir el reclamo y NO llama a la red', async () => {
  await conRedFalsa(
    () => new Response('{}', { status: 200 }),
    async (llamadas) => {
      const r = await onRequest({ request: pedido(reclamoBueno(), { 'CF-Connecting-IP': '203.0.113.52' }), env: {} });
      assert.equal(r.status, 503);
      assert.deepEqual(await r.json(), { ok: false, error: 'no-recibido' });
      assert.equal(llamadas.length, 0);
    },
  );
});

test('el punto de Pages: si el servicio de correo rechaza, 503 sin detalles técnicos; GET da 405; un cuerpo enorme sin largo declarado da 413', async () => {
  await conRedFalsa(
    () => new Response('clave inválida', { status: 401 }),
    async () => {
      const r = await onRequest({ request: pedido(reclamoBueno(), { 'CF-Connecting-IP': '203.0.113.53' }), env: { RESEND_API_KEY: 'clave-de-prueba' } });
      assert.equal(r.status, 503);
      const texto = await r.text();
      assert.deepEqual(JSON.parse(texto), { ok: false, error: 'no-recibido' });
      assert.ok(!texto.includes('401') && !texto.includes('clave'));

      const get = await onRequest({ request: pedido(null, {}, 'GET'), env: { RESEND_API_KEY: 'clave-de-prueba' } });
      assert.equal(get.status, 405);

      const grande = new Request('https://ec.zymplo.com/ec/api/reclamos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.54' },
        body: 'x'.repeat(LIMITES.cuerpoEnBytes + 5),
      });
      assert.equal((await onRequest({ request: grande, env: { RESEND_API_KEY: 'clave-de-prueba' } })).status, 413);
    },
  );
});

test('el punto de Pages: el tope por dirección también corre por la memoria del proceso cuando no hay memoria de Cloudflare', async () => {
  await conRedFalsa(
    () => new Response('{}', { status: 200 }),
    async () => {
      const env = { RESEND_API_KEY: 'clave-de-prueba' };
      const estados: number[] = [];
      for (let i = 0; i < LIMITES.topePorDireccion + 1; i++) {
        estados.push((await onRequest({ request: pedido(reclamoBueno({ correo: `ana.${i}@example.com` }), { 'CF-Connecting-IP': '203.0.113.60' }), env })).status);
      }
      assert.deepEqual(estados, [...Array(LIMITES.topePorDireccion).fill(201), 429]);
    },
  );
});

// ─── Los textos ───────────────────────────────────────────────────────────────────────────────────────────────────

const PROHIBIDAS = /plataforma|platform|software|soluci[oó]n|solu[cç][aã]o|solution|dashboard|\bERP\b|\bCRM\b|\bSaaS\b/i;
const todosLosTextos = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(todosLosTextos) : []);

test('los textos están completos en es, pt y en, con las mismas piezas y sin las palabras que Zymplo no usa con la persona', () => {
  const forma = (o: unknown): unknown => (Array.isArray(o) ? o.map(forma) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, forma(v)])) : 'texto');
  assert.deepEqual(forma(TEXTOS.pt), forma(TEXTOS.es));
  assert.deepEqual(forma(TEXTOS.en), forma(TEXTOS.es));
  for (const idioma of ['es', 'pt', 'en'] as const) {
    for (const t of todosLosTextos(TEXTOS[idioma])) {
      assert.ok(t.trim().length > 0);
      assert.ok(!PROHIBIDAS.test(t), `${idioma}: «${t.slice(0, 60)}» trae una palabra vedada`);
      assert.ok(!/[$€]\s?\d|\d\s?(USD|dólares|dollars)/i.test(t), `${idioma}: «${t.slice(0, 60)}» trae un monto`);
    }
  }
});

// Lo único que la página puede decir de un plazo es la cita de la ley, entre paréntesis y con su artículo; todo lo demás (también el
// resto del párrafo del plazo) no puede traer un número de horas o días, «en menos de», «dentro de» ni los quince días del Reglamento.
const CITA_LEGAL = /\([^)]*art\. 33[^)]*\)/;
const PROMETE_UN_PLAZO = /\b\d+\s*(h|horas?|hours?|d[ií]as?|days?|dias?|semanas?|weeks?|minutos?|minutes?)\b|d[ií]as h[aá]biles|business days|dias [uú]teis|en menos de|within \d|em at[eé]|quince|quinze|fifteen/i;

test('la página no promete un plazo propio: ni horas ni días ni «en menos de»; sólo cita, entre paréntesis y con su artículo, el plazo de la ley', () => {
  for (const idioma of ['es', 'pt', 'en'] as const) {
    const t = TEXTOS[idioma];
    assert.ok(CITA_LEGAL.test(t.plazo.texto), `${idioma}: falta la cita del plazo de la ley con su artículo`);
    const propio = todosLosTextos({ ...t, plazo: { titulo: t.plazo.titulo, texto: t.plazo.texto.replace(CITA_LEGAL, '') } }).join(' ');
    assert.ok(!PROMETE_UN_PLAZO.test(propio), `${idioma}: promete un plazo`);
  }
  // La regla misma se prueba: un plazo prometido DENTRO del párrafo del plazo también se ve.
  assert.ok(PROMETE_UN_PLAZO.test('Te respondemos en menos de 24 horas.') && PROMETE_UN_PLAZO.test('Respondemos em 3 dias.') && PROMETE_UN_PLAZO.test('We reply within 2 days.'));
});
