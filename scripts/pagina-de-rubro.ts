/**
 * El cuerpo de la página de un rubro. Con ficha (`web-nueva/fichas/<id>.json`), la página de ese rubro; sin ficha, la de su caso.
 * Lo escribe en `dist/` `generar-rubros.ts`.
 */
import TEXTOS from '../src/data/textosDeFicha.json';
import { textosPara, type Ficha } from './fichas-de-rubro';
import type { Portal } from './portales-rubros';

export type Paso = { title: string; body: string };
export type Caso = { boton: string; producto: string; nombre: string; pagina: string; motto: string; lineas: { strong?: string; text: string }[]; primerDia: Paso[]; hace: Paso[]; nota: string };
export type Lugar = {
  ui: Record<'titulo' | 'herramienta' | 'primerDia' | 'hace' | 'empezar' | 'conocer' | 'otro' | 'inicio', string>;
  casos: Record<string, Caso>;
  saludo: string;
  whatsapp: string;
  rubros: { id: string; n: string; caso: string; familia: string }[];
};

export const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const TILDE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

const tarjetas = (titulo: string, pasos: Paso[]) =>
  pasos.length
    ? `<section class="ru-ancho ru-seccion sol-entra"><h2 class="ru-encabezado font-display">${esc(titulo)}</h2><ul class="ru-tarjetas">${pasos
        .map((s) => `<li class="ru-tarjeta"><h3 class="font-display">${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`)
        .join('')}</ul></section>`
    : '';

/* Lo que suman las páginas con ficha. Va en una hoja aparte: las páginas sin ficha no cambian. */
export const ESTILOS_DE_FICHA = `
.fi-boton{display:inline-flex;align-items:center;justify-content:center;min-height:3.5rem;padding:.75rem 2rem;border-radius:999px;background:#0F766E;color:#fff;font-size:1.125rem;font-weight:700;text-align:center}
.fi-bajada{font-size:1.25rem;line-height:1.45;max-width:44rem}
.fi-filas{display:flex;flex-direction:column;gap:1rem;margin-top:1.25rem}
.fi-fila{display:grid;gap:1rem;border:1px solid color-mix(in oklab,var(--foreground) 15%,transparent);border-radius:1.5rem;background:var(--card);padding:1.25rem}
.fi-fila h3{font-size:1.125rem;font-weight:700}
.fi-fila p{line-height:1.45}
.fi-camino{border:2px dashed color-mix(in oklab,var(--foreground) 45%,transparent);background:transparent}
.fi-meta{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin-bottom:.5rem;font-size:.875rem;font-weight:600}
.fi-estado{display:inline-flex;border:1px solid color-mix(in oklab,var(--foreground) 35%,transparent);border-radius:999px;padding:.125rem .625rem}
.fi-camino .fi-estado{border-style:dashed}
.fi-chat{display:flex;flex-direction:column;gap:.5rem;justify-content:center}
.fi-chat p{max-width:90%;border-radius:1rem;padding:.625rem .875rem;background:color-mix(in oklab,var(--foreground) 8%,transparent)}
.fi-chat p.fi-dice{align-self:flex-end;background:color-mix(in oklab,#0F766E 18%,transparent)}
.fi-chat strong{display:block;font-size:.8125rem}
.fi-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.fi-cierre{justify-content:center;padding-top:1rem;padding-bottom:1rem}
@media (min-width:48rem){.fi-fila{grid-template-columns:1fr 1fr}}
`;

/** Lo que dice la página de un rubro a quien está en un país: título, descripción y cuerpo (cabecera y contenido). */
export function contenidoDe(p: Portal, lugar: Lugar, id: string, marca: string, ficha: Ficha | undefined, pais: string) {
  const r = lugar.rubros.find((x) => x.id === id);
  if (!r) throw new Error(`«${id}» no está en todos los países`);
  const c = lugar.casos[r.caso];
  if (!c) throw new Error(`«${r.id}» tiene el caso «${r.caso}», que no existe`);
  const { ui } = lugar;
  const inicio = `/${p.prefijo}`;
  const empezar = `${lugar.whatsapp}?text=${encodeURIComponent(`${lugar.saludo}: ${r.n}`)}`;
  const cabecera =
    `<header class="ru-ancho ru-cabeza"><a class="ru-marca font-display" href="${inicio}">${marca.replace(' role="img" aria-label="Zymplo"', ' aria-hidden="true"')}Zymplo</a>` +
    `<a class="ru-enlace" href="${inicio}#rubros">${esc(ui.otro)}</a></header><main id="contenido">`;
  const placa =
    `<div class="theme-dark bg-background text-foreground"><div class="ru-ancho" style="padding-top:2rem;padding-bottom:2rem">` +
    `<div data-product="${c.producto}" class="product-plate caja-entra ru-placa"><p class="ru-sub">${esc(r.familia)}</p>` +
    `<span aria-hidden="true" class="product-bar" style="display:block;width:4rem;height:.375rem;border-radius:999px"></span>`;

  if (ficha) {
    const t = textosPara(ficha, p.idioma, pais);
    const x = TEXTOS[p.idioma];
    const boton = (extra: string) => `<a class="fi-boton"${extra} href="${esc(empezar)}" rel="noopener noreferrer">${esc(t.cta)}</a>`;
    const seccion = (nombre: string, titulo: string, lista: string) =>
      `<section class="ru-ancho ru-seccion sol-entra" data-ficha-seccion="${nombre}"><h2 class="ru-encabezado font-display">${esc(titulo)}</h2>${lista}</section>`;
    const simples = (pares: [string, string][], clase = '', antes = '') =>
      `<ul class="ru-tarjetas">${pares.map(([a, b]) => `<li class="ru-tarjeta${clase}">${antes}<h3 class="font-display">${esc(a)}</h3><p>${esc(b)}</p></li>`).join('')}</ul>`;
    const filas = t.resuelve
      .map((f) => {
        const camino = f.estado === 'en_camino';
        return (
          `<li class="fi-fila${camino ? ' fi-camino' : ''}" data-estado="${f.estado}"><div>` +
          `<p class="fi-meta"><span>${esc(x.con.replace('{herramienta}', f.herramienta))}</span><span class="fi-estado">${esc(camino ? x.camino : x.hoy)}</span></p>` +
          `<h3 class="font-display">${esc(f.titulo)}</h3><p>${esc(f.texto)}</p></div>` +
          `<div class="fi-chat"><p class="fi-dice"><span class="fi-oculto">${esc(x.mensaje)} </span>${esc(f.ejemplo.persona)}</p>` +
          `<p><strong>${esc(x.respuesta)}</strong>${esc(f.ejemplo.zymplo)}</p></div></li>`
        );
      })
      .join('');
    const cuerpo =
      cabecera +
      placa +
      `<h1 class="ru-titulo font-display">${esc(t.titulo)}</h1><p class="fi-bajada">${esc(t.bajada)}</p>` +
      `<div class="ru-acciones">${boton(` data-empezar="${r.id}"`)}</div></div></div></div>` +
      seccion('dolores', x.dolores, simples(t.dolores.map((d) => [d.titulo, d.texto]))) +
      seccion('resuelve', x.resuelve, `<ul class="fi-filas">${filas}</ul>`) +
      (t.viene.length ? seccion('viene', x.viene, simples(t.viene.map((v) => [v.titulo, v.texto]), ' fi-camino', `<p class="fi-meta"><span class="fi-estado">${esc(x.camino)}</span></p>`)) : '') +
      seccion('preguntas', x.preguntas, simples(t.preguntas.map((q) => [q.p, q.r]))) +
      `<div class="ru-ancho ru-seccion"><div class="ru-acciones fi-cierre">${boton('')}<a class="ru-enlace" href="${inicio}">${esc(ui.inicio)}</a></div></div></main>`;
    return { titulo: t.titulo, descripcion: t.bajada, cuerpo };
  }

  const titulo = ui.titulo.replace('{rubro}', r.n);
  const resumen = c.lineas.length ? c.lineas.map((l) => `${l.strong ? `${l.strong} ` : ''}${l.text}`) : c.hace.map((h) => h.title);
  const descripcion = `${c.nombre}: ${c.motto}. ${resumen.join(' ')}`;
  const boton = esc(c.boton || ui.empezar);
  const lineas = c.lineas.length
    ? `<ul class="ru-lineas">${c.lineas
        .map((l, i) => `<li><span aria-hidden="true" class="ru-tilde caja-tilde" style="--i:${i}">${TILDE}</span><span>${l.strong ? `<strong class="font-display">${esc(l.strong)}</strong> ` : ''}${esc(l.text)}</span></li>`)
        .join('')}</ul>`
    : '';
  const cuerpo =
    cabecera +
    placa +
    `<h1 class="ru-titulo font-display">${esc(titulo)}</h1><p class="ru-sub">${esc(ui.herramienta.replace('{producto}', c.nombre))} · ${esc(c.motto)}</p>` +
    lineas +
    `<div class="ru-acciones"><a class="ru-boton" data-empezar="${r.id}" href="${esc(empezar)}" rel="noopener noreferrer">${boton}</a>` +
    `<a class="ru-enlace" href="${inicio}${c.pagina.slice(1)}/">${esc(ui.conocer.replace('{producto}', c.nombre))}</a></div></div></div></div>` +
    tarjetas(ui.primerDia, c.primerDia) +
    tarjetas(ui.hace.replace('{producto}', c.nombre), c.hace) +
    `<div class="ru-ancho ru-seccion">${c.nota ? `<p class="ru-nota">${esc(c.nota)}</p>` : ''}<div class="ru-acciones"><a class="ru-boton" href="${esc(empezar)}" rel="noopener noreferrer">${boton}</a>` +
    `<a class="ru-enlace" href="${inicio}">${esc(ui.inicio)}</a></div></div></main>`;
  return { titulo, descripcion, cuerpo };
}
