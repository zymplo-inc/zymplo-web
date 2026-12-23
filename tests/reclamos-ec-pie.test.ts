/**
 * Libro de reclamos de Ecuador (EC-12 · #15841) · el enlace en el pie de la web nueva.
 *
 * El guion (`scripts/web-nueva-reclamos-ec.ts`) se EJECUTA de verdad contra un documento de mentira que imita el pie exportado
 * (la lista «Ayuda e información», con el elemento del correo de soporte que el guion copia). No hay un navegador acá:
 * lo que no cubre esta prueba (pintar de verdad, la hidratación real de React) queda dicho en la PR.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { ATRIBUTO_DEL_ENLACE, GUION_DE_RECLAMOS, MARCA_DEL_GUION_DE_RECLAMOS } from '../scripts/web-nueva-reclamos-ec';
import { ENLACE_DEL_PIE, RUTA_DE_LA_PAGINA } from '../src/data/reclamos-ec';

// ─── Un documento de mentira, sólo con lo que el guion toca ─────────────────────────────────────────────────────────

class Nodo {
  attrs: Record<string, string> = {};
  hijos: Nodo[] = [];
  padre: Nodo | null = null;
  texto = '';
  [clave: string]: unknown;
  constructor(readonly etiqueta: string, attrs: Record<string, string> = {}, texto = '') {
    this.attrs = { ...attrs };
    this.texto = texto;
  }
  get parentNode() {
    return this.padre;
  }
  get textContent(): string {
    return this.hijos.length ? this.hijos.map((h) => h.textContent).join('') : this.texto;
  }
  set textContent(v: string) {
    this.hijos = [];
    this.texto = v;
  }
  getAttribute(n: string) {
    return n in this.attrs ? this.attrs[n] : null;
  }
  setAttribute(n: string, v: string) {
    this.attrs[n] = v;
  }
  removeAttribute(n: string) {
    delete this.attrs[n];
  }
  hasAttribute(n: string) {
    return n in this.attrs;
  }
  appendChild(h: Nodo) {
    h.padre = this;
    this.hijos.push(h);
    return h;
  }
  removeChild(h: Nodo) {
    this.hijos = this.hijos.filter((x) => x !== h);
    h.padre = null;
    return h;
  }
  cloneNode(profundo: boolean): Nodo {
    const c = new Nodo(this.etiqueta, this.attrs, this.texto);
    if (profundo) for (const h of this.hijos) c.appendChild(h.cloneNode(true));
    return c; // las marcas internas de React NO se copian: igual que el navegador
  }
  todos(): Nodo[] {
    return this.hijos.flatMap((h) => [h, ...h.todos()]);
  }
  /** Los pocos selectores que usa el guion: `etiqueta`, `[atributo]` y `a[href^="valor"]`. */
  querySelectorAll(sel: string): Nodo[] {
    const prefijo = /^(\w+)\[(\w[\w-]*)\^="([^"]*)"\]$/.exec(sel);
    const atributo = /^\[([\w-]+)\]$/.exec(sel);
    return this.todos().filter((n) => {
      if (prefijo) return n.etiqueta === prefijo[1] && (n.attrs[prefijo[2]] ?? '').startsWith(prefijo[3]);
      if (atributo) return atributo[1] in n.attrs;
      return n.etiqueta === sel;
    });
  }
  querySelector(sel: string) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
}

const CLASE_DEL_ENLACE = 'group/l flex min-h-11 items-center text-base';
function elemento(clase: string, href: string, texto: string, extra: Record<string, string> = {}, conExtra = true) {
  const li = new Nodo('li');
  const a = li.appendChild(new Nodo('a', { href, class: clase, target: '_blank', rel: 'noopener noreferrer' }));
  a.appendChild(new Nodo('span', { class: 'relative', ...extra }, texto));
  if (conExtra) a.appendChild(new Nodo('span', { class: 'sr-only' }, ' Se abre en una pestaña nueva'));
  return li;
}

interface Mundo {
  ul: Nodo;
  html: Nodo;
  almacen: Map<string, string>;
  pendientes: (() => void)[];
  oyentes: Record<string, (() => void)[]>;
  observadores: (() => void)[];
  hidratar(): void;
  correrPendientes(): void;
  tocar(): void;
  cambioDeAtributo(): void;
}

