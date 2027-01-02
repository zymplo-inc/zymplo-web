/**
 * Los rubros que se pueden usar hoy, que son los únicos que la web muestra.
 *
 * La lista y la fecha salen de `src/data/rubros-usables.json`, que escribe el medidor (zymplo-hq,
 * `scripts/rubros/medir_rubros_usables.py`): para actualizar la web se copian de esa salida sólo `medido`, `rama`, `sha`, `total` y
 * `rubros` (este repo es público) y se arma. Ningún número de rubros
 * se escribe a mano (lo controla `check-numero-de-rubros.ts`). `RUBROS_USABLES_JSON=<ruta>` arma con otro archivo (pruebas).
 *
 * Los nombres de los 267 rubros que la web ya publicaba salen de la exportación (`web-nueva/`); los demás, de
 * `src/data/catalogo-de-rubros.json`. Si el medidor trae un rubro que no está en ninguno de los dos, el armado termina con error.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Idioma } from './portales-rubros';

function fallar(mensaje: string): never {
  console.error(`❌ rubros-usables: ${mensaje}`);
  process.exit(1);
}

const leer = <T>(ruta: string): T => {
  try {
    return JSON.parse(readFileSync(ruta, 'utf8')) as T;
  } catch (e) {
    fallar(`no se pudo leer ${ruta} (NO_PUDE_MEDIR): ${(e as Error).message}`);
  }
};

type Medicion = { medido: string; rama: string; sha: string; total: number; rubros: { slug: string }[] };
export type Nuevo = { familia: string; caso: string; n: Record<Idioma, string>; b: Record<Idioma, string>; porPais?: Partial<Record<Idioma, Record<string, string>>> };
type Catalogo = { familias: Record<string, { icono: string; nombre: Record<Idioma, string> }>; rubros: Record<string, Nuevo> };

const RUTA = resolve(process.env.RUBROS_USABLES_JSON || join(process.cwd(), 'src', 'data', 'rubros-usables.json'));
const medicion = leer<Medicion>(RUTA);
export const CATALOGO = leer<Catalogo>(join(process.cwd(), 'src', 'data', 'catalogo-de-rubros.json'));
/** Los que la web ya publicaba: tienen página (o redirección) en todas las portadas. */
export const PUBLICADOS = new Set(leer<{ rubros: { id: string }[] }>(join(process.cwd(), 'scripts', 'rubros-267.json')).rubros.map((r) => r.id));

if (!Array.isArray(medicion.rubros) || !medicion.rubros.length) fallar('la medición no trae rubros (NO_PUDE_MEDIR: no se publica un 0)');
export const USABLES = new Set(medicion.rubros.map((r) => r.slug));
export const TOTAL = medicion.total;
if (USABLES.size !== medicion.rubros.length || TOTAL !== medicion.rubros.length) fallar(`total ${TOTAL}, filas ${medicion.rubros.length}, distintos ${USABLES.size}: no coinciden`);
const sinNombre = [...USABLES].filter((id) => !PUBLICADOS.has(id) && !CATALOGO.rubros[id]);
if (sinNombre.length) fallar(`sin nombre en la web ni en el catálogo: ${sinNombre.join(', ')}`);

/** Publicados que hoy no se pueden usar: su dirección lleva a la lista. */
export const FUERA = [...PUBLICADOS].filter((id) => !USABLES.has(id));
/** Usables que la web no publicaba: una sola página por idioma, en el dominio principal. */
export const NUEVOS = [...USABLES].filter((id) => !PUBLICADOS.has(id)).sort();

const cuando = new Date(medicion.medido);
if (Number.isNaN(cuando.getTime())) fallar(`«medido» no es una fecha: ${medicion.medido}`);
// Una fecha sin hora es ese día; con hora, el día que era en Asunción.
const [anio, mes, dia] = (/^\d{4}-\d{2}-\d{2}$/.test(medicion.medido) ? medicion.medido : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Asuncion' }).format(cuando))
  .split('-')
  .map(Number);
const MESES: Record<Idioma, string[]> = {
  es: 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' '),
  pt: 'jan fev mar abr mai jun jul ago set out nov dez'.split(' '),
  en: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
};
export const FECHA: Record<Idioma, string> = {
  es: `${dia}-${MESES.es[mes - 1]}-${anio}`,
  pt: `${dia}-${MESES.pt[mes - 1]}-${anio}`,
  en: `${dia} ${MESES.en[mes - 1]} ${anio}`,
};
// Dice lo que se midió y nada más: las funciones que el rubro necesita están activadas. Nadie probó cada rubro de punta a punta.
export const FRASE: Record<Idioma, string> = {
  es: `${TOTAL} ${TOTAL === 1 ? 'rubro con las funciones que necesita ya activadas' : 'rubros con las funciones que necesitan ya activadas'} · medido el ${FECHA.es}`,
  pt: `${TOTAL} ${TOTAL === 1 ? 'ramo com as funções necessárias já ativadas' : 'ramos com as funções necessárias já ativadas'} · medido em ${FECHA.pt}`,
  en: `${TOTAL} ${TOTAL === 1 ? 'trade with the features it needs already turned on' : 'trades with the features they need already turned on'} · measured on ${FECHA.en}`,
};

/** El nombre de un rubro nuevo tal como lo lee alguien de ese país. */
export const nombreDe = (id: string, idioma: Idioma, pais = 'otro') => CATALOGO.rubros[id].porPais?.[idioma]?.[pais] ?? CATALOGO.rubros[id].n[idioma];

/** Las sugerencias y los ejemplos de la primera pantalla: sólo rubros usables que la web ya publicaba, y si no alcanzan, de los nuevos. */
const PREFERIDOS = ['limpieza', 'cuidado-de-ninos', 'agricultura', 'musicos', 'escuela-de-manejo'];
export const SUGERIDOS = [...new Set([...PREFERIDOS.filter((id) => USABLES.has(id)), ...[...USABLES].filter((id) => PUBLICADOS.has(id)).sort(), ...NUEVOS])].slice(0, 5);
