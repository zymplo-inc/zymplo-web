/*
 * El tema de la página: «Sistema · Claro · Oscuro» (es), «Sistema · Claro · Escuro» (pt), «System · Light · Dark» (en).
 *
 * La elección se guarda en el navegador con la clave `zymplo-theme` (`system`, `light` o `dark`). Es la MISMA clave y la MISMA marca
 * (`<html data-theme="dark">`) que usa la web nueva armada con Next en este dominio (`lib/tema.ts` de ese código): quien elige en una
 * página encuentra lo mismo en la siguiente, la dibuje el build que la dibuje. Un valor viejo `light`/`dark` guardado por el botón
 * binario anterior sigue valiendo tal cual; sin valor guardado manda el sistema.
 *
 * `GUION_TEMA` va en el <head>, antes del primer pintado, para que quien lee de noche no vea nunca una página clara primero. Mientras
 * la elección es `system` sigue al sistema (prefers-color-scheme) y, si el sistema cambia con la página abierta, lo sigue. Mantiene
 * dos pestañas en sintonía (evento `storage`) y pinta la barra del navegador (theme-color).
 */
export const CLAVE_TEMA = 'zymplo-theme';
export type ModoDeTema = 'system' | 'light' | 'dark';
export type IdiomaDelTema = 'es' | 'pt' | 'en';

/** Barra del navegador: la clara es el turquesa macizo de la web, la oscura es el fondo del tema oscuro. */
export const BARRA_CLARA = '#0F766E';
export const BARRA_OSCURA = '#0F0F0F';

export const GUION_TEMA = `(function(){var K=${JSON.stringify(CLAVE_TEMA)},d=document.documentElement,q=matchMedia('(prefers-color-scheme: dark)');function a(){var o=false;try{var m=localStorage.getItem(K);o=m==='dark'||(m!=='light'&&q.matches)}catch(e){o=q.matches}if(o)d.setAttribute('data-theme','dark');else d.removeAttribute('data-theme');d.style.colorScheme=o?'dark':'light';var c=document.querySelectorAll('meta[name=theme-color]');for(var i=0;i<c.length;i++)c[i].setAttribute('content',o?${JSON.stringify(BARRA_OSCURA)}:${JSON.stringify(BARRA_CLARA)})}a();try{q.addEventListener('change',a)}catch(e){}addEventListener('storage',function(e){if(e.key===K)a()});addEventListener('DOMContentLoaded',a)})()`;

export const TEXTOS_DEL_TEMA: Record<IdiomaDelTema, { tema: string; system: string; light: string; dark: string }> = {
  es: { tema: 'Tema', system: 'Sistema', light: 'Claro', dark: 'Oscuro' },
  pt: { tema: 'Tema', system: 'Sistema', light: 'Claro', dark: 'Escuro' },
  en: { tema: 'Theme', system: 'System', light: 'Light', dark: 'Dark' },
};

export function leerModo(): ModoDeTema {
  try {
    const v = window.localStorage.getItem(CLAVE_TEMA);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

/** Guarda la elección y pone la página en ese tema al instante (lo mismo que hace `GUION_TEMA` al cargar). */
export function elegirModo(modo: ModoDeTema) {
  try {
    window.localStorage.setItem(CLAVE_TEMA, modo);
  } catch {}
  const d = document.documentElement;
  const oscuro = modo === 'dark' || (modo === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (oscuro) d.setAttribute('data-theme', 'dark');
  else d.removeAttribute('data-theme');
  d.style.colorScheme = oscuro ? 'dark' : 'light';
  for (const m of document.querySelectorAll('meta[name=theme-color]')) m.setAttribute('content', oscuro ? BARRA_OSCURA : BARRA_CLARA);
}
