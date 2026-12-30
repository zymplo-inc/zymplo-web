/**
 * El guion que `superponer-web-nueva.ts` pone al principio del <head> de cada página de la web nueva.
 *
 * Hace dos cosas, las dos sólo en dominios de país y sólo cuando la persona toca algo. Todo con try/catch: si falla, la página sigue.
 *
 * 1. País. En los países de vos (`PAISES_DE_VOS`: ar, py, uy) el dominio manda en cada carga sobre lo guardado: `py.zymplo.com` es
 *    Paraguay siempre, también si la persona había elegido otro país. Si el navegador no deja guardar, el país del dominio queda en un
 *    almacén en memoria para que ni la zona horaria ni el idioma del equipo lo cambien. En los demás países:
 *    la web nueva decide el país en el navegador (lo guardado, la zona horaria, el idioma del equipo). En un subdominio de
 *    país (`mx.zymplo.com`) o en un dominio de país (`zymplo.com.br`) eso no alcanza: quien abre el de México desde otro
 *    país tiene que ver México. Si el navegador todavía no tiene un país guardado para ese dominio, guarda el del dominio. Lo que
 *    la persona elija después en el selector queda guardado igual y manda.
 *
 * 2. Español en Brasil y Estados Unidos. Ahí la página SIN prefijo no es la española (`br.zymplo.com/` está en portugués,
 *    `us.zymplo.com/` en inglés) y el español vive en `/es/…` del mismo anfitrión. Pero el export de la web nueva está armado para
 *    el dominio principal, donde «sin prefijo» ES el español: el control de idioma y todos los enlaces internos de una página en
 *    español apuntan a `/zymplo/`, `/zybiz/`… sin prefijo. En `br.` eso es la página en portugués y en `us.` la inglesa; «Español»
 *    no hacía nada. Los enlaces de la web nueva son `<a>` comunes (sin `next/link` ni `router.push`: se midió en sus trozos de
 *    JavaScript), así que alcanza con corregir el `href` del enlace tocado en fase de captura, ANTES de la acción por defecto:
 *      - el navegador sigue su propio camino (clic, Ctrl/Cmd, clic del medio, tocar en el teléfono, «copiar dirección del enlace»);
 *      - los manejadores de la web siguen corriendo (guardar `zymplo-lang`, analítica, cerrar el menú, conservar `?necesidad=`);
 *      - no hay `location.replace` ni `location.assign` ni ninguna redirección: sólo se navega si la persona toca, y al
 *        dominio principal ni a los demás países los toca (el guion sólo actúa en `br.`, `us.` y `zymplo.com.br`).
 *    Qué corrige (`IDIOMA_DEL_PAIS`: br → pt, us → en, de `countries.ts`):
 *      - En cualquier página del anfitrión, el control «Español» (`<a hreflang="es">` con la ruta sin prefijo) → `/es/<misma página>`.
 *      - Dentro de `/es/…`, todo enlace a una de las 6 rutas sin prefijo (`/`, `/zymplo/`, `/zybiz/`, `/zychat/`, `/zycall/`,
 *        `/zymap/`, con su `#ancla` o `?consulta`) → la misma ruta bajo `/es/`: logo, menú, tarjetas de producto y pie se quedan en español.
 *      - Dentro de `/es/…`, el control del idioma propio del país vuelve a su página sin prefijo (`br`: «Português» `/pt/x/` → `/x/`;
 *        `us`: «English» `/en/x/` → `/x/`); el otro idioma (`br`: `/en/x/`, `us`: `/pt/x/`) queda como está.
 *    Límite: lo corrige el guion al tocar. Los `href` que ve alguien que no ejecuta JavaScript (un buscador sin render) dentro de
 *    una página `/es/…` de `br.` o `us.` siguen siendo los del export (sin prefijo).
 *    Portugal (`pt.zymplo.com`) queda afuera: su carpeta es el portugués del dominio principal.
 *
 * En `zymplo.com` y en cualquier otro dominio no hace nada.
 *
 * Los países de los subdominios y el idioma de cada uno salen de `src/data/countries.ts`: no hay una segunda lista.
 */
import { COUNTRY_SLUGS, getCountry } from '../src/data/countries';
import { PAISES_DE_VOS } from './voseo-de-las-paginas';

