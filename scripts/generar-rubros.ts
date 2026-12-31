/**
 * Escribe la página de cada rubro («Lo que Zymplo hace para …») en cada portada: `<portada>/rubros/<id>/index.html`.
 *
 * Los textos salen de `web-nueva/rubros.json`, que exporta la fuente de la web nueva con los mismos datos que dibujan la portada
 * (el directorio, la caja de la primera pantalla y el bloque de cada herramienta). El aspecto sale de la portada ya publicada en
 * `dist/`: su hoja de estilos (con las animaciones de la caja), su guion de tema y su pie. Acá no se escribe ningún texto.
 *
 * El país: la portada lo decide en el navegador y cambia sus textos (voz, nombres, lo que no se dice de facturar). La página de
 * un rubro sigue la misma regla: lleva el MISMO guion de país de la portada y, en una <template> por cada país que lee otra cosa,
 * su contenido. En el dominio principal van todos los países; en la carpeta de un país, sólo los que no tienen ruta de nota
 * (un visitante puede haber elegido otro país y su portada ya no le habla de facturar).
 *
 * Corre después de `superponer-web-nueva.ts` y antes de sus candados: `check-web-nueva.ts`, que no deja enlaces sin destino, y `check-rubros.ts`.
 */
import { CARPETA_DE_LA_LISTA, FUNCIONES, GRUPOS, GUION_DEL_IDIOMA, IDIOMAS, INVESTIGADOS, UI, funcionesDe } from './rubros-investigados';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PORTALES, carpetaDeRubro, type Idioma, type Portal } from './portales-rubros';
import { GUION_DEL_ANFITRION } from './web-nueva-anfitrion';
import { PAISES_SIN_RUTA_DE_NOTA } from '../src/data/alcanceHoy';
import { RUBRO_DE_REFERENCIA, RUBROS_DE_COMERCIO } from '../src/data/rubrosDeComercio';

const DIST = join(process.cwd(), 'dist');
/** Cloudflare Pages no publica más archivos que éstos por sitio. */
const TOPE_DE_ARCHIVOS = 20_000;

type Paso = { title: string; body: string };
type Caso = { boton: string; producto: string; nombre: string; pagina: string; motto: string; lineas: { strong?: string; text: string }[]; primerDia: Paso[]; hace: Paso[]; nota: string };
type Lugar = {
  ui: Record<'titulo' | 'herramienta' | 'primerDia' | 'hace' | 'empezar' | 'conocer' | 'otro' | 'inicio', string>;
  casos: Record<string, Caso>;
  saludo: string;
  whatsapp: string;
  /** `u`: sin página por país; tiene una sola en el dominio principal. */
  rubros: { id: string; n: string; caso: string; familia: string; u?: true }[];
};

function fallar(mensaje: string): never {
  console.error(`❌ generar-rubros: ${mensaje}`);
  process.exit(1);
}

const datos = JSON.parse(readFileSync(join(process.cwd(), 'web-nueva', 'rubros.json'), 'utf8')) as Record<Idioma, Record<string, Lugar>>;
// Los comercios que la exportación trae en otro grupo se leen con el nombre del grupo de comercio (rubrosDeComercio.ts).
for (const porPais of Object.values(datos)) {
  for (const [pais, lugar] of Object.entries(porPais)) {
    const grupo = lugar.rubros.find((r) => r.id === RUBRO_DE_REFERENCIA)?.familia ?? fallar(`${pais}: no está «${RUBRO_DE_REFERENCIA}»`);
    for (const id of RUBROS_DE_COMERCIO) (lugar.rubros.find((r) => r.id === id) ?? fallar(`${pais}: no está «${id}»`)).familia = grupo;
  }
}
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unica = (html: string, re: RegExp, que: string, de: string) => html.match(re)?.[0] ?? fallar(`${de}: no encuentro ${que}`);

/** Saca cada `<div …atributo…>` entero, con lo que tenga adentro. */
function sinBloques(html: string, atributo: string): string {
  for (;;) {
    const i = html.search(new RegExp(`<div\\b[^>]*\\s${atributo}[\\s=>]`));
    if (i < 0) return html;
    let abiertos = 0;
    const re = /<div\b|<\/div>/g;
    re.lastIndex = i;
    let fin = -1;
    for (let m = re.exec(html); m; m = re.exec(html)) {
      abiertos += m[0] === '</div>' ? -1 : 1;
      if (abiertos === 0) {
        fin = m.index + m[0].length;
        break;
      }
    }
    if (fin < 0) fallar(`un bloque ${atributo} no cierra`);
    html = html.slice(0, i) + html.slice(fin);
  }
}

