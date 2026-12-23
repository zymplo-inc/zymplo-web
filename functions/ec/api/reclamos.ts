/**
 * Libro de reclamos de Ecuador · el punto del servidor (Cloudflare Pages Function).
 *
 * Ruta: `POST /ec/api/reclamos`. Valida, genera el código de seguimiento, manda el reclamo a soporte y la copia a la persona.
 * Toda la lógica está en `src/lib/reclamos-ec.ts` (probada con dobles); este archivo sólo la conecta con el entorno real.
 *
 * La clave del servicio de correo (`RESEND_API_KEY`) se lee del entorno de Pages. Este archivo NO la define, NO la imprime y
 * NO la devuelve nunca. Si falta, el servidor contesta «no pudo recibir el reclamo» y la página dice cómo hacerlo por correo.
 */
import {
  almacenEnCache,
  almacenEnMemoria,
  aRespuesta,
  azarDelSistema,
  enviarConResend,
  procesarReclamo,
  type Almacen,
  type Entorno,
  type MemoriaDeCache,
} from '../../../src/lib/reclamos-ec';
import { LIMITES } from '../../../src/data/reclamos-ec';

interface Contexto {
  request: Request;
  env: Entorno;
}

/**
 * Sin una memoria de Cloudflare (desarrollo local) el tope se lleva en este proceso. Con ella, UN solo almacén por proceso (no uno por
 * pedido): su cola de turnos es lo que hace que los pedidos que llegan juntos no se cuelen todos por el mismo contador.
 */
const enMemoria = almacenEnMemoria();
let delCache: { cache: MemoriaDeCache; almacen: Almacen } | undefined;
function elAlmacen(): Almacen {
  const global = globalThis as unknown as { caches?: { default?: MemoriaDeCache } };
  const cache = global.caches?.default;
  if (!cache) return enMemoria;
  if (delCache?.cache !== cache) delCache = { cache, almacen: almacenEnCache(cache) };
  return delCache.almacen;
}

/** Lee el cuerpo sin pasar de `maximo` bytes; devuelve null si lo pasa. */
async function leerCuerpo(pedido: Request, maximo: number): Promise<string | null> {
  if (!pedido.body) return '';
  const lector = pedido.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > maximo) {
      await lector.cancel();
      return null;
    }
    trozos.push(value);
  }
  const todo = new Uint8Array(total);
  let desde = 0;
  for (const t of trozos) {
    todo.set(t, desde);
    desde += t.byteLength;
  }
  return new TextDecoder().decode(todo);
}

export async function onRequest({ request, env }: Contexto): Promise<Response> {
  try {
    const declarado = Number.parseInt(request.headers.get('content-length') ?? '', 10);
    const cuerpo = request.method === 'POST' ? await leerCuerpo(request, LIMITES.cuerpoEnBytes) : '';
    const resultado = await procesarReclamo(
      {
        metodo: request.method,
        tipoDeContenido: request.headers.get('content-type'),
        cuerpo,
        largoDeclarado: Number.isFinite(declarado) ? declarado : null,
      },
      {
        entorno: env,
        enviar: enviarConResend(env, fetch),
        almacen: elAlmacen(),
        ahora: () => new Date(),
        azar: azarDelSistema,
        direccion: request.headers.get('CF-Connecting-IP'),
      },
    );
    return aRespuesta(resultado);
  } catch {
    // Sin detalles técnicos hacia afuera: la página sólo sabe que no se pudo recibir.
    return aRespuesta({ ok: false, estado: 503, error: 'no-recibido' });
  }
}
