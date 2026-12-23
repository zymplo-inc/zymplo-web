/**
 * Libro de reclamos de Ecuador · la lógica del servidor, sin nada de Cloudflare adentro para poder probarla.
 *
 * `functions/ec/api/reclamos.ts` la conecta con el entorno real (la clave del servicio de correo, la memoria de Cloudflare y
 * `fetch`); las pruebas la conectan con dobles. Ningún correo real sale de acá si no se le da un `enviar` real.
 *
 * Decisión D-EC12-1: cada reclamo llega al buzón de soporte y, si la persona dejó su correo, recibe una copia con su código.
 * Decisión D-EC12-2: esa copia NO lleva nada de lo que escribió la persona (el correo puede ser el de un tercero): sólo el código y
 * un texto fijo.
 * El código lo genera ESTE archivo, en el servidor: lo que mande el navegador como «código» se ignora.
 *
 * Qué pide la ley y por qué estos campos: ver el encabezado de `src/data/reclamos-ec.ts`.
 */
import { CORREO_DE_LA_COPIA, CORREO_DE_SOPORTE, IDIOMAS, LIMITES, type Idioma } from '../data/reclamos-ec';

// ─── Lo que llega y lo que sale ───────────────────────────────────────────────────────────────────────────────────

export interface ReclamoLimpio {
  nombre: string;
  empresa: boolean;
  ruc: string;
  documentoTipo: 'cedula' | 'pasaporte';
  documento: string;
  contacto: string;
  /** El correo es opcional (Reglamento art. 5: «en caso de tenerla»): vacío si no lo dejó. */
  correo: string;
  fecha: string;
  motivo: string;
  pedido: string;
  idioma: Idioma;
}

/** Por qué un dato no sirve. El navegador lo traduce a su idioma; el servidor no manda textos de error a la persona. */
export type ProblemaDeUnDato = 'requerido' | 'invalido' | 'corto' | 'largo' | 'futuro';
export type ErroresPorCampo = Partial<Record<keyof ReclamoLimpio, ProblemaDeUnDato>>;

export type Resultado =
  | { ok: true; estado: 201; codigo: string; copiaEnviada: boolean }
  | { ok: false; estado: 400; error: 'datos'; campos: ErroresPorCampo }
  | { ok: false; estado: 400; error: 'rechazado' }
  | { ok: false; estado: 405; error: 'metodo' }
  | { ok: false; estado: 413; error: 'grande' }
  | { ok: false; estado: 415; error: 'formato' }
  | { ok: false; estado: 429; error: 'limite'; reintentarEnSegundos: number }
  | { ok: false; estado: 503; error: 'no-recibido' };

export interface Entorno {
  /** La clave del servicio de correo. Se lee del entorno; si falta, el servidor dice que no pudo recibir el reclamo. */
  RESEND_API_KEY?: string;
  /** Quién figura como remitente. Si falta se usa el de soporte. */
  RECLAMOS_REMITENTE?: string;
  /** La sal secreta con la que se resumen la dirección y el correo del tope. Si falta se usa la clave del servicio de correo. */
  RECLAMOS_SAL?: string;
}

export interface Correo {
  para: string;
  asunto: string;
  texto: string;
  /** A quién le llega la respuesta si alguien contesta este correo. */
  responderA?: string;
}

/** Manda un correo. `true` sólo si el servicio lo aceptó. */
export type Enviar = (correo: Correo) => Promise<boolean>;

/**
 * La memoria de los topes (por dirección y por correo de destino).
 *
 * Es «apartar y devolver», no «leer y escribir»: leer el contador y después escribirlo deja pasar a los pedidos que llegan juntos
 * (todos leen 0). `reservar` mira y cuenta en un solo paso; `liberar` devuelve el lugar si el correo no llegó a salir, de modo
 * que un pedido que no se pudo enviar no gasta el tope.
 */
export interface Almacen {
  /** Aparta un lugar bajo `clave`: `true` si todavía había (queda contado) y `false` si el tope ya estaba lleno. */
  reservar(clave: string, tope: number, ttlEnSegundos: number): Promise<boolean>;
  /** Devuelve un lugar apartado (el correo no salió). No baja de cero. */
  liberar(clave: string): Promise<void>;
}

export interface Dependencias {
  entorno: Entorno;
  enviar: Enviar;
  almacen: Almacen;
  /** El reloj. */
  ahora: () => Date;
  /** Bytes al azar (en producción `crypto.getRandomValues`). */
  azar: (n: number) => Uint8Array;
  /** La dirección de quien envía, tal como la ve el servidor (null si no se pudo saber). */
  direccion: string | null;
}