/** Lo que la página de un rubro toma de la portada de al lado. */
function deLaPortada(p: Portal) {
  const ruta = join(DIST, p.portada);
  if (!existsSync(ruta)) fallar(`no existe la portada ${p.portada}`);
  const html = readFileSync(ruta, 'utf8');
  const estilos = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
  if (!estilos || !estilos.includes('.product-plate') || !estilos.includes('.caja-entra')) fallar(`${p.portada}: la hoja de estilos no trae los de la caja`);
  const clase = unica(html, /<html\b[^>]*>/, '<html>', p.portada).match(/class="([^"]*)"/)?.[1] ?? '';
  const lang = unica(html, /<html\b[^>]*>/, '<html>', p.portada).match(/lang="([^"]*)"/)?.[1] ?? fallar(`${p.portada}: sin lang`);
  const tema = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('zymplo-theme')) ?? fallar(`${p.portada}: sin el guion del tema`);
  const pais =
    [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.startsWith('(function(){try{var d=document.documentElement') && s.includes('"zymplo-pais"')) ??
    fallar(`${p.portada}: sin el guion del país`);
  const sinGuiones = html.replace(/<script\b[\s\S]*?<\/script>/g, '');
  const pies = [...sinGuiones.matchAll(/<footer\b[\s\S]*?<\/footer>/g)];
  if (pies.length !== 1) fallar(`${p.portada}: trae ${pies.length} pies (se espera 1)`);
  const inicio = `/${p.prefijo}`;
  // El selector de país y de idioma necesita los guiones de la portada: acá no va. Las anclas del pie llevan a la portada.
  const pie = sinBloques(pies[0][0], 'data-pais-zona')
    .replace(/<button\b[\s\S]*?<\/button>/g, '')
    .replace(/href="#/g, `href="${inicio}#`);
  const marca = unica(pie, /<svg viewBox="0 0 96 96"[\s\S]*?<\/svg>/, 'el isotipo', p.portada);
  const imagen = html.match(/<meta property="og:image" content="([^"]*)"/)?.[1] ?? '';
  return { estilos, clase, lang, tema, pais, pie, marca, imagen };
}

/* Lo poco que arma la página, con las variables y las piezas de la web (la placa, las tildes y las entradas son las de la caja). */
const PROPIOS = `
.ru-ancho{max-width:64rem;margin:0 auto;padding-left:1rem;padding-right:1rem}
.ru-cabeza{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding-top:1rem;padding-bottom:1rem}
.ru-marca{display:inline-flex;align-items:center;gap:.5rem;min-height:2.75rem;font-weight:800;font-size:1.25rem}
.ru-marca svg{width:2rem;height:2rem}
.ru-enlace{display:inline-flex;align-items:center;min-height:2.75rem;font-weight:700;text-decoration:underline;text-underline-offset:4px}
.ru-placa{border-radius:2rem;padding:1.5rem;display:flex;flex-direction:column;gap:1.25rem}
.ru-titulo{font-size:clamp(2rem,5vw,3.5rem);line-height:1.05;font-weight:800;letter-spacing:-.035em;text-wrap:balance;overflow-wrap:anywhere}
.ru-sub{font-size:1.25rem;font-weight:700}
.ru-lineas{display:flex;flex-direction:column;gap:.75rem;font-size:1.125rem;line-height:1.4}
.ru-lineas li{display:flex;gap:.75rem}
.ru-tilde{flex:none;display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;margin-top:.1rem;border-radius:999px;background:var(--product-text);color:#06100f}
.ru-tilde svg{width:.875rem;height:.875rem}
.ru-acciones{display:flex;flex-wrap:wrap;align-items:center;gap:1rem 2rem}
.ru-boton{display:inline-flex;align-items:center;justify-content:center;min-height:3.5rem;padding:0 2rem;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-size:1.125rem;font-weight:700}
.ru-seccion{padding-top:2.5rem;padding-bottom:1rem}
.ru-encabezado{font-size:clamp(1.5rem,3vw,2.25rem);font-weight:800;letter-spacing:-.025em}
.ru-tarjetas{display:grid;gap:1rem;margin-top:1.25rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))}
.ru-tarjeta{border:1px solid color-mix(in oklab,var(--foreground) 15%,transparent);border-radius:1.5rem;background:var(--card);padding:1.25rem}
.ru-tarjeta h3{font-size:1.125rem;font-weight:700}
.ru-tarjeta p{margin-top:.375rem;line-height:1.45;opacity:.8}
.ru-nota{margin-top:1rem;opacity:.8}
@media (min-width:64rem){.ru-placa{padding:3rem}}
`;

