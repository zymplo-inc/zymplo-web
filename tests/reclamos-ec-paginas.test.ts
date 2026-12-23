/**
 * Libro de reclamos de Ecuador (EC-12 · #15841) · las páginas ya armadas.
 *
 * Mira el `dist/` que dejó `astro build` + la superposición de la web nueva (corre al final de `npm run build`, después de
 * `check-web-nueva`). Si `dist/` no existe, FALLA: un candado que no midió no aprueba (regla 44).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { GUION_DE_RECLAMOS, MARCA_DEL_GUION_DE_RECLAMOS } from '../scripts/web-nueva-reclamos-ec';
import { CANONICA_DE_LA_PAGINA, CORREO_DE_SOPORTE, ENLACE_DEL_PIE, FUENTES_LEGALES, PUNTO_DEL_SERVIDOR, TEXTOS, type Idioma } from '../src/data/reclamos-ec';

const DIST = join(process.cwd(), 'dist');
/** El HTML trae `'` y `&` escritos como entidades: se leen como la persona los ve. */
const sinEntidades = (html: string): string => html.replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const leer = (rel: string): string => {
  const ruta = join(DIST, rel);
  assert.ok(existsSync(ruta), `no existe dist/${rel}: el candado no midió`);
  return readFileSync(ruta, 'utf8');
};

const PAGINAS: Record<Idioma, { archivo: string; lang: string }> = {
  es: { archivo: 'ec/reclamos/index.html', lang: 'es-EC' },
  pt: { archivo: 'ec/pt/reclamos/index.html', lang: 'pt-BR' },
  en: { archivo: 'ec/en/reclamos/index.html', lang: 'en' },
};

/** Los campos que pide el Reglamento (art. 5) y nada más, más el campo trampa. */
const CAMPOS_QUE_PIDE_LA_LEY = ['nombre', 'empresa', 'ruc', 'documentoTipo', 'documento', 'contacto', 'correo', 'fecha', 'motivo', 'pedido'];

