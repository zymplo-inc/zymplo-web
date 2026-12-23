/**
 * Libro de reclamos de Ecuador (EC-12 · #15841) · el JavaScript del formulario, EJECUTADO.
 *
 * `src/lib/reclamos-ec-formulario.ts` se corre de verdad contra un documento de mentira que imita lo que la página arma (los campos,
 * sus avisos de error, el botón y la caja del resultado) y contra un `fetch` de mentira. No hay un navegador acá: lo que no cubre esta
 * prueba (pintar, el foco real, el selector de fecha) queda dicho en la PR. Sin datos personales reales.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITES, TEXTOS, type Idioma } from '../src/data/reclamos-ec';
import { armarMailto, iniciarFormulario } from '../src/lib/reclamos-ec-formulario';
import { CEDULA_DE_PRUEBA } from './ayudas-reclamos-ec';

// ─── Un documento de mentira, sólo con lo que el formulario toca ──────────────────────────────────────────────────────

class Texto {
  constructor(public textContent: string) {}
}
class El {
  hijos: (El | Texto)[] = [];
  atributos = new Map<string, string>();
  value = '';
  checked = false;
  hidden = false;
  disabled = false;
  max = '';
  className = '';
  href = '';
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  oyentes = new Map<string, ((e: unknown) => unknown)[]>();
  enfocado = false;
  padre: El | null = null;
  consultas = new Map<string, El>();
  private propio = '';
  constructor(
    readonly etiqueta: string,
    readonly clases: string[] = [],
  ) {}
  get textContent(): string {
    return this.hijos.length ? this.hijos.map((h) => h.textContent).join('') : this.propio;
  }
  set textContent(v: string) {
    this.hijos = [];
    this.propio = String(v);
  }
  setAttribute(k: string, v: string) {
    this.atributos.set(k, v);
  }
  removeAttribute(k: string) {
    this.atributos.delete(k);
  }
  hasAttribute(k: string) {
    return this.atributos.has(k);
  }
  addEventListener(tipo: string, f: (e: unknown) => unknown) {
    this.oyentes.set(tipo, [...(this.oyentes.get(tipo) ?? []), f]);
  }
  append(...nodos: (El | Texto)[]) {
    for (const n of nodos) {
      if (n instanceof El) n.padre = this;
      this.hijos.push(n);
    }
  }
  replaceChildren(...nodos: (El | Texto)[]) {
    this.hijos = [];
    this.propio = '';
    this.append(...nodos);
  }
  focus() {
    this.enfocado = true;
  }
  closest(sel: string): El | null {
    const clase = sel.replace(/^\./, '');
    let n: El | null = this;
    while (n) {
      if (n.clases.includes(clase)) return n;
      n = n.padre;
    }
    return null;
  }
  querySelector(sel: string): El | null {
    return this.consultas.get(sel) ?? null;
  }
}

const ROTULOS: Record<string, string> = {
  'rc-nombre': 'Nombres completos',
  'rc-documento': 'Número de documento',
  'rc-ruc': 'RUC de la empresa',
  'rc-contacto': 'Teléfono o dirección',
  'rc-correo': 'Correo electrónico (opcional)',
  'rc-fecha': 'Fecha del inconveniente',
  'rc-motivo': 'Motivo del reclamo',
  'rc-pedido': 'Qué pides',
};
const CAMPOS_CON_AVISO = ['nombre', 'ruc', 'documento', 'contacto', 'correo', 'fecha', 'motivo', 'pedido'];

interface Pagina {
  doc: Document;
  form: El;
  resultado: El;
  boton: El;
  campo(nombre: string): El;
  aviso(nombre: string): El;
  caja(nombre: string): El;
  llenar(valores: Record<string, string | boolean>): void;
  enviar(): Promise<void>;
  pedidos: { url: string; init: { method: string; headers: Record<string, string>; body: string } }[];
  cuerpoEnviado(): Record<string, unknown>;
}

const AHORA_MS = Date.parse('2026-12-23T18:00:00Z');
const BUENO: Record<string, string | boolean> = {
  nombre: 'Ana Prueba Ejemplo',
  documentoTipo: 'cedula',
  documento: CEDULA_DE_PRUEBA,
  contacto: '0990000000',
  correo: 'ana.prueba@example.com',
  fecha: '2026-12-20',
  motivo: 'El cobro del mes salió dos veces en mi tarjeta.',
  pedido: 'Que me devuelvan el cobro repetido.',
};

/** La página de reclamos con su formulario, en un idioma, lista para correr `iniciarFormulario` con el `fetch` que se le pase. */
function pagina(idioma: Idioma | null, responder: () => { status: number; cuerpo?: unknown } | Promise<never>, extra: { sinIdiomaEnLaPagina?: boolean } = {}): Pagina {
  const porId = new Map<string, El>();
  const cajas = new Map<string, El>();
  const registrar = (id: string, e: El) => (porId.set(id, e), e);

  const form = registrar('reclamo', new El('form'));
  form.hidden = true;
  form.dataset.punto = '/ec/api/reclamos';
  if (idioma && !extra.sinIdiomaEnLaPagina) form.dataset.idioma = idioma;
  form.dataset.correoSoporte = 'support@zymplo.com';
  form.dataset.textos = JSON.stringify(TEXTOS[idioma ?? 'es'].cliente);
  form.dataset.limites = JSON.stringify({
    nombre: LIMITES.nombre,
    contacto: LIMITES.contacto,
    motivo: LIMITES.motivo,
    pedido: LIMITES.pedido,
    pasaporte: LIMITES.documentoPasaporte,
    fechaMinima: LIMITES.fechaMinima,
    mailtoMax: LIMITES.mailtoMaxCaracteres,
  });

  const campos = ['nombre', 'empresa', 'ruc', 'documentoTipo', 'documento', 'contacto', 'correo', 'fecha', 'motivo', 'pedido', 'trampa'];
  for (const c of campos) {
    const caja = new El('div', ['rc-campo']);
    const campo = new El(c === 'documentoTipo' ? 'select' : 'input');
    campo.padre = caja;
    caja.hijos.push(campo);
    registrar(`rc-${c}`, campo);
    cajas.set(c, caja);
  }
  porId.get('rc-documentoTipo')!.value = 'cedula';
  for (const c of CAMPOS_CON_AVISO) registrar(`rc-${c}-e`, new El('p'));
  registrar('rc-general', new El('p'));
  registrar('rc-ruc-caja', new El('div'));
  const resultado = registrar('rc-resultado', new El('div'));
  resultado.hidden = true;
  const boton = new El('button');
  boton.textContent = TEXTOS[idioma ?? 'es'].cliente.enviar;
  form.consultas.set('button[type="submit"]', boton);

  const etiquetas = new Map<string, El>();
  for (const [id, rotulo] of Object.entries(ROTULOS)) {
    const l = new El('label');
    l.textContent = rotulo;
    etiquetas.set(`label[for="${id}"]`, l);
  }

  const pedidos: Pagina['pedidos'] = [];
  const doc = {
    getElementById: (id: string) => porId.get(id) ?? null,
    querySelector: (sel: string) => etiquetas.get(sel) ?? null,
    createElement: (etiqueta: string) => new El(etiqueta),
    createTextNode: (t: string) => new Texto(t),
  } as unknown as Document;

  const pedir = (async (url: string, init: Pagina['pedidos'][number]['init']) => {
    pedidos.push({ url, init });
    const r = await responder();
    return { status: r.status, json: async () => r.cuerpo } as unknown as Response;
  }) as unknown as typeof fetch;

  iniciarFormulario(doc, pedir, () => AHORA_MS);

  const pag: Pagina = {
    doc,
    form,
    resultado,
    boton,
    campo: (n) => porId.get(`rc-${n}`)!,
    aviso: (n) => porId.get(`rc-${n}-e`)!,
    caja: (n) => cajas.get(n)!,
    llenar(valores) {
      for (const [k, v] of Object.entries(valores)) {
        const c = porId.get(`rc-${k}`)!;
        if (typeof v === 'boolean') c.checked = v;
        else c.value = v;
      }
    },
    async enviar() {
      const oyente = form.oyentes.get('submit')?.[0];
      assert.ok(oyente, 'el formulario no escucha el envío');
      await oyente({ preventDefault() {} });
    },
    pedidos,
    cuerpoEnviado: () => JSON.parse(pedidos[0].init.body) as Record<string, unknown>,
  };
  return pag;
}
const bien = (idioma: Idioma = 'es', status = 201, cuerpo: unknown = { ok: true, codigo: 'ZY-EC-261223-ABCDEFGH', copiaEnviada: true }) =>
  pagina(idioma, () => ({ status, cuerpo }));