const TILDE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

const tarjetas = (titulo: string, pasos: Paso[]) =>
  pasos.length
    ? `<section class="ru-ancho ru-seccion sol-entra"><h2 class="ru-encabezado font-display">${esc(titulo)}</h2><ul class="ru-tarjetas">${pasos
        .map((s) => `<li class="ru-tarjeta"><h3 class="font-display">${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`)
        .join('')}</ul></section>`
    : '';

const hojas = new Map<string, string>();
/** La hoja va una vez por dominio, con la huella en el nombre: cada carpeta de país tiene que tener la suya. */
function hojaDe(anfitrion: string, estilos: string): string {
  const todo = estilos + PROPIOS;
  const nombre = `_next/static/chunks/rubros-${createHash('sha256').update(todo).digest('hex').slice(0, 16)}.css`;
  const destino = join(DIST, anfitrion, nombre);
  if (!hojas.has(destino)) {
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, todo);
    hojas.set(destino, nombre);
  }
  return `/${nombre}`;
}

const raizDe = (anfitrion: string) => (anfitrion && anfitrion !== 'pt' ? `https://${anfitrion}.zymplo.com` : 'https://zymplo.com');

/* Pone en la página lo que lee el país del visitante. Corre al final del cuerpo, antes de pintar. */
const GUION_DE_LA_VARIANTE =
  "(function(){try{var d=document,p=d.documentElement.getAttribute('data-pais'),t=p&&d.querySelector('template[data-ru-pais~=\"'+p+'\"]');if(!t)return;" +
  "d.querySelector('[data-ru-cuerpo]').innerHTML=t.innerHTML;d.title=t.getAttribute('data-titulo');" +
  "var q=function(s,v){var e=d.querySelector(s);if(e)e.setAttribute('content',v)};q('meta[name=\"description\"]',t.getAttribute('data-descripcion'));" +
  "q('meta[property=\"og:title\"]',d.title);q('meta[property=\"og:description\"]',t.getAttribute('data-descripcion'))}catch(e){}})()";