for (const idioma of ['es', 'pt', 'en'] as const) {
  const { archivo, lang } = PAGINAS[idioma];

  test(`la página de reclamos en «${idioma}» existe, con su idioma, su canónica y el trío de idiomas`, () => {
    const html = leer(archivo);
    assert.match(html, new RegExp(`<html lang="${lang}"`));
    assert.ok(html.includes(`<link rel="canonical" href="${CANONICA_DE_LA_PAGINA[idioma]}"`), 'canónica propia');
    const hreflangs = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`).sort();
    assert.deepEqual(hreflangs, [
      `en ${CANONICA_DE_LA_PAGINA.en}`,
      `es ${CANONICA_DE_LA_PAGINA.es}`,
      `pt-BR ${CANONICA_DE_LA_PAGINA.pt}`,
      `x-default ${CANONICA_DE_LA_PAGINA.es}`,
    ]);
    assert.ok(html.includes(`<title>${TEXTOS[idioma].titulo}</title>`));
    assert.ok(html.includes(`<h1>${TEXTOS[idioma].h1}</h1>`));
  });

  test(`el formulario en «${idioma}» pide los datos que pide la ley y nada más, y apunta al punto del servidor`, () => {
    const html = leer(archivo);
    assert.ok(html.includes(`data-punto="${PUNTO_DEL_SERVIDOR}"`), 'el formulario apunta al punto del servidor');
    assert.match(html, /<form[^>]*id="reclamo"[^>]*hidden/, 'oculto hasta que el navegador tenga JavaScript: sin él no se manda nada por la URL');
    assert.ok(!/<form[^>]*\saction=/.test(html), 'sin action: sin JavaScript no hay un envío por GET con los datos en la dirección');
    const formulario = html.match(/<form[\s\S]*?<\/form>/)?.[0] ?? '';
    const nombres = [...formulario.matchAll(/<(?:input|select|textarea)\b[^>]*\sname="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual([...nombres].sort(), [...CAMPOS_QUE_PIDE_LA_LEY, 'confirmacion_interna'].sort());
    // El campo trampa no se ve ni se alcanza con el teclado.
    assert.match(formulario, /class="rc-trampa" aria-hidden="true"[\s\S]*?name="confirmacion_interna" type="text" tabindex="-1"/);
    // Cada campo tiene su etiqueta.
    for (const id of ['nombre', 'documentoTipo', 'documento', 'contacto', 'correo', 'fecha', 'motivo', 'pedido']) {
      assert.ok(formulario.includes(`<label for="rc-${id}">`), `falta la etiqueta de ${id}`);
    }
    assert.ok(html.includes('<noscript>'));
  });

  test(`el aviso de datos en «${idioma}» va ANTES del formulario y de su botón, con el plazo de conservación, y el correo no es obligatorio`, () => {
    const html = sinEntidades(leer(archivo));
    const iForm = html.indexOf('<form');
    const iBoton = html.indexOf('class="rc-boton"');
    assert.ok(iForm > 0 && iBoton > iForm, 'no se encontró el formulario y su botón');
    for (const parrafo of TEXTOS[idioma].datos.texto) {
      const i = html.indexOf(parrafo);
      assert.ok(i >= 0, `falta en la página el párrafo «${parrafo.slice(0, 60)}»`);
      assert.ok(i < iForm, `el párrafo «${parrafo.slice(0, 60)}» está después del formulario`);
    }
    assert.ok(html.indexOf(`<h2>${TEXTOS[idioma].datos.titulo}</h2>`) < iForm, 'el título del aviso está después del formulario');
    const formulario = html.match(/<form[\s\S]*?<\/form>/)?.[0] ?? '';
    const correo = formulario.match(/<input\b[^>]*\sname="correo"[^>]*>/)?.[0] ?? '';
    assert.ok(correo.length > 0 && !/\srequired\b/.test(correo), 'el correo quedó como obligatorio en la página');
    const contacto = formulario.match(/<input\b[^>]*\sname="contacto"[^>]*>/)?.[0] ?? '';
    assert.ok(/\sautocomplete="off"/.test(contacto), 'el campo de teléfono o dirección sugiere sólo teléfonos');
    assert.ok(html.includes(TEXTOS[idioma].formulario.obligatorio));
  });

  test(`la página en «${idioma}» no promete un plazo propio, trae las fuentes de la ley y la política de privacidad`, () => {
    const html = leer(archivo);
    const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
    assert.ok(visible.includes(TEXTOS[idioma].plazo.titulo));
    // Sólo el plazo de la ley, entre paréntesis y con su artículo, puede nombrar un plazo; nada más de la página (ni el resto del párrafo del plazo).
    const citaLegal = /\([^)]*art\. 33[^)]*\)/;
    assert.ok(citaLegal.test(visible), 'falta la cita del plazo de la ley con su artículo');
    assert.ok(
      !/\b\d+\s*(h|horas?|hours?|d[ií]as?|days?|dias?|semanas?|weeks?|minutos?|minutes?)\b|d[ií]as h[aá]biles|business days|dias [uú]teis|en menos de|within \d|em at[eé]|quince|quinze|fifteen/i.test(visible.replace(citaLegal, ' ')),
      'promete un plazo',
    );
    for (const f of FUENTES_LEGALES) assert.ok(html.includes(`href="${f.url}"`), `falta la fuente ${f.clave}`);
    assert.ok(html.includes(CORREO_DE_SOPORTE));
    assert.ok(/href="(\/ec\/legal\/privacy\/|https:\/\/zymplo\.com\/(pt|en)\/legal\/privacy\/)"/.test(html), 'enlace a la política de privacidad de su idioma');
    assert.ok(!/plataforma|platform|software|soluci[oó]n|solu[cç][aã]o|solution|dashboard/i.test(visible), 'palabra vedada');
  });

  test(`la página en «${idioma}» enlaza a las otras dos versiones`, () => {
    const html = leer(archivo);
    for (const otro of ['es', 'pt', 'en'] as const) {
      if (otro === idioma) continue;
      assert.ok(html.includes(`href="${otro === 'es' ? '/ec/reclamos/' : `/ec/${otro}/reclamos/`}"`), `falta el enlace a «${otro}»`);
    }
  });
}

test('el pie de la web de Ecuador: el guion del enlace está UNA vez en cada portada y página de la web nueva de Ecuador, en los tres idiomas', () => {
  const paginas = ['ec/index.html', 'ec/pt/index.html', 'ec/en/index.html', 'ec/zymplo/index.html', 'ec/pt/zybiz/index.html', 'ec/en/zychat/index.html', 'index.html', 'pt/index.html', 'en/index.html'];
  for (const rel of paginas) {
    const html = leer(rel);
    assert.equal(html.split(`/*${MARCA_DEL_GUION_DE_RECLAMOS}*/`).length - 1, 1, `${rel}: el guion no está una sola vez`);
    assert.ok(html.includes(`</script><script>${GUION_DE_RECLAMOS}</script>`), `${rel}: no es el guion vigente`);
  }
  for (const idioma of ['es', 'pt', 'en'] as const) {
    assert.ok(GUION_DE_RECLAMOS.includes(ENLACE_DEL_PIE[idioma].texto) && GUION_DE_RECLAMOS.includes(ENLACE_DEL_PIE[idioma].href), `el guion no trae el enlace en «${idioma}»`);
  }
});

test('el pie de Astro de Ecuador trae el enlace y los de otros países no', () => {
  const fuente = readFileSync(join(process.cwd(), 'src/components/Footer/Footer.astro'), 'utf8');
  assert.ok(/slug === 'ec' && <li><a href=\{ENLACE_DEL_PIE\[idiomaDelTema\]\.href\}/.test(fuente));
  assert.equal(ENLACE_DEL_PIE.es.href, '/ec/reclamos/', 'el enlace del pie de Astro en español apunta a la página');
});

test('el punto del servidor está donde Pages lo busca y las rutas de Pages lo alcanzan', () => {
  const funcion = readFileSync(join(process.cwd(), 'functions/ec/api/reclamos.ts'), 'utf8');
  assert.match(funcion, /export async function onRequest\(/);
  assert.equal(PUNTO_DEL_SERVIDOR, '/ec/api/reclamos');
  const rutas = JSON.parse(leer('_routes.json')) as { include: string[]; exclude: string[] };
  // Sólo el punto del servidor invoca la función: si entrara todo el sitio, cada página gastaría invocaciones del plan.
  assert.deepEqual(rutas.include, ['/ec/api/*']);
  assert.ok(!rutas.exclude.some((e) => '/ec/api/reclamos'.startsWith(e.replace(/\*$/, ''))), 'las rutas de Pages dejan afuera al punto del servidor');
});

test('en el dist no hay una clave del servicio de correo ni el nombre de la variable donde vive', () => {
  for (const idioma of ['es', 'pt', 'en'] as const) {
    const html = leer(PAGINAS[idioma].archivo);
    assert.ok(!/re_[A-Za-z0-9]{20,}|RESEND_API_KEY|Bearer /.test(html));
  }
});
