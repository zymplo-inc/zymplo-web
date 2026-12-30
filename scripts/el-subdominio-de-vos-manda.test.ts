/**
 * En Argentina, Paraguay y Uruguay el dominio del país manda: otro país guardado en el navegador, o un navegador que no deja
 * guardar, no puede pasar la página a tú. Se EJECUTAN, en el orden en que van en el <head>, el guion del anfitrión y el guion
 * de país de la web nueva ya exportada, contra un navegador de mentira.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { GUION_DEL_ANFITRION } from './web-nueva-anfitrion';

const PORTADA = readFileSync(join(process.cwd(), 'web-nueva', 'voseo', 'es', 'index.html'), 'utf8');
const GUION_DE_PAIS = [...PORTADA.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.startsWith('(function(){try{var d=document.documentElement') && s.includes('"zymplo-pais"'));

/** `guardado`: lo que había en el navegador. `bloqueado`: tocar `localStorage` tira error. El equipo está en São Paulo. */
function entrar(host: string, guardado: string | null, bloqueado = false) {
  const datos = new Map<string, string>(guardado ? [['zymplo-pais', guardado]] : []);
  const atributos = new Map<string, string>();
  const window: Record<string, unknown> = {};
  const almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
  const contexto: Record<string, unknown> = {
    window,
    location: { hostname: host, pathname: '/', search: '' },
    navigator: { languages: ['pt-BR'] },
    URLSearchParams,
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: 'America/Sao_Paulo' }) }) },
    setTimeout: () => 0,
    document: {
      addEventListener: () => undefined,
      documentElement: { lang: 'es', setAttribute: (n: string, v: string) => void atributos.set(n, v), hasAttribute: (n: string) => atributos.has(n) },
    },
  };
  const leer = bloqueado
    ? () => {
        throw new Error('SecurityError');
      }
    : () => almacen;
  Object.defineProperty(window, 'localStorage', { configurable: true, get: leer });
  // En el navegador `localStorage` a secas es la propiedad de `window`: se sigue a la que haya en cada momento.
  Object.defineProperty(contexto, 'localStorage', { get: () => window.localStorage });
  runInNewContext(GUION_DEL_ANFITRION, contexto);
  runInNewContext(GUION_DE_PAIS!, contexto);
  return atributos.get('data-pais');
}

const DE_VOS: [string, string][] = [['py.zymplo.com', 'py'], ['zymplo.com.py', 'py'], ['www.zymplo.com.py', 'py'], ['ar.zymplo.com', 'ar'], ['uy.zymplo.com', 'uy']];

test('la portada en voseo trae su guion de país', () => assert.ok(GUION_DE_PAIS));

for (const [host, pais] of DE_VOS) {
  test(`${host} es ${pais} aunque haya otro país guardado o no se pueda guardar`, () => {
    for (const guardado of [null, 'br', 'mx', 'es', 'otro']) assert.equal(entrar(host, guardado), pais, `guardado ${guardado}`);
    assert.equal(entrar(host, null, true), pais, 'almacenamiento bloqueado');
  });
}

test('fuera de los países de vos, lo que la persona eligió sigue mandando', () => {
  assert.equal(entrar('mx.zymplo.com', 'co'), 'co');
  assert.equal(entrar('zymplo.com', 'br'), 'br');
});

test('la portada de vos no vuelve a tutear', () => {
  const texto = PORTADA.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, ' ');
  assert.match(texto, /Vos trabajás/);
  assert.match(texto, /¿A qué te dedicás\?/);
  assert.doesNotMatch(texto, /tú trabajas|organiza tu|a qué te dedicas/i);
});