// ─── Código de seguimiento ────────────────────────────────────────────────────────────────────────────────────────

/** Sin I, O, 0 ni 1: no se confunden al leerlos o dictarlos. 32 símbolos = 5 bits exactos por byte sin sesgo. */
export const ALFABETO_DEL_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LARGO_DEL_AZAR = 8;
export const FORMA_DEL_CODIGO = /^ZY-EC-\d{6}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

/** La fecha de Ecuador (UTC-5, sin horario de verano) en AAAA-MM-DD. */
export function hoyEnEcuador(ahora: Date): string {
  return new Date(ahora.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
}

/**
 * `ZY-EC-AAMMDD-XXXXXXXX`: la fecha en Ecuador y ocho símbolos al azar (40 bits). Sin un registro compartido no se puede
 * GARANTIZAR que dos códigos no se repitan: con mil reclamos en un mismo día la probabilidad de un choque es de unas cinco en diez millones.
 */
export function generarCodigo(ahora: Date, azar: (n: number) => Uint8Array): string {
  const dia = hoyEnEcuador(ahora).replace(/-/g, '').slice(2);
  const bytes = azar(LARGO_DEL_AZAR);
  let sufijo = '';
  for (let i = 0; i < LARGO_DEL_AZAR; i++) sufijo += ALFABETO_DEL_CODIGO[bytes[i] & 31];
  return `ZY-EC-${dia}-${sufijo}`;
}

// ─── Validación ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Lo que se borra de todo texto que escribe la persona: los controles de C0 y C1 (salvo tabulación, salto de línea, retorno y
 * U+0085, que `unaLinea` convierte en un espacio) y los que cambian el sentido de lectura del texto (U+061C, U+200E, U+200F,
 * U+202A a U+202E y U+2066 a U+2069: con ellos un texto se puede mostrar al revés o escondiendo lo que dice). U+2028 y U+2029
 * (separadores de línea y de párrafo) cuentan como espacio en blanco y también los colapsa `unaLinea`.
 */
const SIN_CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u0084\u0086-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const CORREO_VALIDO = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/** Provincias de Ecuador: 01 a 24, y 30 para quienes se registraron en el exterior. */
function provinciaValida(dos: string): boolean {
  const n = Number(dos);
  return (n >= 1 && n <= 24) || n === 30;
}

/** RUC: 13 dígitos que empiezan por una provincia real (la cédula o el número de la sociedad, y el establecimiento). */
export function rucValido(texto: string): boolean {
  return /^\d{13}$/.test(texto) && provinciaValida(texto.slice(0, 2));
}

/** Cédula de Ecuador: 10 dígitos, los dos primeros son la provincia (01 a 24 o 30) y el décimo es el dígito verificador (módulo 10). */
export function cedulaValida(texto: string): boolean {
  if (!/^\d{10}$/.test(texto)) return false;
  if (/^0+$/.test(texto) || !provinciaValida(texto.slice(0, 2))) return false;
  const d = [...texto].map(Number);
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let v = d[i] * (i % 2 === 0 ? 2 : 1);
    if (v > 9) v -= 9;
    suma += v;
  }
  return (10 - (suma % 10)) % 10 === d[9];
}

const comoTexto = (v: unknown): string => (typeof v === 'string' ? v.replace(SIN_CONTROL, '').trim() : '');
/** Una línea: espacios repetidos y saltos (también U+2028, U+2029 y U+0085) pasan a un solo espacio. */
const unaLinea = (v: unknown): string => comoTexto(v).replace(/[\s\u0085]+/g, ' ');
const verdadero = (v: unknown): boolean => v === true || v === 'true' || v === 'on' || v === 1;

function fechaReal(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const f = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(f.getTime()) && f.toISOString().slice(0, 10) === texto;
}

function largo(v: string, min: number, max: number): ProblemaDeUnDato | null {
  if (v.length === 0) return 'requerido';
  if (v.length < min) return 'corto';
  if (v.length > max) return 'largo';
  return null;
}

