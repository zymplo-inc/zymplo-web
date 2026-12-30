/**
 * Lo que tiene que decir y abrir el botón de cabecera de cada página de producto. Escrito acá, aparte del paso que lo cambia:
 * si el paso cambia un texto o saca un producto, las pruebas lo ven.
 */
import assert from 'node:assert/strict';

export const PRODUCTOS = ['zybiz', 'zychat', 'zycall', 'zymap'] as const;
export const BOTON = { es: 'Hablar por\u00a0WhatsApp', pt: 'Conversar pelo\u00a0WhatsApp', en: 'Chat on\u00a0WhatsApp' } as const;

/** Las frases con las que el asistente reconoce de qué producto viene quien escribe. Se comparan enteras. */
export const FRASES = {
  zybiz: {
    es: 'Hola, quiero ver ZyBiz para mi negocio',
    pt: 'Oi, quero ver o ZyBiz para o meu negócio',
    en: 'Hi, I want to see ZyBiz for my business',
  },
  zychat: {
    es: 'Hola, quiero ordenar los mensajes de mi negocio',
    pt: 'Oi, quero organizar as mensagens do meu negócio',
    en: 'Hi, I want to organize my business messages',
  },
  zycall: {
    es: 'Hola, quiero atender mejor las llamadas de mi negocio',
    pt: 'Oi, quero atender melhor as ligações do meu negócio',
    en: 'Hi, I want to handle my business calls better',
  },
  zymap: {
    es: 'Hola, quiero ver mis vehículos en el mapa',
    pt: 'Oi, quero ver meus veículos no mapa',
    en: 'Hi, I want to see my vehicles on the map',
  },
} as const;

/** El mensaje que un enlace deja escrito en WhatsApp; vacío si no es un enlace de WhatsApp con mensaje. */
export function mensajeDe(href: string): string {
  const url = new URL(href);
  return url.protocol === 'https:' && url.hostname === 'wa.me' ? (url.searchParams.get('text') ?? '') : '';
}

export function revisarPagina(html: string, idioma: keyof typeof BOTON, producto: (typeof PRODUCTOS)[number]) {
  assert.doesNotMatch(html, /data-entrar|quiero%20entrar|quero%20entrar|to%20sign%20in/);
  const botones = [...html.matchAll(/<a href="([^"]*)" data-consulta-producto=""[^>]*>([^<]*)<span/g)];
  assert.equal(botones.length, 1, 'el botón de producto está una vez');
  const [, href, texto] = botones[0];
  assert.equal(texto, BOTON[idioma]);
  assert.equal(href, /<a href="([^"]+)" data-empezar=""/.exec(html)![1], 'abre la misma consulta que «Consultar por…»');
  assert.equal(mensajeDe(href), FRASES[producto][idioma]);
}