// ─── M11 · el formulario manda el idioma de la página ────────────────────────────────────────────────────────────────

test('el formulario manda al servidor el idioma de la página (es, pt, en) y todos los campos que el servidor espera', async () => {
  for (const idioma of ['es', 'pt', 'en'] as const) {
    const p = bien(idioma);
    p.llenar(BUENO);
    await p.enviar();
    assert.equal(p.pedidos.length, 1, idioma);
    assert.equal(p.pedidos[0].url, '/ec/api/reclamos');
    assert.equal(p.pedidos[0].init.method, 'POST');
    assert.equal(p.pedidos[0].init.headers['Content-Type'], 'application/json');
    const cuerpo = p.cuerpoEnviado();
    assert.equal(cuerpo.idioma, idioma, `el formulario en «${idioma}» no manda su idioma`);
    assert.deepEqual(Object.keys(cuerpo).sort(), ['confirmacion_interna', 'contacto', 'correo', 'documento', 'documentoTipo', 'empresa', 'fecha', 'idioma', 'motivo', 'nombre', 'pedido', 'ruc']);
    assert.equal(cuerpo.nombre, 'Ana Prueba Ejemplo');
    assert.equal(cuerpo.correo, 'ana.prueba@example.com');
    assert.equal(cuerpo.confirmacion_interna, '');
  }
});

