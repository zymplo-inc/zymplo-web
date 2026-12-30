/**
 * La ficha de un rubro (`web-nueva/fichas/<id>.json`): lo que Zymplo le resuelve a ESE rubro, en es, pt y en.
 * La leen `generar-rubros.ts` (arma la página) y `check-rubros.ts` (la controla). Un rubro sin ficha queda con la página de su caso.
 *
 * Forma: `{ id, textos: { es, pt, en }, voseo, sin_nota? }`.
 *  - `voseo`: sólo lo que cambia del `es` para los países de vos (`voseo-de-las-paginas.ts`); en una lista, `{}` es «igual».
 *  - `sin_nota`: pares `[buscar, poner]` por idioma, para quien está en un país sin ruta de nota (`alcanceHoy.ts`). Ahí, además,
 *    no va la fila de factura y la pregunta que la nombra se cambia por la de `src/data/textosDeFicha.json`.
 *
 * Lo que se da como «hoy» depende del país de la página. Fuera de Brasil (`br`) la fila de cobro por enlace sale «en camino»,
 * con el texto de `textosDeFicha.json`, y en portugués la nota se llama «fatura».
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PAISES_DE_VOS } from './voseo-de-las-paginas';
import { PAISES_SIN_RUTA_DE_NOTA } from '../src/data/alcanceHoy';
import TEXTOS from '../src/data/textosDeFicha.json';
import type { Idioma } from './portales-rubros';

export type Fila = { funcion: string; titulo: string; texto: string; herramienta: string; ejemplo: { persona: string; zymplo: string }; estado: 'hoy' | 'en_camino' };
export type Textos = {
  persona: string;
  titulo: string;
  bajada: string;
  dolores: { titulo: string; texto: string }[];
  resuelve: Fila[];
  viene: { titulo: string; texto: string }[];
  preguntas: { p: string; r: string }[];
  cta: string;
};
export type Ficha = { id: string; textos: Record<Idioma, Textos>; voseo: Record<string, unknown> | null; sin_nota?: Partial<Record<Idioma, [string, string][]>> };

export const carpetaDeFichas = () => process.env.FICHAS_DIR || join(process.cwd(), 'web-nueva', 'fichas');

export function leerFichas(carpeta = carpetaDeFichas()): Map<string, Ficha> {
  const fichas = new Map<string, Ficha>();
  if (!existsSync(carpeta)) return fichas;
  for (const nombre of readdirSync(carpeta).filter((n) => n.endsWith('.json')).sort()) {
    fichas.set(nombre.slice(0, -5), JSON.parse(readFileSync(join(carpeta, nombre), 'utf8')) as Ficha);
  }
  return fichas;
}

const NOMBRA_NOTA = /factur|fatur|invoic|nota fiscal/i;

/** Pone `cambios` encima de `base` (objetos por clave, listas por posición). */
function encima<T>(base: T, cambios: unknown): T {
  if (cambios === undefined || cambios === null) return base;
  if (Array.isArray(base)) return base.map((x, i) => encima(x, (cambios as unknown[])[i])) as T;
  if (typeof base === 'object') return Object.fromEntries(Object.entries(base as object).map(([k, v]) => [k, encima(v, (cambios as Record<string, unknown>)[k])])) as T;
  return cambios as T;
}

const enCadaTexto = <T>(o: T, f: (t: string) => string): T =>
  (typeof o === 'string'
    ? f(o)
    : Array.isArray(o)
      ? o.map((x) => enCadaTexto(x, f))
      : o && typeof o === 'object'
        ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enCadaTexto(v, f)]))
        : o) as T;

/** Lo que dice la ficha a quien lee en `idioma` desde `pais` (`otro` = sin país). */
export function textosPara(ficha: Ficha, idioma: Idioma, pais: string): Textos {
  let t = ficha.textos[idioma];
  if (idioma === 'es' && PAISES_DE_VOS.includes(pais)) t = encima(t, ficha.voseo);
  if ((PAISES_SIN_RUTA_DE_NOTA as readonly string[]).includes(pais)) t = sinRutaDeNota(ficha, idioma, t);
  return pais === PAIS_DE_PIX ? t : fueraDeBrasil(idioma, t);
}

/** El único país donde la ficha puede dar el cobro por enlace como «hoy» y nombrar Pix. */
export const PAIS_DE_PIX = 'br';