function mundo(opciones: { lang?: string; pais?: string | null; guardado?: string; listo?: boolean; hidratado?: boolean; sinCorreo?: boolean } = {}): Mundo {
  const { lang = 'es', pais = 'ec', guardado, listo = true, hidratado = true, sinCorreo = false } = opciones;
  const ul = new Nodo('ul');
  ul.appendChild(elemento(CLASE_DEL_ENLACE, 'https://wa.me/1', 'Contacto'));
  if (!sinCorreo) ul.appendChild(elemento(CLASE_DEL_ENLACE, 'mailto:support@zymplo.com', 'Correo: support@zymplo.com', { 'data-por-pais': '' }));
  ul.appendChild(elemento(CLASE_DEL_ENLACE, 'https://zymplo.com/legal/privacy/', 'Privacidad'));
  const html = new Nodo('html', { ...(pais ? { 'data-pais': pais } : {}), ...(listo ? { 'data-pais-listo': '' } : {}) });
  (html as unknown as Record<string, unknown>).lang = lang;
  const almacen = new Map<string, string>();
  if (guardado) almacen.set('zymplo-pais', guardado);
  const pendientes: (() => void)[] = [];
  const oyentes: Record<string, (() => void)[]> = {};
  const observadores: (() => void)[] = [];

  const documento = {
    documentElement: html,
    readyState: 'complete',
    addEventListener: (tipo: string, f: () => void) => void (oyentes[tipo] ??= []).push(f),
    querySelector: (sel: string) => (sel === 'footer [data-footer="help"] ul' ? ul : sel.startsWith('[') ? ul.querySelector(sel) : null),
  };
  const contexto = {
    document: documento,
    window: {
      localStorage: { getItem: (k: string) => almacen.get(k) ?? null },
      MutationObserver: undefined as unknown,
    },
    setTimeout: (f: () => void) => void pendientes.push(f),
    MutationObserver: class {
      constructor(f: () => void) {
        observadores.push(f);
      }
      observe() {}
    },
  };
  (contexto.window as Record<string, unknown>).MutationObserver = contexto.MutationObserver;
  const m: Mundo = {
    ul,
    html,
    almacen,
    pendientes,
    oyentes,
    observadores,
    hidratar: () => void (ul['__reactFiber$prueba'] = {}),
    correrPendientes: () => {
      // Los que se agenden mientras corren se dejan para la próxima vuelta (como un temporizador de verdad).
      const ahora = pendientes.splice(0);
      for (const f of ahora) f();
    },
    tocar: () => {
      for (const f of oyentes.click ?? []) f();
      m.correrPendientes();
    },
    cambioDeAtributo: () => {
      for (const f of observadores) f();
    },
  };
  if (hidratado) m.hidratar();
  runInNewContext(GUION_DE_RECLAMOS, contexto, { timeout: 2000 });
  return m;
}
const enlacesDeReclamos = (m: Mundo) => m.ul.hijos.filter((h) => h.hasAttribute(ATRIBUTO_DEL_ENLACE));

// ─── Pruebas ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('en Ecuador, con el pie ya hidratado, el guion suma «Libro de reclamos» en el idioma de la página, a su página', () => {
  for (const [lang, idioma] of [['es', 'es'], ['pt-BR', 'pt'], ['en', 'en']] as const) {
    const m = mundo({ lang });
    const puestos = enlacesDeReclamos(m);
    assert.equal(puestos.length, 1, `lang ${lang}`);
    const a = puestos[0].querySelector('a')!;
    assert.equal(a.getAttribute('href'), RUTA_DE_LA_PAGINA[idioma]);
    assert.equal(a.querySelector('span')!.textContent, ENLACE_DEL_PIE[idioma].texto);
  }
});

test('el enlace copia el estilo del correo de soporte, se abre en la misma pestaña y no arrastra lo del original', () => {
  const m = mundo();
  const [puesto] = enlacesDeReclamos(m);
  const a = puesto.querySelector('a')!;
  assert.equal(a.getAttribute('class'), CLASE_DEL_ENLACE);
  assert.equal(a.getAttribute('target'), null);
  assert.equal(a.getAttribute('rel'), null);
  const spans = a.querySelectorAll('span');
  assert.equal(spans.length, 1, 'se quitó el aviso «se abre en una pestaña nueva»');
  assert.equal(spans[0].getAttribute('data-por-pais'), null);
  // El original (el correo de soporte) quedó intacto.
  const correo = m.ul.querySelector('a[href^="mailto:"]')!;
  assert.equal(correo.querySelector('span')!.textContent, 'Correo: support@zymplo.com');
  assert.equal(correo.querySelector('span')!.getAttribute('data-por-pais'), '');
});