test('un formulario sin idioma declarado manda «es»; el campo trampa viaja como lo dejó el navegador; el formulario se muestra con JavaScript', async () => {
  const p = pagina(null, () => ({ status: 201, cuerpo: { ok: true, codigo: 'ZY-EC-261223-ABCDEFGH', copiaEnviada: false } }));
  assert.equal(p.form.hidden, false, 'el formulario sigue oculto con JavaScript activo');
  p.llenar({ ...BUENO, trampa: 'un programa lo llenó' });
  await p.enviar();
  assert.equal(p.cuerpoEnviado().idioma, 'es');
  assert.equal(p.cuerpoEnviado().confirmacion_interna, 'un programa lo llenó');
});

// ─── El correo es opcional ────────────────────────────────────────────────────────────────────────────────────────────

test('sin correo el formulario se envía igual y, al recibir el código, dice que no hay copia por correo', async () => {
  const p = pagina('es', () => ({ status: 201, cuerpo: { ok: true, codigo: 'ZY-EC-261223-ABCDEFGH', copiaEnviada: false } }));
  p.llenar({ ...BUENO, correo: '' });
  await p.enviar();
  assert.equal(p.pedidos.length, 1, 'el correo vacío frenó el envío');
  assert.equal(p.aviso('correo').textContent, '');
  const texto = p.resultado.textContent;
  assert.ok(texto.includes('ZY-EC-261223-ABCDEFGH'), 'el código no se ve en pantalla');
  assert.ok(texto.includes(TEXTOS.es.cliente.exitoSinCorreo));
  assert.ok(texto.includes(TEXTOS.es.cliente.exitoGuarda));
  assert.ok(!texto.includes(TEXTOS.es.cliente.exitoSinCopia));
  assert.equal(p.resultado.hidden, false);
  assert.equal(p.form.hidden, true);
});

test('con correo: si la copia salió lo dice con su dirección; si no salió, dice que no pudo, y el código se ve en los dos casos', async () => {
  const salio = pagina('pt', () => ({ status: 201, cuerpo: { ok: true, codigo: 'ZY-EC-261223-ABCDEFGH', copiaEnviada: true } }));
  salio.llenar(BUENO);
  await salio.enviar();
  assert.ok(salio.resultado.textContent.includes('ana.prueba@example.com'));
  assert.ok(salio.resultado.textContent.includes('ZY-EC-261223-ABCDEFGH'));

  const noSalio = pagina('en', () => ({ status: 201, cuerpo: { ok: true, codigo: 'ZY-EC-261223-ABCDEFGH', copiaEnviada: false } }));
  noSalio.llenar(BUENO);
  await noSalio.enviar();
  assert.ok(noSalio.resultado.textContent.includes(TEXTOS.en.cliente.exitoSinCopia));
  assert.ok(noSalio.resultado.textContent.includes('ZY-EC-261223-ABCDEFGH'));
});

test('un correo escrito que no es un correo se marca antes de enviar y no se manda nada', async () => {
  const p = bien();
  p.llenar({ ...BUENO, correo: 'sin-arroba' });
  await p.enviar();
  assert.equal(p.pedidos.length, 0);
  assert.equal(p.aviso('correo').textContent, TEXTOS.es.cliente.invalido);
  assert.equal(p.caja('correo').hasAttribute('data-con-error'), true);
  assert.equal(p.campo('correo').enfocado, true, 'el foco no fue al campo con el error');
});

// ─── Lo que falta o falla ─────────────────────────────────────────────────────────────────────────────────────────────

test('los datos obligatorios que faltan se marcan y no se envía nada; lo que sí está bien no se marca', async () => {
  const p = bien();
  p.llenar({ ...BUENO, nombre: '', motivo: '', correo: '' });
  await p.enviar();
  assert.equal(p.pedidos.length, 0);
  assert.equal(p.aviso('nombre').textContent, TEXTOS.es.cliente.requerido);
  assert.equal(p.aviso('motivo').textContent, TEXTOS.es.cliente.requerido);
  assert.equal(p.aviso('pedido').textContent, '');
  assert.equal(p.aviso('correo').textContent, '', 'el correo no es obligatorio');
  assert.equal(p.aviso('nombre').textContent !== '' && p.caja('nombre').hasAttribute('data-con-error'), true);
  assert.equal(p.campo('nombre').enfocado, true);
});