function fueraDeBrasil(idioma: Idioma, t: Textos): Textos {
  const resuelve = t.resuelve.map((r): Fila => (r.funcion === 'cobro_link' ? { ...r, ...TEXTOS[idioma].enlaceEnCamino, estado: 'en_camino' } : r));
  const salida = { ...t, resuelve };
  return idioma === 'pt' ? enCadaTexto(salida, (x) => x.replace(/notas fiscais/gi, 'faturas').replace(/nota fiscal/gi, 'fatura')) : salida;
}

function sinRutaDeNota(ficha: Ficha, idioma: Idioma, t: Textos): Textos {
  for (const [buscar, poner] of ficha.sin_nota?.[idioma] ?? []) t = enCadaTexto(t, (x) => x.split(buscar).join(poner));
  let cambiada = false;
  return {
    ...t,
    resuelve: t.resuelve.filter((r) => r.funcion !== 'facturacion_fiscal'),
    viene: t.viene.filter((v) => !NOMBRA_NOTA.test(`${v.titulo} ${v.texto}`)),
    preguntas: t.preguntas.flatMap((q) => {
      if (!NOMBRA_NOTA.test(`${q.p} ${q.r}`)) return [q];
      if (cambiada) return [];
      cambiada = true;
      return [TEXTOS[idioma].sinNota];
    }),
  };
}

/* ── El control ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Lo único que una ficha puede dar como «hoy», por herramienta: lo que la web ya publica de cada una y la app hace.
 * ZyCall y ZyMAP no tienen ninguna fila que se pueda dar como de hoy desde una ficha; el stock tampoco.
 */
export const RESPALDO_DE_HOY: Record<string, readonly string[]> = {
  Zymplo: ['agenda', 'recordatorios', 'cobranza', 'cobro_link', 'credito_fiado', 'finanzas', 'compras', 'proveedores', 'clientes', 'historial_cliente', 'documentos', 'recibos', 'facturacion_fiscal', 'captacion_leads', 'reportes', 'tareas', 'ventas', 'app_movil', 'whatsapp'],
  ZyChat: ['chat_mensajes', 'whatsapp', 'captacion_leads', 'clientes', 'historial_cliente', 'recordatorios', 'tareas'],
  ZyBiz: ['ventas', 'compras', 'clientes', 'proveedores'],
  ZyCall: [],
  ZyMAP: [],
};

export const PROHIBIDAS: RegExp = new RegExp(
  '(?<![\\p{L}])(' +
    [
      'erps?', 'crms?', 'saas', 'plataformas?', 'platforms?', 'soluci[oó]n', 'soluciones', 'solu[cç][aã]o', 'solu[cç][oõ]es', 'solutions?',
      'dashboards?', 'pipelines?', 'kpis?', 'softwares?', 'sistemas?', 'systems?', 'gesti[oó]n empresarial', 'gest[aã]o empresarial',
      'empresari[oa]s?', 'empres[aá]ri[oa]s?', 'emprendedor(?:es|as?)?', 'empreendedor(?:es|as?)?', 'entrepreneurs?',
      'pantalla de ejemplo', 'escena ilustrativa', 'por demostraci[oó]n', 'copiar enlace', 'mand[aá]rmelo', 'copiar el mensaje',
      'ejemplos?', 'exemplos?', 'examples?', 'demostraci[oó]n', 'demonstra[cç][aã]o', 'demonstrations?', 'ilustrativ[oa]s?', 'illustrative',
    ].join('|') +
    ')(?![\\p{L}])',
  'iu',
);
/** Ni precios, ni montos, ni teléfonos, ni asteriscos. */
const MONTOS = /[$€£₲*]|\d{5,}|\d[\d.,]*\s?(?:reais|pesos|d[oó]lares|dollars|guaran[ií]es|euros|bolivianos|soles)/i;

/** Lo que sólo existe en Brasil. «boleto» se mira en portugués: en español es otra cosa (una entrada, una compraventa). */
const DE_BRASIL: Record<Idioma, RegExp> = {
  es: /\b(pix|cnpj|cpf|nfs-?e|lgpd)\b/i,
  pt: /\b(pix|cnpj|cpf|nfs-?e|lgpd|boletos?|notas? fisca(l|is))\b/i,
  en: /\b(pix|cnpj|cpf|nfs-?e|lgpd)\b/i,
};

const lleno = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const largo = (t: string) => [...t].length;

/** Lo que se ve de unos textos (sin los nombres de función ni el estado). */
function visibles(t: Textos): string[] {
  return [
    t.persona, t.titulo, t.bajada, t.cta,
    ...t.dolores.flatMap((d) => [d.titulo, d.texto]),
    ...t.resuelve.flatMap((r) => [r.titulo, r.texto, r.ejemplo.persona, r.ejemplo.zymplo]),
    ...t.viene.flatMap((v) => [v.titulo, v.texto]),
    ...t.preguntas.flatMap((q) => [q.p, q.r]),
  ];
}

