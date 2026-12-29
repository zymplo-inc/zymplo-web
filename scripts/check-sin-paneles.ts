/**
 * Candado de D-WEB-PANEL-1. Corre al final de `npm run build`, sobre `dist/`.
 *
 *   1. Bajo `/app/` sólo puede haber la pantalla de ingreso (es, pt y en: las tres tienen que salir) y la redirección al
 *      inicio de cada panel de muestra.
 *      Cualquier otra página es un panel que volvió (o uno nuevo).
 *   2. Ninguna página bajo `/app/` muestra cifras fijas (importes, porcentajes u horas).
 *   3. Ninguna página fuera de los documentos legales muestra el nombre y apellido de una persona del equipo. Los
 *      nombres se leen de los datos estructurados `Person` del código: este archivo no escribe ninguno.
 *
 * Qué NO ve: un nombre de alguien que no figure en esos datos, fuera de `/app/`.
 *
 * Sale con 0 (bien), 1 (está mal) o 2 (no pude medir).
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { PANELES_DE_MUESTRA } from '../src/data/paneles-de-muestra';

const RAIZ = process.cwd();
const DIST = join(RAIZ, 'dist');
const INGRESOS = ['app/login/index.html', 'pt/app/login/index.html', 'en/app/login/index.html'];
const CON_PERSONAS_DECLARADAS = ['src/pages/index.astro', 'src/layouts/CountryLayout.astro'];
const CIFRA_FIJA = /(?:₲|R\$|US\$|S\/|\$|€|Gs\.?)\s?\d|\d\s?(?:%|₲|€)|\b\d{1,2}:\d{2}\b|\b\d{1,3}(?:\.\d{3})+\b/;

function noPude(motivo: string): never {
  console.error(`⚠️  check-sin-paneles: NO PUDE MEDIR · ${motivo}`);
  process.exit(2);
}

const recorrer = (dir: string): string[] =>
  readdirSync(dir).flatMap((nombre) => {
    const p = join(dir, nombre);
    return statSync(p).isDirectory() ? recorrer(p) : [p];
  });

const textoVisible = (html: string): string =>
  html
    .replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

const sinAcentos = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

if (!existsSync(join(DIST, 'index.html'))) noPude('no existe dist/index.html (correr `astro build` antes)');

const nombres = new Set<string>();
for (const fuente of CON_PERSONAS_DECLARADAS) {
  if (!existsSync(join(RAIZ, fuente))) noPude(`no existe ${fuente}`);
  for (const m of readFileSync(join(RAIZ, fuente), 'utf8').matchAll(/"@type":\s*"Person",\s*name:\s*"([^"]+)"/g))
    nombres.add(m[1]);
}
if (nombres.size === 0) noPude('no encontré ningún `Person` en el código: la regla de nombres quedaría vacía');

const paginas = recorrer(DIST)
  .filter((a) => a.endsWith('.html'))
  .map((a) => ({ ruta: relative(DIST, a).split(sep).join('/'), html: readFileSync(a, 'utf8') }));

const problemas: string[] = [];
const redirecciones = new Set(PANELES_DE_MUESTRA.map((p) => `app/${p}/index.html`));

for (const ruta of redirecciones) {
  const pagina = paginas.find((p) => p.ruta === ruta);
  if (!pagina) problemas.push(`${ruta}: falta la redirección (sin ella lo publicado no se reemplaza)`);
  else if (!/<meta http-equiv="refresh" content="0;url=(?:https:\/\/zymplo\.com)?\/">/.test(pagina.html))
    problemas.push(`${ruta}: no es una redirección al inicio`);
}

for (const { ruta, html } of paginas) {
  const texto = textoVisible(html);
  if (/(?:^|\/)app\//.test(ruta)) {
    if (!INGRESOS.includes(ruta) && !redirecciones.has(ruta)) problemas.push(`${ruta}: página bajo /app/ que no está permitida`);
    const cifra = texto.match(CIFRA_FIJA);
    if (cifra && !redirecciones.has(ruta)) problemas.push(`${ruta}: cifra fija bajo /app/ («${cifra[0]}»)`);
  }
  if (/(?:^|\/)(?:legal\/|privacy\/|terms\/)/.test(ruta)) continue;
  const plano = sinAcentos(texto);
  // El nombre hallado no se imprime: el registro del armado tampoco tiene que llevarlo.
  if ([...nombres].some((n) => plano.includes(sinAcentos(n))))
    problemas.push(`${ruta}: muestra el nombre propio de una persona del equipo`);
}

for (const ingreso of INGRESOS)
  if (!existsSync(join(DIST, ingreso))) problemas.push(`${ingreso}: falta la pantalla de ingreso`);

if (!existsSync(join(RAIZ, 'public', '_redirects'))) noPude('no existe public/_redirects');
const reglas = readFileSync(join(RAIZ, 'public', '_redirects'), 'utf8').split('\n');
for (const panel of PANELES_DE_MUESTRA)
  for (const origen of [`/app/${panel}`, `/app/${panel}/`])
    if (!reglas.includes(`${origen} / 301`)) problemas.push(`public/_redirects: falta «${origen} / 301»`);

if (problemas.length) {
  console.error(`❌ check-sin-paneles: ${problemas.length} problema(s)`);
  for (const p of problemas.slice(0, 20)) console.error(`   ${p}`);
  process.exit(1);
}
console.log(`check-sin-paneles: ${paginas.length} páginas miradas · ${redirecciones.size} paneles redirigidos · ${nombres.size} nombres vigilados`);
