/**
 * Libro de reclamos de Ecuador (EC-12 · #15841) · piezas que comparten las pruebas del servidor.
 *
 * Ningún correo real sale de acá: el servicio de correo es un doble (`enviar`). Las claves de estas pruebas son textos inventados.
 * Sin datos personales reales: nombres genéricos, correos de `example.com`, un documento con dígito verificador válido calculado acá.
 * Este archivo no tiene pruebas: lo importan `reclamos-ec.test.ts` y `reclamos-ec-abuso.test.ts`.
 */
import {
  almacenEnMemoria,
  azarDelSistema,
  type Correo,
  type Dependencias,
  type Solicitud,
} from '../src/lib/reclamos-ec';

/** Dígito verificador de una cédula, calculado aparte de `cedulaValida` (las dos se comparan). */
export function cedulaDe(nueve: string): string {
  const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  nueve.split('').forEach((c, i) => {
    const p = Number(c) * coef[i];
    suma += p > 9 ? p - 9 : p;
  });
  const dv = suma % 10 === 0 ? 0 : 10 - (suma % 10);
  return `${nueve}${dv}`;
}
export const CEDULA_DE_PRUEBA = cedulaDe('171003406');

export const AHORA = new Date('2026-12-23T18:00:00Z'); // 13:00 en Ecuador

export const reclamoBueno = (extra: Record<string, unknown> = {}) => ({
  nombre: 'Ana Prueba Ejemplo',
  empresa: false,
  ruc: '',
  documentoTipo: 'cedula',
  documento: CEDULA_DE_PRUEBA,
  contacto: '0990000000',
  correo: 'ana.prueba@example.com',
  fecha: '2026-12-20',
  motivo: 'El cobro del mes salió dos veces en mi tarjeta.',
  pedido: 'Que me devuelvan el cobro repetido.',
  idioma: 'es',
  confirmacion_interna: '',
  ...extra,
});

export const solicitud = (cuerpo: unknown, extra: Partial<Solicitud> = {}): Solicitud => ({
  metodo: 'POST',
  tipoDeContenido: 'application/json',
  cuerpo: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  largoDeclarado: null,
  ...extra,
});

/** Cede el turno al resto de las tareas pendientes: así los pedidos que se lanzan juntos de verdad se entrelazan. */
export const ceder = () => new Promise<void>((listo) => setImmediate(listo));

export interface Armado {
  dep: Dependencias;
  enviados: Correo[];
  almacen: ReturnType<typeof almacenEnMemoria>;
  /** El reloj de los topes (no el de los códigos): `avanzar(3601)` pasa una ventana entera. */
  reloj: { avanzar(segundos: number): void };
}

/**
 * Un servidor armado con dobles. `fallaAlEquipo` hace caer el primer correo (el del equipo) y `fallaALaPersona` el segundo (la copia).
 * Con `over.enviar` se cambia el servicio de correo entero.
 */
export function armar(over: Partial<Dependencias> = {}, fallaAlEquipo = false, fallaALaPersona = false): Armado {
  const enviados: Correo[] = [];
  let ms = AHORA.getTime();
  const almacen = almacenEnMemoria(() => ms);
  let n = 0;
  const dep: Dependencias = {
    entorno: { RESEND_API_KEY: 'clave-de-prueba' },
    enviar: async (c) => {
      enviados.push(c);
      n += 1;
      if (n === 1 && fallaAlEquipo) return false;
      if (n === 2 && fallaALaPersona) return false;
      return true;
    },
    almacen,
    ahora: () => AHORA,
    azar: azarDelSistema,
    direccion: '203.0.113.7',
    ...over,
  };
  return { dep, enviados, almacen, reloj: { avanzar: (s) => void (ms += s * 1000) } };
}