function forma(t: unknown): string[] {
  const x = t as Partial<Textos> | undefined;
  if (!x || typeof x !== 'object') return ['falta el idioma'];
  const mal: string[] = [];
  for (const k of ['persona', 'titulo', 'bajada', 'cta'] as const) if (!lleno(x[k])) mal.push(`falta «${k}»`);
  const lista = (nombre: string, v: unknown, min: number, max: number, campos: (o: any) => unknown[]) => {
    if (!Array.isArray(v) || v.length < min || v.length > max) mal.push(`«${nombre}» tiene que traer de ${min} a ${max}`);
    else if (!v.every((o) => o && campos(o).every(lleno))) mal.push(`«${nombre}» tiene un campo vacío`);
  };
  lista('dolores', x.dolores, 3, 3, (o) => [o.titulo, o.texto]);
  lista('resuelve', x.resuelve, 5, 8, (o) => [o.funcion, o.titulo, o.texto, o.herramienta, o.ejemplo?.persona, o.ejemplo?.zymplo, o.estado]);
  lista('viene', x.viene, 0, 3, (o) => [o.titulo, o.texto]);
  lista('preguntas', x.preguntas, 3, 3, (o) => [o.p, o.r]);
  return mal;
}

/** Lo que está mal en las fichas. `ids` son los rubros que existen en la web. */
export function revisarFichas(fichas: Map<string, Ficha>, ids: ReadonlySet<string>): string[] {
  const problemas: string[] = [];
  const titulos = new Map<string, string>();
  for (const [id, ficha] of fichas) {
    const mal = (que: string) => problemas.push(`ficha «${id}»: ${que}`);
    if (ficha.id !== id) mal(`dice ser «${ficha.id}»`);
    if (!ids.has(id)) mal('no es un rubro de la web');
    const idiomas = ['es', 'pt', 'en'] as const;
    const rotos = idiomas.flatMap((i) => forma(ficha.textos?.[i]).map((q) => `${i}: ${q}`));
    if (rotos.length) {
      rotos.forEach(mal);
      continue;
    }
    const filas = (i: Idioma) => JSON.stringify(ficha.textos[i].resuelve.map((r) => [r.funcion, r.herramienta, r.estado]));
    if (filas('pt') !== filas('es') || filas('en') !== filas('es')) mal('«resuelve» no es el mismo en los tres idiomas');
    for (const i of idiomas) {
      for (const r of ficha.textos[i].resuelve) {
        if (r.estado !== 'hoy' && r.estado !== 'en_camino') mal(`${i}: estado «${r.estado}»`);
        if (!(r.herramienta in RESPALDO_DE_HOY)) mal(`${i}: herramienta «${r.herramienta}»`);
        else if (r.estado === 'hoy' && !RESPALDO_DE_HOY[r.herramienta].includes(r.funcion)) mal(`${i}: «hoy» sin respaldo («${r.funcion}» con ${r.herramienta})`);
      }
      // Lo que de verdad se lee: sin país, con voseo y en los países sin ruta de nota.
      const vistos = new Set<string>();
      for (const pais of ['otro', ...PAISES_DE_VOS, ...PAISES_SIN_RUTA_DE_NOTA]) {
        const t = textosPara(ficha, i, pais);
        if (largo(t.titulo) > 70) vistos.add(`${i}: título de ${largo(t.titulo)} letras (máximo 70)`);
        if (largo(t.bajada) > 160) vistos.add(`${i}: bajada de ${largo(t.bajada)} letras (máximo 160)`);
        for (const texto of visibles(t)) {
          const palabra = texto.match(PROHIBIDAS)?.[0] ?? texto.match(MONTOS)?.[0];
          if (palabra) vistos.add(`${i}: palabra o signo prohibido «${palabra}»`);
          const deBrasil = pais === PAIS_DE_PIX ? undefined : texto.match(DE_BRASIL[i])?.[0];
          if (deBrasil) vistos.add(`${i}: «${deBrasil}» fuera de Brasil`);
        }
      }
      vistos.forEach(mal);
      const titulo = `${i}:${ficha.textos[i].titulo.toLowerCase()}`;
      if (titulos.has(titulo)) mal(`${i}: repite el título de «${titulos.get(titulo)}»`);
      titulos.set(titulo, id);
    }
  }
  return problemas;
}