test('si el servidor devuelve los campos con problemas, se marcan en la página; con 429 se avisa del tope; con otro error se ofrece el correo', async () => {
  const campos = bien('es', 400, { ok: false, error: 'datos', campos: { documento: 'invalido', fecha: 'futuro' } });
  campos.llenar(BUENO);
  await campos.enviar();
  assert.equal(campos.aviso('documento').textContent, TEXTOS.es.cliente.invalido);
  assert.equal(campos.aviso('fecha').textContent, TEXTOS.es.cliente.futuro);
  assert.equal(campos.boton.disabled, false);
  assert.equal(campos.boton.textContent, TEXTOS.es.cliente.enviar);

  const tope = bien('en', 429, { ok: false, error: 'limite' });
  tope.llenar(BUENO);
  await tope.enviar();
  assert.ok(tope.resultado.textContent.includes('support@zymplo.com'));
  assert.ok(tope.resultado.textContent.startsWith('You sent several complaints'));

  const cae = bien('pt', 503, { ok: false, error: 'no-recibido' });
  cae.llenar(BUENO);
  await cae.enviar();
  assert.ok(cae.resultado.textContent.includes(TEXTOS.pt.cliente.noRecibido));
});

// ─── El enlace de respaldo ────────────────────────────────────────────────────────────────────────────────────────────

const enlaceDeRespaldo = (p: Pagina): string => {
  const [, , parrafoDelEnlace] = p.resultado.hijos as El[];
  return (parrafoDelEnlace.hijos[0] as El).href;
};

test('el enlace de respaldo por correo lleva los datos y no pasa de su largo máximo, aunque el reclamo sea enorme y tenga letras de varios bytes', async () => {
  const p = pagina('es', () => ({ status: 503, cuerpo: { ok: false, error: 'no-recibido' } }));
  p.llenar({ ...BUENO, motivo: 'ñ😀é'.repeat(660).slice(0, LIMITES.motivo.max), pedido: 'ü'.repeat(LIMITES.pedido.max), contacto: 'á'.repeat(LIMITES.contacto.max) });
  await p.enviar();
  const href = enlaceDeRespaldo(p);
  assert.ok(href.startsWith('mailto:support@zymplo.com?subject='));
  assert.ok(href.length <= LIMITES.mailtoMaxCaracteres, `el enlace mide ${href.length}`);
  const cuerpo = decodeURIComponent(href.split('&body=')[1]);
  assert.ok(cuerpo.includes('Nombres completos: Ana Prueba Ejemplo'), 'el recorte se comió el principio');
  assert.ok(cuerpo.endsWith('…'), 'no avisa que se recortó');
});

test('el enlace de respaldo de un reclamo corto va entero y sin una línea de correo si no lo dejó', async () => {
  const p = pagina('es', () => ({ status: 503, cuerpo: null }));
  p.llenar({ ...BUENO, correo: '' });
  await p.enviar();
  const href = enlaceDeRespaldo(p);
  const cuerpo = decodeURIComponent(href.split('&body=')[1]);
  assert.ok(cuerpo.includes('Motivo del reclamo: El cobro del mes salió dos veces en mi tarjeta.'));
  assert.ok(cuerpo.includes('Qué pides: Que me devuelvan el cobro repetido.'));
  assert.ok(!cuerpo.includes('Correo electrónico'), 'una línea de correo vacía');
  assert.ok(!cuerpo.endsWith('…'));
});

test('armarMailto: entero si cabe; si no, recorta por símbolos enteros (sin partir uno de dos partes) y marca el corte', () => {
  const corto = armarMailto('support@zymplo.com', 'Asunto', 'cuerpo corto', 1800);
  assert.equal(corto, 'mailto:support@zymplo.com?subject=Asunto&body=cuerpo%20corto');
  for (const largo of [1, 2, 3, 50, 500, 2000]) {
    const href = armarMailto('support@zymplo.com', 'Asunto con ñ', '😀'.repeat(largo), 400);
    assert.ok(href.length <= 400, `${largo}: mide ${href.length}`);
    const cuerpo = decodeURIComponent(href.split('&body=')[1]);
    assert.ok([...cuerpo.replace(/…$/, '')].every((s) => s === '😀'), `${largo}: se partió un símbolo`);
  }
  assert.ok(decodeURIComponent(armarMailto('support@zymplo.com', 'A', 'x'.repeat(5000), 300).split('&body=')[1]).endsWith('…'));
  // Media pareja de un emoji (un recorte a medias) no rompe el enlace.
  assert.doesNotThrow(() => armarMailto('support@zymplo.com', 'A', 'abc\uD83D', 300));
  assert.equal(armarMailto('support@zymplo.com', 'A', 'abc\uD83D', 300), 'mailto:support@zymplo.com?subject=A&body=abc');
});