test('en otro país no suma nada; Ecuador guardado en el navegador manda sobre lo que dijo el <head>', () => {
  assert.equal(enlacesDeReclamos(mundo({ pais: 'py' })).length, 0);
  assert.equal(enlacesDeReclamos(mundo({ pais: 'br' })).length, 0);
  assert.equal(enlacesDeReclamos(mundo({ pais: null })).length, 0, 'sin país no se adivina');
  assert.equal(enlacesDeReclamos(mundo({ pais: 'br', guardado: 'ec' })).length, 1);
  assert.equal(enlacesDeReclamos(mundo({ pais: 'ec', guardado: 'mx' })).length, 0);
});

test('no toca el pie antes de que React lo hidrate: espera y lo suma cuando está listo, una sola vez', () => {
  const m = mundo({ hidratado: false });
  assert.equal(enlacesDeReclamos(m).length, 0);
  assert.ok(m.pendientes.length > 0, 'quedó mirando');
  m.correrPendientes();
  assert.equal(enlacesDeReclamos(m).length, 0, 'sigue sin hidratar');
  m.hidratar();
  m.correrPendientes();
  assert.equal(enlacesDeReclamos(m).length, 1);
  m.correrPendientes();
  m.cambioDeAtributo();
  m.tocar();
  assert.equal(enlacesDeReclamos(m).length, 1, 'repetir no lo duplica');
});

test('mientras la web no marcó el país como listo, espera; y no mira para siempre (tope de intentos)', () => {
  const m = mundo({ listo: false });
  assert.equal(enlacesDeReclamos(m).length, 0);
  m.html.setAttribute('data-pais-listo', '');
  m.cambioDeAtributo();
  assert.equal(enlacesDeReclamos(m).length, 1);

  const eterno = mundo({ hidratado: false });
  let vueltas = 0;
  while (eterno.pendientes.length > 0 && vueltas < 1000) {
    eterno.correrPendientes();
    vueltas += 1;
  }
  assert.ok(vueltas < 1000 && vueltas >= 50, `dejó de mirar tras ${vueltas} vueltas`);
});

test('si la persona cambia de país en el selector, el enlace aparece y desaparece sin recargar', () => {
  const m = mundo({ pais: 'py' });
  assert.equal(enlacesDeReclamos(m).length, 0);
  m.almacen.set('zymplo-pais', 'ec');
  m.tocar();
  assert.equal(enlacesDeReclamos(m).length, 1);
  m.almacen.set('zymplo-pais', 'br');
  m.tocar();
  assert.equal(enlacesDeReclamos(m).length, 0);
  m.almacen.set('zymplo-pais', 'ec');
  m.cambioDeAtributo();
  assert.equal(enlacesDeReclamos(m).length, 1);
});

test('si el pie no trae el correo de soporte para copiar, no rompe ni inventa un enlace', () => {
  const m = mundo({ sinCorreo: true });
  assert.equal(enlacesDeReclamos(m).length, 0);
});

test('con un documento que falla, el guion no rompe la página', () => {
  const contexto = { document: { documentElement: null, readyState: 'complete', addEventListener() {}, querySelector() { throw new Error('boom'); } }, window: {}, setTimeout() {} };
  assert.doesNotThrow(() => runInNewContext(GUION_DE_RECLAMOS, contexto, { timeout: 2000 }));
});

test('el guion no navega, no redirige, no manda datos y no se sale de su <script>', () => {
  assert.ok(GUION_DE_RECLAMOS.startsWith(`/*${MARCA_DEL_GUION_DE_RECLAMOS}*/`));
  assert.ok(!/location|history|reload|fetch|XMLHttp|sendBeacon|eval\(|new Function|document\.write|innerHTML/.test(GUION_DE_RECLAMOS));
  assert.ok(!/<\/script|<!--/i.test(GUION_DE_RECLAMOS));
  assert.doesNotThrow(() => new Function(GUION_DE_RECLAMOS));
});

test('los tres enlaces del pie apuntan a las tres páginas, cada una en su idioma', () => {
  assert.deepEqual(Object.keys(ENLACE_DEL_PIE).sort(), ['en', 'es', 'pt']);
  assert.equal(ENLACE_DEL_PIE.es.href, '/ec/reclamos/');
  assert.equal(ENLACE_DEL_PIE.pt.href, '/ec/pt/reclamos/');
  assert.equal(ENLACE_DEL_PIE.en.href, '/ec/en/reclamos/');
});