/** Lo que dice la página de un rubro a quien está en un país: título, descripción y cuerpo (cabecera y contenido). */
function contenidoDe(p: Portal, lugar: Lugar, id: string, marca: string) {
  const r = lugar.rubros.find((x) => x.id === id) ?? fallar(`«${id}» no está en todos los países`);
  const c = lugar.casos[r.caso] ?? fallar(`«${r.id}» tiene el caso «${r.caso}», que no existe`);
  const { ui } = lugar;
  const inicio = `/${p.prefijo}`;
  const titulo = ui.titulo.replace('{rubro}', r.n);
  const resumen = c.lineas.length ? c.lineas.map((l) => `${l.strong ? `${l.strong} ` : ''}${l.text}`) : c.hace.map((h) => h.title);
  const descripcion = `${c.nombre}: ${c.motto}. ${resumen.join(' ')}`;
  const empezar = `${lugar.whatsapp}?text=${encodeURIComponent(`${lugar.saludo}: ${r.n}`)}`;
  const boton = esc(c.boton || ui.empezar);
  const lineas = c.lineas.length
    ? `<ul class="ru-lineas">${c.lineas
        .map((l, i) => `<li><span aria-hidden="true" class="ru-tilde caja-tilde" style="--i:${i}">${TILDE}</span><span>${l.strong ? `<strong class="font-display">${esc(l.strong)}</strong> ` : ''}${esc(l.text)}</span></li>`)
        .join('')}</ul>`
    : '';
  const cuerpo =
    `<header class="ru-ancho ru-cabeza"><a class="ru-marca font-display" href="${inicio}">${marca.replace(' role="img" aria-label="Zymplo"', ' aria-hidden="true"')}Zymplo</a>` +
    `<a class="ru-enlace" href="${inicio}#rubros">${esc(ui.otro)}</a></header><main id="contenido">` +
    `<div class="theme-dark bg-background text-foreground"><div class="ru-ancho" style="padding-top:2rem;padding-bottom:2rem">` +
    `<div data-product="${c.producto}" class="product-plate caja-entra ru-placa"><p class="ru-sub">${esc(r.familia)}</p>` +
    `<span aria-hidden="true" class="product-bar" style="display:block;width:4rem;height:.375rem;border-radius:999px"></span>` +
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

const paginas = new Map<string, number>();
const delMapa: string[] = [];

for (const p of PORTALES) {
  const porPais = datos[p.idioma] ?? fallar(`rubros.json no trae ${p.idioma}`);
  const lugar = porPais[p.pais] ?? fallar(`rubros.json no trae ${p.idioma}/${p.pais}`);
  const { estilos, clase, lang, tema, pais, pie, marca, imagen } = deLaPortada(p);
  const hoja = hojaDe(p.anfitrion, estilos);
  const otrosPaises = (p.pais === 'otro' ? Object.keys(porPais) : (PAISES_SIN_RUTA_DE_NOTA as readonly string[]).filter((x) => x in porPais)).filter((x) => x !== p.pais);
  for (const r of lugar.rubros.filter((x) => !x.u)) {
    const base = contenidoDe(p, lugar, r.id, marca);
    // Una <template> por contenido distinto, con los países que lo leen.
    const variantes = new Map<string, { paises: string[]; v: typeof base }>();
    for (const otro of otrosPaises) {
      const v = contenidoDe(p, porPais[otro], r.id, marca);
      const clave = JSON.stringify(v);
      if (clave === JSON.stringify(base)) continue;
      const ya = variantes.get(clave);
      if (ya) ya.paises.push(otro);
      else variantes.set(clave, { paises: [otro], v });
    }
    const direccion = (idioma: Idioma) => {
      // La misma página en otro idioma, en el mismo dominio.
      const otro = PORTALES.find((o) => o.anfitrion === p.anfitrion && o.idioma === idioma) ?? PORTALES.find((o) => !o.anfitrion && o.idioma === idioma)!;
      return `${raizDe(otro.anfitrion)}/${otro.prefijo}rubros/${r.id}/`;
    };
    const propia = direccion(p.idioma);
    const html =
      `<!DOCTYPE html><html lang="${esc(lang)}" class="${esc(clase)}" data-pais-listo=""><head><meta charset="utf-8"/>` +
      `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/><title>${esc(base.titulo)}</title>` +
      `<meta name="description" content="${esc(base.descripcion)}"/><link rel="canonical" href="${propia}"/>` +
      (['es', 'pt', 'en'] as const).map((i) => `<link rel="alternate" hreflang="${i}" href="${direccion(i)}"/>`).join('') +
      `<meta property="og:title" content="${esc(base.titulo)}"/><meta property="og:description" content="${esc(base.descripcion)}"/><meta property="og:url" content="${propia}"/>` +
      (imagen ? `<meta property="og:image" content="${imagen}"/>` : '') +
      `<link rel="icon" href="/icon.svg" type="image/svg+xml"/><link rel="stylesheet" href="${hoja}"/>` +
      `<script>${tema}</script><script>${GUION_DEL_ANFITRION}</script><script>${pais}</script></head>` +
      `<body class="antialiased bg-background text-foreground" data-rubro="${r.id}">` +
      `<div data-ru-cuerpo="">${base.cuerpo}</div>` +
      [...variantes.values()]
        .map(({ paises, v }) => `<template data-ru-pais="${paises.join(' ')}" data-titulo="${esc(v.titulo)}" data-descripcion="${esc(v.descripcion)}">${v.cuerpo}</template>`)
        .join('') +
      (variantes.size ? `<script>${GUION_DE_LA_VARIANTE}</script>` : '') +
      `${pie}</body></html>`;
    const destino = join(DIST, carpetaDeRubro(p, r.id), 'index.html');
    if (existsSync(destino)) fallar(`ya existe ${carpetaDeRubro(p, r.id)}/index.html`);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, html);
    paginas.set(p.portada, (paginas.get(p.portada) ?? 0) + 1);
    if (!p.anfitrion) delMapa.push(`<url><loc>${propia}</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`);
  }
}