/** Valida y limpia. El campo trampa se mira antes, en `procesarReclamo`. */
export function validarReclamo(crudo: unknown, hoy: string): { datos: ReclamoLimpio } | { campos: ErroresPorCampo } {
  const e: ErroresPorCampo = {};
  const c = (crudo && typeof crudo === 'object' ? crudo : {}) as Record<string, unknown>;

  const nombre = unaLinea(c.nombre);
  const empresa = verdadero(c.empresa);
  const ruc = empresa ? unaLinea(c.ruc).replace(/[\s-]/g, '') : '';
  const documentoTipo = c.documentoTipo === 'pasaporte' ? 'pasaporte' : c.documentoTipo === 'cedula' ? 'cedula' : null;
  const documento = unaLinea(c.documento).replace(/[\s-]/g, '');
  const contacto = unaLinea(c.contacto);
  const correo = unaLinea(c.correo);
  const fecha = unaLinea(c.fecha);
  // Motivo y pedido también van en una sola línea: con saltos de línea se podían fingir líneas como «Correo:» en el correo al equipo.
  const motivo = unaLinea(c.motivo);
  const pedido = unaLinea(c.pedido);
  const idioma = (IDIOMAS as readonly string[]).includes(String(c.idioma)) ? (c.idioma as Idioma) : 'es';

  const pNombre = largo(nombre, LIMITES.nombre.min, LIMITES.nombre.max);
  if (pNombre) e.nombre = pNombre;
  else if (!/\p{L}/u.test(nombre)) e.nombre = 'invalido';

  if (empresa && !rucValido(ruc)) e.ruc = ruc ? 'invalido' : 'requerido';

  if (!documentoTipo) e.documentoTipo = 'requerido';
  if (!documento) e.documento = 'requerido';
  else if (documentoTipo === 'cedula' && !cedulaValida(documento)) e.documento = 'invalido';
  else if (documentoTipo === 'pasaporte') {
    const p = largo(documento, LIMITES.documentoPasaporte.min, LIMITES.documentoPasaporte.max);
    if (p) e.documento = p === 'corto' || p === 'largo' ? 'invalido' : p;
    else if (!/^[A-Za-z0-9]+$/.test(documento)) e.documento = 'invalido';
  }

  const pContacto = largo(contacto, LIMITES.contacto.min, LIMITES.contacto.max);
  if (pContacto) e.contacto = pContacto;

  // El correo es opcional (Reglamento art. 5, «en caso de tenerla»): si lo dejó tiene que ser un correo; si no, no hay copia.
  if (correo && (correo.length > LIMITES.correo.max || !CORREO_VALIDO.test(correo))) e.correo = 'invalido';

  if (!fecha) e.fecha = 'requerido';
  else if (!fechaReal(fecha) || fecha < LIMITES.fechaMinima) e.fecha = 'invalido';
  else if (fecha > hoy) e.fecha = 'futuro';

  const pMotivo = largo(motivo, LIMITES.motivo.min, LIMITES.motivo.max);
  if (pMotivo) e.motivo = pMotivo;
  const pPedido = largo(pedido, LIMITES.pedido.min, LIMITES.pedido.max);
  if (pPedido) e.pedido = pPedido;

  if (Object.keys(e).length > 0 || !documentoTipo) return { campos: e };
  return { datos: { nombre, empresa, ruc, documentoTipo, documento, contacto, correo, fecha, motivo, pedido, idioma } };
}

// ─── Los dos correos ──────────────────────────────────────────────────────────────────────────────────────────────

const lleno = (plantilla: string, valores: Record<string, string>) => plantilla.replace(/\{(\w+)\}/g, (_, k: string) => valores[k] ?? '');

/**
 * Lo que recibe el equipo: todo el reclamo, con su código. La respuesta del correo va a la persona (si dejó uno).
 * Cada dato va en UNA línea (la validación ya los dejó así): nadie puede fingir una línea «Correo:» con un salto de línea.
 */
export function correoParaElEquipo(d: ReclamoLimpio, codigo: string, ahora: Date): Correo {
  const lineas = [
    'Libro de reclamos · Ecuador',
    `Código de seguimiento: ${codigo}`,
    `Recibido (UTC): ${ahora.toISOString()}`,
    `Idioma de la persona: ${d.idioma}`,
    '',
    `Nombres completos: ${d.nombre}`,
    `Documento (${d.documentoTipo === 'cedula' ? 'cédula' : 'pasaporte'}): ${d.documento}`,
    ...(d.empresa ? [`RUC de la empresa: ${d.ruc}`] : []),
    `Teléfono o dirección: ${d.contacto}`,
    `Correo: ${d.correo || '(no dejó correo)'}`,
    `Fecha del inconveniente: ${d.fecha}`,
    '',
    `Motivo: ${d.motivo}`,
    '',
    `Pedido: ${d.pedido}`,
  ];
  return { para: CORREO_DE_SOPORTE, asunto: `Reclamo Ecuador · ${codigo}`, texto: lineas.join('\n'), ...(d.correo ? { responderA: d.correo } : {}) };
}