/** Va dentro del guion: el candado la busca para saber que la página lo lleva. `-2`: desde el 21-dic suma «Español» en br. y us.; `-3`: el dominio de un país de vos manda. */
export const MARCA_DEL_GUION = 'zy-anfitrion-3';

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

/** Las 6 rutas de la web nueva (la portada es la ruta vacía). */
export const RUTAS_DE_LA_WEB = ['zymplo', 'zybiz', 'zychat', 'zycall', 'zymap'] as const;

/**
 * Los países cuya página SIN prefijo no está en español, con su idioma (`locale` de countries.ts): br → pt, us → en.
 * Portugal (pt-PT) no entra: no tiene carpeta propia (es el portugués del dominio principal).
 */
export const IDIOMA_DEL_PAIS: Record<string, 'pt' | 'en'> = {};
for (const slug of COUNTRY_SLUGS) {
  if (slug === 'pt') continue;
  const idioma = getCountry(slug)!.locale.slice(0, 2);
  if (idioma === 'pt' || idioma === 'en') IDIOMA_DEL_PAIS[slug] = idioma;
}

export const GUION_DEL_ANFITRION = [
  `/*${MARCA_DEL_GUION}*/(function(){try{`,
  'var h=location.hostname.replace(/^www\\./,"");',
  `var m=/^(${COUNTRY_SLUGS.join('|')})\\.zymplo\\.com$/.exec(h);`,
  `var c=m?m[1]:${JSON.stringify(DOMINIOS_DE_PAIS)}[h];if(!c)return;`,
  `var k="${CLAVE_DEL_PAIS}";`,
  `if(${JSON.stringify(PAISES_DE_VOS)}.indexOf(c)==-1){try{var s=window.localStorage;if(!s.getItem(k))s.setItem(k,c)}catch(e){}}`,
  // País de vos: el dominio pisa lo guardado. Si no queda escrito (navegador que no deja), un almacén en memoria que lo dice.
  'else{var g=false;try{window.localStorage.setItem(k,c);g=window.localStorage.getItem(k)===c}catch(e){}',
  'if(!g)try{var q={};q[k]=c;Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:function(x){return q.hasOwnProperty(x)?q[x]:null},',
  'setItem:function(x,v){q[x]=String(v)},removeItem:function(x){delete q[x]}}})}catch(e){}}',
  // El idioma del país (br: pt, us: en). Sin él (todos los demás países) no se instala nada más.
  `var o=${JSON.stringify(IDIOMA_DEL_PAIS)}[c];if(!o)return;`,
  `var R="${RUTAS_DE_LA_WEB.join('|')}";`,
  // La ruta sin prefijo (`/`, `/zybiz/`, con `?consulta` o `#ancla`) y la de un idioma con prefijo (`/pt/`, `/en/zybiz/`).
  'var P=new RegExp("^\\\\/((?:"+R+"|rubros\\\\/[a-z0-9-]+)\\\\/)?([?#].*)?$"),Q=new RegExp("^\\\\/(pt|en)\\\\/((?:"+R+")\\\\/)?([?#].*)?$");',
  'var f=function(v){try{',
  'var t=v.target,a=t&&t.closest?t.closest("a[href]"):null;if(!a)return;',
  // Una sola regla por tipo de enlace, que depende SÓLO del atributo `hreflang` y del `href` original, nunca del `href` ya corregido: el mismo
  // gesto dispara varios eventos seguidos (pointerdown y después click) y aplicar la corrección dos veces no puede cambiar el resultado
  // (si «Português» pasara de `/pt/x/` a `/x/` y el evento siguiente lo tomara por un enlace de navegación, volvería a `/es/x/`).
  'var d=a.getAttribute("href"),x,n=null,l=a.getAttribute("hreflang"),z=/^\\/es(\\/|$)/.test(location.pathname);',
  'if(l){if(l==="es"){if(x=P.exec(d))n="/es/"+(x[1]||"")+(x[2]||"")}else if(z&&(x=Q.exec(d))&&x[1]===o)n="/"+(x[2]||"")+(x[3]||"")}',
  'else if(z&&(x=P.exec(d)))n="/es/"+(x[1]||"")+(x[2]||"");',
  'if(n!==null&&n!==d)a.setAttribute("href",n)',
  '}catch(e){}};',
  '["pointerdown","touchstart","click","auxclick","contextmenu"].forEach(function(t){document.addEventListener(t,f,true)})',
  '}catch(e){}})()',
].join('');
