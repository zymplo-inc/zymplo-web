/**
 * El guion que `superponer-web-nueva.ts` pone al principio del <head> de cada página de la web nueva.
 *
 * La web nueva decide el país en el navegador (lo guardado, la zona horaria, el idioma del equipo). En un subdominio de
 * país (`mx.zymplo.com`) o en un dominio de país (`zymplo.com.br`) eso no alcanza: quien abre el de México desde otro
 * país tiene que ver México. Este guion corre antes que el de la web y hace una sola cosa, sólo en esos dominios: si el
 * navegador todavía no tiene un país guardado para ese dominio, guarda el del dominio. Lo que la persona elija después
 * en el selector queda guardado igual y manda.
 *
 * No cambia de dirección. El idioma de cada país lo pone `superponer-web-nueva.ts` en la página misma: la portada de
 * Brasil ya sale en portugués en `/` y la de Estados Unidos en inglés, así que nadie tiene que ser llevado a `/pt/` o
 * a `/en/`. Un dominio de país muestra lo suyo en su propia dirección, nunca en una carpeta.
 * En `zymplo.com` y en cualquier otro dominio no hace nada. Todo con try/catch: si falla, la página sigue.
 *
 * Los países de los subdominios salen de `src/data/countries.ts`: no hay una segunda lista.
 */
import { COUNTRY_SLUGS } from '../src/data/countries';

/** Va dentro del guion: el candado la busca para saber que la página lo lleva. */
export const MARCA_DEL_GUION = 'zy-anfitrion-1';

/** La clave donde la web nueva guarda el país (`CLAVE_PAIS` en su `lib/pais/detectar.ts`). */
export const CLAVE_DEL_PAIS = 'zymplo-pais';

/** Dominios de país que muestran esta misma web (sin `www.`). Sumar uno acá no lo publica: sólo le dice su país. */
export const DOMINIOS_DE_PAIS: Record<string, string> = {
  'zymplo.com.br': 'br',
  'zymplo.com.py': 'py',
  'zymplo.es': 'es',
  'zymplo.mx': 'mx',
  'zymplo.co': 'co',
};
for (const pais of Object.values(DOMINIOS_DE_PAIS)) {
  if (!(COUNTRY_SLUGS as readonly string[]).includes(pais)) throw new Error(`web-nueva-anfitrion: «${pais}» no es un país de countries.ts`);
}

export const GUION_DEL_ANFITRION = [
  `/*${MARCA_DEL_GUION}*/(function(){try{`,
  'var h=location.hostname.replace(/^www\\./,"");',
  `var m=/^(${COUNTRY_SLUGS.join('|')})\\.zymplo\\.com$/.exec(h);`,
  `var c=m?m[1]:${JSON.stringify(DOMINIOS_DE_PAIS)}[h];if(!c)return;`,
  `var s=window.localStorage;if(!s.getItem("${CLAVE_DEL_PAIS}"))s.setItem("${CLAVE_DEL_PAIS}",c)`,
  '}catch(e){}})()',
].join('');