/**
 * La copia de la persona: su código y un texto fijo de qué sigue y de la Defensoría (D-EC12-2). NO recibe nada de lo que escribió
 * quien llenó el formulario —ni nombre, ni fecha, ni motivo, ni pedido—: sólo el correo de destino, el idioma y el código que
 * generó el servidor. Así el formulario no sirve para mandarle a un tercero un texto con un enlace desde nuestro correo de soporte.
 */
export function correoParaLaPersona(para: string, idioma: Idioma, codigo: string): Correo {
  const t = CORREO_DE_LA_COPIA[idioma];
  const lineas = [t.saludo, '', t.constancia, '', `${t.codigo}: ${codigo}`, '', t.siguiente, t.defensoria, '', t.noFuiste, '', t.firma];
  return { para, asunto: lleno(t.asuntoCopia, { codigo }), texto: lineas.join('\n'), responderA: CORREO_DE_SOPORTE };
}

// ─── El proceso entero ────────────────────────────────────────────────────────────────────────────────────────────

export interface Solicitud {
  metodo: string;
  tipoDeContenido: string | null;
  /** El cuerpo ya leído como texto, o null si pasó el tope de bytes y se dejó de leer. */
  cuerpo: string | null;
  /** El largo declarado en la cabecera, si vino. */
  largoDeclarado: number | null;
}

const aBytes = (t: string) => new TextEncoder().encode(t);

/**
 * La clave con la que el tope recuerda una dirección o un correo: HMAC-SHA-256 con una sal secreta, no un hash pelado. Un hash
 * sin sal se revierte probando las cuatro mil millones de direcciones IPv4; con la sal, quien lea el contador no puede volver a la
 * dirección ni al correo. `tipo` separa los dos espacios (una dirección y un correo nunca comparten clave).
 */
