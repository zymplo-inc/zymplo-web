/**
 * El guion que `superponer-web-nueva.ts` pone en el <head> de cada página de la web nueva, justo después del guion del anfitrión,
 * para sumar «Libro de reclamos» al pie cuando el país es Ecuador (frente EC-12, #15841).
 *
 * Por qué un guion y no el pie mismo: el pie de la web nueva sale del export estático que vive en `web-nueva/` y se reemplaza entero
 * cuando cambia su código fuente, que no está en este repositorio. Tocar los HTML y las cargas de React del export a mano es lo que
 * `superponer-web-nueva.ts` se cuida de no hacer (ver «La trampa de React»). Hasta que el pie del código fuente traiga el enlace,
 * este guion lo suma en el navegador. Cuando lo traiga, se borra este archivo y su paso en `superponer-web-nueva.ts`.
 *
 * Qué hace, todo con try/catch (si falla, la página sigue igual):
 *   - Sólo si el país es Ecuador: lo guardado por la web (`zymplo-pais`) y, si no hay nada guardado, lo que dejó el guion del <head> de la
 *     web nueva en `<html data-pais>`. Cualquier otro país: no pone nada y, si había puesto el enlace, lo saca (cambio de país en el selector).
 *   - Lo pone DESPUÉS de que React hidrató la lista del pie (`<html data-pais-listo>` y las marcas internas de React en la lista): un nodo
 *     extra antes de hidratar haría que React rehaga el pie. Mientras no esté listo, mira cada medio segundo (hasta 30 segundos).
 *   - El enlace va en el bloque «Ayuda e información», copiando el elemento del correo de soporte (misma tipografía, mismo subrayado),
 *     en el idioma de la página (`<html lang>`: es, pt o en) y a la página de reclamos de ese idioma. Se abre en la misma pestaña.
 *   - No navega ni redirige nunca: sólo suma o saca un elemento de la lista.
 */
import { ENLACE_DEL_PIE } from '../src/data/reclamos-ec';

/** Va dentro del guion: el candado la busca para saber que la página lo lleva. */
export const MARCA_DEL_GUION_DE_RECLAMOS = 'zy-reclamos-ec-1';

/** El atributo con el que se reconoce el elemento que suma el guion. */
export const ATRIBUTO_DEL_ENLACE = 'data-reclamos-ec';

const textos = Object.fromEntries(Object.entries(ENLACE_DEL_PIE).map(([idioma, e]) => [idioma, [e.texto, e.href]]));

export const GUION_DE_RECLAMOS = [
  `/*${MARCA_DEL_GUION_DE_RECLAMOS}*/(function(){try{`,
  `var d=document.documentElement,A="${ATRIBUTO_DEL_ENLACE}",E=${JSON.stringify(textos)},n=0;`,
  // El país: lo que la web guardó; si no hay nada, lo que dejó el guion del <head> de la web nueva.
  'function p(){var c="";try{c=(window.localStorage.getItem("zymplo-pais")||"").toLowerCase()}catch(e){}return c||d.getAttribute("data-pais")||""}',
  // ¿React ya hidrató esta lista? (sus marcas internas están en el nodo)
  'function h(u){for(var k in u)if(k.indexOf("__reactFiber")===0||k.indexOf("__reactProps")===0)return 1;return 0}',
  'function f(){try{',
  'var u=document.querySelector(\'footer [data-footer="help"] ul\'),y=document.querySelector("["+A+"]");',
  'if(p()!=="ec"){if(y&&y.parentNode)y.parentNode.removeChild(y);return}',
  'if(y)return;',
  'if(!u||!d.hasAttribute("data-pais-listo")||!h(u)){if(n++<60)setTimeout(f,500);return}',
  'var e=E[(d.lang||"es").slice(0,2)]||E.es,m=u.querySelector(\'a[href^="mailto:"]\'),i=m&&m.parentNode;if(!i)return;',
  'var c=i.cloneNode(true),a=c.querySelector("a"),s=a&&a.querySelectorAll("span");if(!a||!s||!s.length)return;',
  'a.setAttribute("href",e[1]);a.removeAttribute("target");a.removeAttribute("rel");',
  's[0].removeAttribute("data-por-pais");s[0].textContent=e[0];for(var j=1;j<s.length;j++)if(s[j].parentNode)s[j].parentNode.removeChild(s[j]);',
  'c.setAttribute(A,"");u.appendChild(c)',
  '}catch(x){}}',
  'function g(){n=0;f()}',
  'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",g);else g();',
  // El selector de país cambia el país sin recargar: se vuelve a mirar después de cada toque y cuando cambian los atributos de <html>.
  'document.addEventListener("click",function(){setTimeout(g,400)},true);',
  'if(window.MutationObserver)new MutationObserver(g).observe(d,{attributes:true,attributeFilter:["data-pais","data-pais-listo","lang"]})',
  '}catch(e){}})()',
].join('');