/* Los rubros sin página por país: un archivo por rubro, con los tres idiomas. Son los del directorio marcados `u` y los investigados que no están en él. */
const principales = IDIOMAS.map((idioma) => {
  const p = PORTALES.find((x) => !x.anfitrion && x.idioma === idioma)!;
  return { idioma, p, lugar: datos[idioma][p.pais], ...deLaPortada(p) };
});
const es = principales[0];
// La hoja es la que ya quedó escrita en la primera página de rubro de esa portada.
const primera = readFileSync(join(DIST, carpetaDeRubro(es.p, es.lugar.rubros[0].id), 'index.html'), 'utf8');
const hojaPrincipal = primera.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1] ?? fallar('la página de rubro no trae hoja de estilos');
const enElDirectorio = new Set(es.lugar.rubros.map((r) => r.id));
/** Los investigados que no están en el directorio. */
const afuera = INVESTIGADOS.rubros.filter((r) => !enElDirectorio.has(r.id));
const investigado = new Map(INVESTIGADOS.rubros.map((r) => [r.id, r]));
const delDirectorio = (id: string, x: Principal) => x.lugar.rubros.find((r) => r.id === id) ?? fallar(`«${id}» no está en ${x.idioma}`);
/** Los que llevan una sola página. Los del directorio toman de él su nombre y su grupo; de la investigación, sólo las funciones. */
const DE_UNA_PAGINA: Unico[] = [
  ...es.lugar.rubros
    .filter((r) => r.u)
    .map((r) => ({
      id: r.id,
      funciones: investigado.get(r.id)?.funciones ?? [],
      nombre: (x: Principal) => delDirectorio(r.id, x).n,
      grupo: (x: Principal) => delDirectorio(r.id, x).familia,
    })),
  ...afuera.map((r) => ({
    id: r.id,
    funciones: r.funciones,
    nombre: (x: Principal) => r[x.idioma],
    grupo: (x: Principal) => GRUPOS[r.grupo]?.[x.idioma] ?? fallar(`grupo sin nombre: ${r.grupo}`),
  })),
];
const totalDeRubros = es.lugar.rubros.length + afuera.length;
if (INVESTIGADOS.nuevos !== INVESTIGADOS.rubros.length) fallar(`rubros-investigados.json dice ${INVESTIGADOS.nuevos} y trae ${INVESTIGADOS.rubros.length}`);

type Vista = { titulo: string; descripcion: string; cuerpo: string };
type Principal = (typeof principales)[number];
type Unico = { id: string; funciones: string[]; nombre: (x: Principal) => string; grupo: (x: Principal) => string };

function cabeza(x: Principal, ruta: string) {
  const inicio = `/${x.p.prefijo}`;
  return (
    `<header class="ru-ancho ru-cabeza"><a class="ru-marca font-display" href="${inicio}">${x.marca.replace(' role="img" aria-label="Zymplo"', ' aria-hidden="true"')}Zymplo</a>` +
    `<nav style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:0 .75rem;font-size:.875rem">${principales.map((o) => `<a class="ru-enlace" hreflang="${o.idioma}" href="${ruta}?lang=${o.idioma}">${UI[o.idioma].idioma}</a>`).join('')}</nav></header>`
  );
}

/* Quien llega desde un país (`?pais=`, que pone el directorio) escribe al número de ése, y el cambio de idioma, «Ver todos» y las filas de la lista lo conservan. */
const numeroDe = (pais: string) => datos.es[pais].whatsapp;
const OTROS_NUMEROS = Object.fromEntries(Object.keys(datos.es).filter((p) => numeroDe(p) !== numeroDe('otro')).map((p) => [p, numeroDe(p)]));
const guionDelPais =
  `(function(){try{var d=document,p=new URLSearchParams(location.search).get('pais');if(!/^[a-z]{2}$/i.test(p||''))return;` +
  `d.querySelectorAll('a[hreflang],a[data-fila],a[href^="/${CARPETA_DE_LA_LISTA}/"]').forEach(function(a){var h=a.getAttribute('href');a.setAttribute('href',h+(h.indexOf('?')<0?'?':'&')+'pais='+p)});` +
  `var n=${JSON.stringify(OTROS_NUMEROS)}[p.toLowerCase()],v=${JSON.stringify(numeroDe('otro'))};if(!n)return;` +
  `d.querySelectorAll('a[href^="'+v+'"]').forEach(function(a){a.setAttribute('href',n+a.getAttribute('href').slice(v.length))})}catch(e){}})()`;

