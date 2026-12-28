/**
 * El export de `web-nueva/` es uno solo y sale en «tú»: antes de ejecutar JavaScript, Argentina, Paraguay y Uruguay
 * leerían «tú» en la descripción de ZyBiz y de Zymplo y en el `slogan` de los datos estructurados. `superponer-web-nueva.ts`
 * escribe ahí el voseo y `check-web-nueva.ts` lo exige. El texto visible de la página no se toca acá (lo cambia React al
 * cargar; cambiarlo en el HTML rompería la hidratación).
 */
import ESLOGAN from '../src/data/eslogan.json';

export const PAISES_DE_VOS = ['ar', 'py', 'uy'];

/** Por ruta de página en castellano: la descripción que trae el export → la misma en voseo. */
export const DESCRIPCION_EN_VOSEO: Record<string, [string, string]> = {
  'zymplo/': [
    'Agenda, gastos y recibos, con funciones disponibles por WhatsApp y en la app. Revisa qué puedes hacer en cada canal.',
    'Agenda, gastos y recibos, con funciones disponibles por WhatsApp y en la app. Revisá qué podés hacer en cada canal.',
  ],
  'zybiz/': [
    'Organiza los procesos de tu negocio con los módulos que necesitas.',
    'Organizá los procesos de tu negocio con los módulos que necesitás.',
  ],
};

/** El `slogan` de los datos estructurados, escrito como va en cada lugar: la etiqueta, el `.txt` y la carga dentro del HTML. */
export function formasDelSlogan(texto: string): string[] {
  const suelto = `"slogan":${JSON.stringify(texto)}`;
  const enCarga = JSON.stringify(suelto).slice(1, -1);
  return [suelto, enCarga, JSON.stringify(enCarga).slice(1, -1)];
}

export const SLOGAN_DE_TU = formasDelSlogan(ESLOGAN.es);
export const SLOGAN_DE_VOS = formasDelSlogan(ESLOGAN.es_voseo);
