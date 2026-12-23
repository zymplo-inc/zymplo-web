/**
 * Libro de reclamos de Ecuador · la lógica del servidor, sin nada de Cloudflare adentro para poder probarla.
 *
 * `functions/ec/api/reclamos.ts` la conecta con el entorno real (la clave del servicio de correo, la memoria de Cloudflare y
 * `fetch`); las pruebas la conectan con dobles. Ningún correo real sale de acá si no se le da un `enviar` real.
 *
 * Decisión D-EC12-1: cada reclamo llega al buzón de soporte y la persona recibe una copia con su código de seguimiento.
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

/** La memoria del tope por dirección: cuántos reclamos aceptó esa dirección en la ventana. */
export interface Almacen {
  leer(clave: string): Promise<number>;
  escribir(clave: string, valor: number, ttlEnSegundos: number): Promise<void>;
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

const SIN_CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const CORREO_VALIDO = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/** Cédula de Ecuador: 10 dígitos y el décimo es el dígito verificador (módulo 10). */
export function cedulaValida(texto: string): boolean {
  if (!/^\d{10}$/.test(texto)) return false;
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
/** Una línea: espacios repetidos y saltos pasan a un solo espacio. */
const unaLinea = (v: unknown): string => comoTexto(v).replace(/\s+/g, ' ');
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
  const motivo = comoTexto(c.motivo);
  const pedido = comoTexto(c.pedido);
  const idioma = (IDIOMAS as readonly string[]).includes(String(c.idioma)) ? (c.idioma as Idioma) : 'es';

  const pNombre = largo(nombre, LIMITES.nombre.min, LIMITES.nombre.max);
  if (pNombre) e.nombre = pNombre;
  else if (!/\p{L}/u.test(nombre)) e.nombre = 'invalido';

  if (empresa && !/^\d{13}$/.test(ruc)) e.ruc = ruc ? 'invalido' : 'requerido';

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

  if (!correo) e.correo = 'requerido';
  else if (correo.length > LIMITES.correo.max || !CORREO_VALIDO.test(correo)) e.correo = 'invalido';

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

/** Lo que recibe el equipo: todo el reclamo, con su código. La respuesta del correo va a la persona. */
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
    `Correo: ${d.correo}`,
    `Fecha del inconveniente: ${d.fecha}`,
    '',
    'Motivo:',
    d.motivo,
    '',
    'Pedido:',
    d.pedido,
  ];
  return { para: CORREO_DE_SOPORTE, asunto: `Reclamo Ecuador · ${codigo}`, texto: lineas.join('\n'), responderA: d.correo };
}

/** La copia de la persona: su código y lo que dejó. No repite el documento ni el teléfono: no hace falta. */
export function correoParaLaPersona(d: ReclamoLimpio, codigo: string): Correo {
  const t = CORREO_DE_LA_COPIA[d.idioma];
  const lineas = [
    lleno(t.saludo, { nombre: d.nombre }),
    '',
    t.constancia,
    '',
    `${t.codigo}: ${codigo}`,
    '',
    t.resumen,
    `${t.fecha}: ${d.fecha}`,
    `${t.motivo}: ${d.motivo}`,
    `${t.pedido}: ${d.pedido}`,
    '',
    t.siguiente,
    t.defensoria,
    '',
    t.firma,
  ];
  return { para: d.correo, asunto: lleno(t.asuntoCopia, { codigo }), texto: lineas.join('\n'), responderA: CORREO_DE_SOPORTE };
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

async function claveDeLaDireccion(direccion: string | null): Promise<string> {
  const base = new TextEncoder().encode(`reclamos-ec|${direccion ?? 'sin-direccion'}`);
  const hash = await crypto.subtle.digest('SHA-256', base);
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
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

  // El campo trampa: una persona no lo ve ni lo llena. Si trae algo, no se envía nada.
  if (comoTexto((crudo as Record<string, unknown>).confirmacion_interna) !== '') return { ok: false, estado: 400, error: 'rechazado' };

  const ahora = dep.ahora();
  const v = validarReclamo(crudo, hoyEnEcuador(ahora));
  if ('campos' in v) return { ok: false, estado: 400, error: 'datos', campos: v.campos };

  // Sin la clave del servicio de correo no se puede recibir el reclamo: se dice, sin inventar un código.
  if (!dep.entorno.RESEND_API_KEY) return { ok: false, estado: 503, error: 'no-recibido' };

  // El tope por dirección: sólo cuentan los reclamos que llegan a enviarse.
  const clave = await claveDeLaDireccion(dep.direccion);
  const usados = await dep.almacen.leer(clave);
  if (usados >= LIMITES.topePorDireccion) return { ok: false, estado: 429, error: 'limite', reintentarEnSegundos: LIMITES.ventanaEnSegundos };
  await dep.almacen.escribir(clave, usados + 1, LIMITES.ventanaEnSegundos);

  const codigo = generarCodigo(ahora, dep.azar);
  // Primero al equipo: si eso falla, el reclamo NO se recibió y no se da ningún código.
  const alEquipo = await dep.enviar(correoParaElEquipo(v.datos, codigo, ahora)).catch(() => false);
  if (!alEquipo) return { ok: false, estado: 503, error: 'no-recibido' };
  const copia = await dep.enviar(correoParaLaPersona(v.datos, codigo)).catch(() => false);
  return { ok: true, estado: 201, codigo, copiaEnviada: copia };
}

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

/** La memoria de Cloudflare (`caches.default`) como contador por dirección. Es por centro de datos: un tope aproximado, no exacto. */
export interface MemoriaDeCache {
  match(pedido: Request): Promise<Response | undefined>;
  put(pedido: Request, respuesta: Response): Promise<void>;
}
export function almacenEnCache(cache: MemoriaDeCache): Almacen {
  const pedido = (clave: string) => new Request(`https://limite.reclamos.invalid/${clave}`);
  return {
    async leer(clave) {
      const r = await cache.match(pedido(clave));
      const n = r ? Number.parseInt(await r.text(), 10) : 0;
      return Number.isFinite(n) && n > 0 ? n : 0;
    },
    async escribir(clave, valor, ttl) {
      await cache.put(pedido(clave), new Response(String(valor), { headers: { 'Cache-Control': `public, max-age=${ttl}` } }));
    },
  };
}

/** Un contador en memoria, para las pruebas y para el desarrollo local. */
export function almacenEnMemoria(): Almacen & { datos: Map<string, number> } {
  const datos = new Map<string, number>();
  return {
    datos,
    async leer(clave) {
      return datos.get(clave) ?? 0;
    },
    async escribir(clave, valor) {
      datos.set(clave, valor);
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