function paginaDeIdiomas(ruta: string, atributo: string, vistas: Vista[]): string {
  const [base, ...otras] = vistas;
  const url = `${raizDe('')}${ruta}`;
  return (
    `<!DOCTYPE html><html lang="${esc(es.lang)}" class="${esc(es.clase)}" data-pais-listo=""><head><meta charset="utf-8"/>` +
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/><title>${esc(base.titulo)}</title>` +
    `<meta name="description" content="${esc(base.descripcion)}"/><link rel="canonical" href="${url}"/>` +
    `<meta property="og:title" content="${esc(base.titulo)}"/><meta property="og:description" content="${esc(base.descripcion)}"/><meta property="og:url" content="${url}"/>` +
    (es.imagen ? `<meta property="og:image" content="${es.imagen}"/>` : '') +
    `<link rel="icon" href="/icon.svg" type="image/svg+xml"/><link rel="stylesheet" href="${hojaPrincipal}"/><script>${es.tema}</script></head>` +
    `<body class="antialiased bg-background text-foreground" ${atributo}>` +
    `<div data-ru-cuerpo="">${base.cuerpo}</div>` +
    otras
      .map((v, i) => `<template data-ru-lang="${principales[i + 1].idioma}" data-html-lang="${esc(principales[i + 1].lang)}" data-titulo="${esc(v.titulo)}" data-descripcion="${esc(v.descripcion)}">${v.cuerpo}</template>`)
      .join('') +
    `<script>${GUION_DEL_IDIOMA}</script><script>${guionDelPais}</script></body></html>`
  );
}

function vistaDelRubro(x: Principal, r: Unico): Vista {
  const { ui, lugar } = { ui: UI[x.idioma], lugar: x.lugar };
  const nombre = r.nombre(x);
  const grupo = r.grupo(x);
  const titulo = ui.titulo.replace('{rubro}', nombre);
  const { delRubro, base } = funcionesDe(r);
  const pasos = (ids: string[]) => ids.map((i) => ({ title: FUNCIONES[i][x.idioma][0], body: FUNCIONES[i][x.idioma][1] }));
  const descripcion = `${titulo}: ${[...delRubro, ...base].slice(0, 4).map((i) => FUNCIONES[i][x.idioma][0]).join(', ')}.`;
  const empezar = `${lugar.whatsapp}?text=${encodeURIComponent(`${lugar.saludo}: ${nombre}`)}`;
  const boton = `<a class="ru-boton" href="${esc(empezar)}" rel="noopener noreferrer">${esc(lugar.ui.empezar)}</a>`;
  const todos = `<a class="ru-enlace" href="/${CARPETA_DE_LA_LISTA}/?lang=${x.idioma}">${esc(ui.todos)}</a>`;
  const cuerpo =
    cabeza(x, `/rubros/${r.id}/`) +
    `<main id="contenido"><div class="theme-dark bg-background text-foreground"><div class="ru-ancho" style="padding-top:2rem;padding-bottom:2rem">` +
    `<div data-product="zymplo" class="product-plate caja-entra ru-placa"><p class="ru-sub">${esc(grupo)}</p>` +
    `<span aria-hidden="true" class="product-bar" style="display:block;width:4rem;height:.375rem;border-radius:999px"></span>` +
    `<h1 class="ru-titulo font-display">${esc(titulo)}</h1><div class="ru-acciones">${boton.replace('class="ru-boton"', `class="ru-boton" data-empezar="${r.id}"`)}${todos}</div></div></div></div>` +
    grillaDe(ui.delRubro, pasos(delRubro)) +
    grillaDe(ui.base, pasos(base)) +
    `<div class="ru-ancho ru-seccion"><div class="ru-acciones">${boton}<a class="ru-enlace" href="/${x.p.prefijo}">${esc(lugar.ui.inicio)}</a></div></div></main>` +
    x.pie;
  return { titulo, descripcion, cuerpo };
}

const grillaDe = (titulo: string, pasos: { title: string; body: string }[]) =>
  pasos.length
    ? `<section class="ru-ancho ru-seccion sol-entra"><h2 class="ru-encabezado font-display">${esc(titulo)}</h2><ul class="ru-tarjetas">${pasos
        .map((s) => `<li class="ru-tarjeta"><h3 class="font-display">${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`)
        .join('')}</ul></section>`
    : '';

/** La lista de todos los rubros, con la cuenta que sale de los datos. Los del directorio llevan a su página de siempre. */
function vistaDeLaLista(x: Principal): Vista {
  const cuenta = UI[x.idioma].cuenta.replace('{n}', String(totalDeRubros));
  const porGrupo = new Map<string, { nombre: string; href: string }[]>();
  const sumar = (grupo: string, nombre: string, href: string) => porGrupo.set(grupo, [...(porGrupo.get(grupo) ?? []), { nombre, href }]);
  for (const r of x.lugar.rubros) sumar(r.familia, r.n, r.u ? `/rubros/${r.id}/?lang=${x.idioma}` : `/${x.p.prefijo}rubros/${r.id}/`);
  for (const r of afuera) sumar(GRUPOS[r.grupo][x.idioma], r[x.idioma], `/rubros/${r.id}/?lang=${x.idioma}`);
  const titulo = `${cuenta} · Zymplo`;
  const cuerpo =
    cabeza(x, `/${CARPETA_DE_LA_LISTA}/`) +
    `<main id="contenido"><div class="ru-ancho ru-seccion"><h1 class="ru-titulo font-display" data-cuenta="${totalDeRubros}">${esc(cuenta)}</h1></div>` +
    [...porGrupo]
      .sort((a, b) => a[0].localeCompare(b[0], x.idioma))
      .map(
        ([grupo, rubros]) =>
          `<section class="ru-ancho ru-seccion sol-entra"><h2 class="ru-encabezado font-display">${esc(grupo)}</h2><ul>${rubros
            .sort((a, b) => a.nombre.localeCompare(b.nombre, x.idioma))
            .map((r) => `<li><a class="ru-enlace" data-fila="" href="${r.href}">${esc(r.nombre)}</a></li>`)
            .join('')}</ul></section>`,
      )
      .join('') +
    `</main>` +
    x.pie;
  return { titulo, descripcion: titulo, cuerpo };
}

const escribir = (destino: string, html: string) => {
  if (existsSync(destino)) fallar(`ya existe ${destino}`);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html);
};
for (const r of DE_UNA_PAGINA) {
  escribir(join(DIST, 'rubros', r.id, 'index.html'), paginaDeIdiomas(`/rubros/${r.id}/`, `data-rubro="${r.id}"`, principales.map((x) => vistaDelRubro(x, r))));
  delMapa.push(`<url><loc>${raizDe('')}/rubros/${r.id}/</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>`);
}
escribir(join(DIST, CARPETA_DE_LA_LISTA, 'index.html'), paginaDeIdiomas(`/${CARPETA_DE_LA_LISTA}/`, 'data-lista-de-rubros=""', principales.map(vistaDeLaLista)));
delMapa.push(`<url><loc>${raizDe('')}/${CARPETA_DE_LA_LISTA}/</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>`);

// El mapa del sitio suma las del dominio principal.
const mapa = join(DIST, 'sitemap.xml');
const xml = readFileSync(mapa, 'utf8');
if (!xml.includes('</urlset>')) fallar('el sitemap.xml no cierra con </urlset>');
writeFileSync(mapa, xml.replace('</urlset>', `${delMapa.join('\n')}\n</urlset>`));

const contar = (dir: string): number => readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? contar(join(dir, e.name)) : 1), 0);
const archivos = contar(DIST);
if (archivos > TOPE_DE_ARCHIVOS) fallar(`dist/ tiene ${archivos} archivos y el tope es ${TOPE_DE_ARCHIVOS}`);

console.log(`generar-rubros: ${DE_UNA_PAGINA.length} rubros de una sola página (es/pt/en) · ${totalDeRubros} rubros en la lista`);
const total = [...paginas.values()].reduce((a, b) => a + b, 0);
console.log(`generar-rubros: ${total} páginas de rubro en ${paginas.size} portadas · ${delMapa.length} en el mapa · dist/ con ${archivos} archivos (tope ${TOPE_DE_ARCHIVOS})`);
