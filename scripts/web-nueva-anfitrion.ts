/**
 * El guion que `superponer-web-nueva.ts` pone al principio del <head> de cada página de la web nueva.
 *
 * La web nueva decide el país en el navegador (lo guardado, la zona horaria, el idioma del equipo). En un subdominio de
 * país (`mx.zymplo.com`) o en un dominio de país (`zymplo.com.br`) eso no alcanza: quien abre el de México desde otro
 * país tiene que ver México. Este guion corre antes que el de la web y hace dos cosas, sólo en esos dominios:
 *   1. Si el navegador todavía no tiene un país guardado para ese dominio, guarda el del dominio. Lo que la persona
 *      elija después en el selector queda guardado igual y manda.
 *   2. En los países que no hablan español (Brasil, Portugal, Estados Unidos), si la persona ENTRA por la portada `/` y
 *      nunca eligió idioma, la lleva a la portada en su idioma (`/pt/`, `/en/`). No lo hace si viene de otra página del
 *      mismo sitio (eligió «Español») ni si ya eligió idioma alguna vez.
 * En `zymplo.com` y en cualquier otro dominio no hace nada. Todo con try/catch: si falla, la página sigue.
 *
 * Los países de los subdominios y su idioma salen de `src/data/countries.ts`: no hay una segunda lista.
 */
import { COUNTRY_SLUGS, getCountry } from '../src/data/countries';

/** Va dentro del guion: el candado la busca para saber que la página lo lleva. */
export const MARCA_DEL_GUION = 'zy-anfitrion-1';

/** La clave donde la web nueva guarda el país (`CLAVE_PAIS` en su `lib/pais/detectar.ts`) y la del idioma elegido. */
export const CLAVE_DEL_PAIS = 'zymplo-pais';
export const CLAVE_DEL_IDIOMA = 'zymplo-lang';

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

/** País → idioma de entrada, sólo para los que no entran en español. */
export const IDIOMA_DE_ENTRADA: Record<string, 'pt' | 'en'> = {};
for (const s of COUNTRY_SLUGS) {
  const idioma = getCountry(s)!.locale.slice(0, 2);
  if (idioma === 'pt' || idioma === 'en') IDIOMA_DE_ENTRADA[s] = idioma;
}

export const GUION_DEL_ANFITRION = [
  `/*${MARCA_DEL_GUION}*/(function(){try{`,
  'var h=location.hostname.replace(/^www\\./,"");',
  `var m=/^(${COUNTRY_SLUGS.join('|')})\\.zymplo\\.com$/.exec(h);`,
  `var c=m?m[1]:${JSON.stringify(DOMINIOS_DE_PAIS)}[h];if(!c)return;`,
  'var s=null,g=null,r="";',
  `try{s=window.localStorage;if(!s.getItem("${CLAVE_DEL_PAIS}"))s.setItem("${CLAVE_DEL_PAIS}",c)}catch(e){}`,
  `var L=${JSON.stringify(IDIOMA_DE_ENTRADA)}[c];if(!L||location.pathname!=="/")return;`,
  `try{g=s&&s.getItem("${CLAVE_DEL_IDIOMA}")}catch(e){}if(g)return;`,
  'try{r=document.referrer||""}catch(e){}if(r.indexOf(location.origin+"/")===0)return;',
  'location.replace("/"+L+"/"+location.search+location.hash)',
  '}catch(e){}})()',
].join('');
