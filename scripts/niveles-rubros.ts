/**
 * Cuántos rubros cubre Zymplo: el nivel de cada rubro y la cuenta que sale de él. Lo usan `generar-rubros.ts` (las dos partes
 * de `/todos-los-rubros/`), `check-rubros.ts` (la cifra de cada portada y de la lista) y `reexportar-web-nueva.sh` (el «+N rubros»).
 *
 * La lista es `rubros-niveles.csv` (columnas `rubro,nivel,en_web`) y lo que lee el armado, `rubros-niveles.json`, que sale de ella
 * con `npx tsx scripts/niveles-rubros.ts --regenerar`. Un rubro cuenta como cubierto sólo si tiene su página y es `N3`.
 * Termina con error si la lista cambió sin regenerar o si un rubro de la web no está en la lista.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INVESTIGADOS } from './rubros-investigados';

const NIVELES = ['N3', 'N2', 'N1', 'ninguno'] as const;
type Nivel = (typeof NIVELES)[number];
type Datos = { sha256_del_csv: string; filas: number; niveles: Record<string, Nivel> };

/**
 * Rubros con página que la lista todavía no mide: no tienen nivel, así que van con «los demás» y no cuentan. Se declaran a mano:
 * un rubro nuevo de la web sin nivel frena el armado, y uno de éstos que ya entró a la lista también.
 */
export const SIN_NIVEL: readonly string[] = [
  'administrador-de-bienes-de-terceros', 'agencia-de-medicion-y-estadistica', 'comercializadora-de-energia', 'consultoria-actuarial',
  'coqueria', 'custodia-de-titulos', 'desarrollo-de-apps-moviles', 'desarrollo-de-videojuegos', 'extraccion-de-marmol-y-granito',
  'extraccion-de-minerales-radiactivos', 'factoring-y-adelanto-de-cobros', 'fondo-de-inversion', 'generadora-de-energia',
  'registro-de-marcas-y-patentes-agente', 'relleno-sanitario-e-incineracion', 'riego-equipos-fabricacion', 'rodamientos-y-transmision',
  'satelite-y-telecom-especializada', 'siderurgia', 'sidra-y-vinos-de-frutas', 'soldador', 'tapiceria-y-alfombras-textiles',
  'torrefaccion-industrial-de-cafe', 'tractores-fabricacion', 'tubos-de-acero', 'vehiculos-de-defensa',
];

const CSV = join(process.cwd(), 'scripts', 'rubros-niveles.csv');
const JSON_ = join(process.cwd(), 'scripts', 'rubros-niveles.json');

function fallar(mensaje: string): never {
  console.error(`❌ niveles-rubros: ${mensaje}`);
  process.exit(1);
}

function leerCsv(): { datos: Datos; enWeb: Set<string> } {
  const texto = readFileSync(CSV, 'utf8');
  const [cabeza, ...filas] = texto.trimEnd().split('\n');
  if (cabeza !== 'rubro,nivel,en_web') fallar(`rubros-niveles.csv: la cabecera es «${cabeza}»`);
  const niveles: Record<string, Nivel> = {};
  const enWeb = new Set<string>();
  for (const fila of filas) {
    const [id, nivel, web, ...resto] = fila.split(',');
    if (!id || resto.length || !(NIVELES as readonly string[]).includes(nivel) || (web !== 'si' && web !== 'no')) fallar(`rubros-niveles.csv: fila mal «${fila}»`);
    if (id in niveles) fallar(`rubros-niveles.csv: «${id}» está dos veces`);
    niveles[id] = nivel as Nivel;
    if (web === 'si') enWeb.add(id);
  }
  return { datos: { sha256_del_csv: createHash('sha256').update(texto).digest('hex'), filas: filas.length, niveles }, enWeb };
}

/** El nivel de cada rubro con página y los ids cubiertos (N3), ya controlados. */
export function nivelesDeLaWeb(): { cubiertos: Set<string>; web: Set<string> } {
  const { datos, enWeb } = leerCsv();
  const guardado = JSON.parse(readFileSync(JSON_, 'utf8')) as Datos;
  if (JSON.stringify(guardado) !== JSON.stringify(datos)) fallar('rubros-niveles.csv cambió y rubros-niveles.json no se regeneró (npx tsx scripts/niveles-rubros.ts --regenerar)');
  const directorio = (JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'rubros-267.json'), 'utf8')) as { rubros: { id: string }[] }).rubros.map((r) => r.id);
  // `en_web` es la marca del directorio de las portadas.
  const sinMarca = directorio.filter((id) => !enWeb.has(id));
  const marcaDeMas = [...enWeb].filter((id) => !directorio.includes(id));
  if (sinMarca.length || marcaDeMas.length) fallar(`en_web no es el directorio: sin marca ${sinMarca.slice(0, 5).join(', ') || '—'}; marcados de más ${marcaDeMas.slice(0, 5).join(', ') || '—'}`);
  const web = new Set([...directorio, ...INVESTIGADOS.rubros.map((r) => r.id)]);
  const fuera = [...web].filter((id) => !(id in datos.niveles) && !SIN_NIVEL.includes(id));
  if (fuera.length) fallar(`${fuera.length} rubros de la web no están en la lista de niveles (${fuera.slice(0, 5).join(', ')})`);
  const viejos = SIN_NIVEL.filter((id) => id in datos.niveles || !web.has(id));
  if (viejos.length) fallar(`SIN_NIVEL tiene rubros que ya están en la lista o que la web no tiene (${viejos.slice(0, 5).join(', ')})`);
  const cubiertos = new Set([...web].filter((id) => datos.niveles[id] === 'N3'));
  if (!cubiertos.size) fallar('ningún rubro de la web es N3');
  return { cubiertos, web };
}

if (process.argv[1]?.endsWith('niveles-rubros.ts')) {
  if (process.argv[2] === '--regenerar') writeFileSync(JSON_, `${JSON.stringify(leerCsv().datos, null, 1)}\n`);
  // Sin argumentos imprime la cuenta: la lee `reexportar-web-nueva.sh`.
  else console.log(nivelesDeLaWeb().cubiertos.size);
}