export async function claveDelTope(sal: string, tipo: 'direccion' | 'correo', valor: string): Promise<string> {
  const llave = await crypto.subtle.importKey('raw', aBytes(sal), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign('HMAC', llave, aBytes(`reclamos-ec|${tipo}|${valor}`));
  return [...new Uint8Array(firma)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * El correo como lo ve el tope: en minúsculas y sin la etiqueta `+algo` (y sin los puntos en gmail), para que `a+1@x.com`, `a+2@x.com`
 * y `a@x.com` cuenten como el mismo buzón y el tope por correo no se esquive con una etiqueta.
 */
export function correoParaElTope(correo: string): string {
  const [local = '', dominio = ''] = correo.trim().toLowerCase().split('@');
  const esGmail = dominio === 'gmail.com' || dominio === 'googlemail.com';
  const base = local.split('+')[0] || local;
  return `${esGmail ? base.replace(/\./g, '') : base}@${esGmail ? 'gmail.com' : dominio}`;
}

export async function procesarReclamo(s: Solicitud, dep: Dependencias): Promise<Resultado> {
  if (s.metodo !== 'POST') return { ok: false, estado: 405, error: 'metodo' };
  if (!/^application\/json\b/i.test(s.tipoDeContenido ?? '')) return { ok: false, estado: 415, error: 'formato' };
  if (s.largoDeclarado !== null && s.largoDeclarado > LIMITES.cuerpoEnBytes) return { ok: false, estado: 413, error: 'grande' };
  if (s.cuerpo === null) return { ok: false, estado: 413, error: 'grande' };
  const cuerpo = s.cuerpo;
  if (new TextEncoder().encode(cuerpo).length > LIMITES.cuerpoEnBytes) return { ok: false, estado: 413, error: 'grande' };

  let crudo: unknown;
  try {
    crudo = JSON.parse(cuerpo);
  } catch {
    return { ok: false, estado: 400, error: 'rechazado' };
  }
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return { ok: false, estado: 400, error: 'rechazado' };

  // El campo trampa: una persona no lo ve ni lo llena. Si trae algo —un texto, pero también un número, un verdadero o un objeto—, no se envía nada.
  const trampa = (crudo as Record<string, unknown>).confirmacion_interna;
  const lleno = typeof trampa === 'string' ? comoTexto(trampa) !== '' : trampa !== undefined && trampa !== null && trampa !== false;
  if (lleno) return { ok: false, estado: 400, error: 'rechazado' };

  const ahora = dep.ahora();
  const v = validarReclamo(crudo, hoyEnEcuador(ahora));
  if ('campos' in v) return { ok: false, estado: 400, error: 'datos', campos: v.campos };

  // Sin la clave del servicio de correo no se puede recibir el reclamo: se dice, sin inventar un código.
  if (!dep.entorno.RESEND_API_KEY) return { ok: false, estado: 503, error: 'no-recibido' };

  // Los topes (por dirección y por correo de destino). Se APARTA el lugar antes de enviar —así los pedidos que llegan juntos no se
  // cuelan todos por el mismo contador— y se DEVUELVE si el correo al equipo no salió: un pedido que no llegó a enviarse no gasta el tope.
  const sal = dep.entorno.RECLAMOS_SAL?.trim() || dep.entorno.RESEND_API_KEY;
  const claveDireccion = await claveDelTope(sal, 'direccion', dep.direccion ?? 'sin-direccion');
  if (!(await dep.almacen.reservar(claveDireccion, LIMITES.topePorDireccion, LIMITES.ventanaEnSegundos))) return limite();
  const apartadas = [claveDireccion];
  const devolver = async (claves: string[]) => {
    for (const k of claves) await dep.almacen.liberar(k).catch(() => undefined);
  };

  try {
    let claveCorreo: string | null = null;
    if (v.datos.correo) {
      claveCorreo = await claveDelTope(sal, 'correo', correoParaElTope(v.datos.correo));
      if (!(await dep.almacen.reservar(claveCorreo, LIMITES.topePorCorreo, LIMITES.ventanaEnSegundos))) {
        await devolver(apartadas);
        return limite();
      }
      apartadas.push(claveCorreo);
    }

    const codigo = generarCodigo(ahora, dep.azar);
    // Primero al equipo: si eso falla, el reclamo NO se recibió, no se da ningún código y no se gasta ningún tope.
    const alEquipo = await dep.enviar(correoParaElEquipo(v.datos, codigo, ahora)).catch(() => false);
    if (!alEquipo) {
      await devolver(apartadas);
      return { ok: false, estado: 503, error: 'no-recibido' };
    }

    // La copia sólo sale si dejó correo. Si no salió, ese correo no recibió nada y no se le cuenta.
    let copia = false;
    if (claveCorreo) {
      copia = await dep.enviar(correoParaLaPersona(v.datos.correo, v.datos.idioma, codigo)).catch(() => false);
      if (!copia) await devolver([claveCorreo]);
    }
    return { ok: true, estado: 201, codigo, copiaEnviada: copia };
  } catch (error) {
    await devolver(apartadas);
    throw error;
  }
}

const limite = (): Resultado => ({ ok: false, estado: 429, error: 'limite', reintentarEnSegundos: LIMITES.ventanaEnSegundos });

// ─── Piezas que usa el punto del servidor ─────────────────────────────────────────────────────────────────────────

/** El envío real: el servicio de correo por HTTPS. La clave sale del entorno y no se imprime en ningún lado. */
export function enviarConResend(entorno: Entorno, pedir: typeof fetch): Enviar {
  const remitente = entorno.RECLAMOS_REMITENTE?.trim() || `Zymplo <${CORREO_DE_SOPORTE}>`;
  return async (c) => {
    const r = await pedir('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${entorno.RESEND_API_KEY ?? ''}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: remitente, to: [c.para], subject: c.asunto, text: c.texto, ...(c.responderA ? { reply_to: c.responderA } : {}) }),
    });
    return r.ok;
  };
}

/** La memoria de Cloudflare (`caches.default`). */
export interface MemoriaDeCache {
  match(pedido: Request): Promise<Response | undefined>;
  put(pedido: Request, respuesta: Response): Promise<void>;
}

/**
 * Los topes sobre la memoria de Cloudflare (`caches.default`). Lo que el entorno de Pages da de verdad, sin una clave nueva:
 *  - dentro de un mismo proceso es EXACTO: un solo turno a la vez por clave (los pedidos que llegan juntos hacen cola), así
 *    treinta pedidos simultáneos de una dirección no pasan el tope;
 *  - entre procesos y centros de datos es APROXIMADO: la memoria de Cloudflare es por centro de datos y no es atómica. Un contador
 *    exacto entre todos pide un Durable Object (un Worker aparte vinculado al proyecto) o Turnstile (claves nuevas): ver la PR.
 * La ventana corre desde el primer reclamo y NO se estira con los siguientes.
 */
export function almacenEnCache(cache: MemoriaDeCache, ahoraMs: () => number = Date.now): Almacen {
  const pedido = (clave: string) => new Request(`https://limite.reclamos.invalid/${clave}`);
  const turnos = new Map<string, Promise<unknown>>();

  /** Un solo turno a la vez por clave: lo que uno lee no lo escribe otro antes de que termine. */
  async function enTurno<T>(clave: string, hacer: () => Promise<T>): Promise<T> {
    const previo = turnos.get(clave) ?? Promise.resolve();
    const mio = previo.then(hacer, hacer);
    const cola = mio.then(
      () => undefined,
      () => undefined,
    );
    turnos.set(clave, cola);
    try {
      return await mio;
    } finally {
      if (turnos.get(clave) === cola) turnos.delete(clave);
    }
  }

  async function leer(clave: string): Promise<{ n: number; vence: number } | null> {
    const r = await cache.match(pedido(clave));
    if (!r) return null;
    const [n, vence] = (await r.text()).split(':').map(Number);
    if (!Number.isFinite(n) || !Number.isFinite(vence) || n <= 0 || vence <= ahoraMs()) return null;
    return { n, vence };
  }

  async function guardar(clave: string, n: number, vence: number): Promise<void> {
    const restante = Math.max(1, Math.ceil((vence - ahoraMs()) / 1000));
    await cache.put(pedido(clave), new Response(`${n}:${vence}`, { headers: { 'Cache-Control': `public, max-age=${restante}` } }));
  }

  return {
    reservar: (clave, tope, ttlEnSegundos) =>
      enTurno(clave, async () => {
        const actual = await leer(clave);
        const n = actual?.n ?? 0;
        if (n >= tope) return false;
        await guardar(clave, n + 1, actual?.vence ?? ahoraMs() + ttlEnSegundos * 1000);
        return true;
      }),
    liberar: (clave) =>
      enTurno(clave, async () => {
        const actual = await leer(clave);
        if (actual) await guardar(clave, actual.n - 1, actual.vence);
      }),
  };
}

/** Los topes en la memoria del proceso (exactos adentro de un mismo proceso), para las pruebas y para el desarrollo local. */
export function almacenEnMemoria(ahoraMs: () => number = Date.now): Almacen & { datos: Map<string, { n: number; vence: number }> } {
  const datos = new Map<string, { n: number; vence: number }>();
  return {
    datos,
    // Sin `await` entre mirar y contar: en un mismo proceso es atómico.
    async reservar(clave, tope, ttlEnSegundos) {
      const t = ahoraMs();
      if (datos.size > 5000) for (const [k, g] of datos) if (g.vence <= t) datos.delete(k);
      const actual = datos.get(clave);
      const vigente = actual && actual.vence > t ? actual : undefined;
      const n = vigente?.n ?? 0;
      if (n >= tope) return false;
      datos.set(clave, { n: n + 1, vence: vigente?.vence ?? t + ttlEnSegundos * 1000 });
      return true;
    },
    async liberar(clave) {
      const actual = datos.get(clave);
      if (!actual) return;
      if (actual.vence <= ahoraMs() || actual.n <= 1) datos.delete(clave);
      else datos.set(clave, { ...actual, n: actual.n - 1 });
    },
  };
}

export function azarDelSistema(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** La respuesta HTTP de un resultado. Nunca lleva textos técnicos ni la clave: sólo `ok`, el código y el motivo. */
export function aRespuesta(r: Resultado): Response {
  const cabeceras: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (r.ok) return new Response(JSON.stringify({ ok: true, codigo: r.codigo, copiaEnviada: r.copiaEnviada }), { status: r.estado, headers: cabeceras });
  if (r.error === 'datos') return new Response(JSON.stringify({ ok: false, error: 'datos', campos: r.campos }), { status: r.estado, headers: cabeceras });
  if (r.error === 'limite') return new Response(JSON.stringify({ ok: false, error: 'limite' }), { status: r.estado, headers: { ...cabeceras, 'Retry-After': String(r.reintentarEnSegundos) } });
  if (r.error === 'metodo') return new Response(JSON.stringify({ ok: false, error: 'metodo' }), { status: r.estado, headers: { ...cabeceras, Allow: 'POST' } });
  return new Response(JSON.stringify({ ok: false, error: r.error }), { status: r.estado, headers: cabeceras });
}
