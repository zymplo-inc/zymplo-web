/**
 * Organismos y leyes equivocados que ya se sacaron de la web: que no vuelvan, ni a la fuente de las páginas ni a dist/.
 *
 *   node scripts/check-cumplimiento.mjs            (después de «astro build»; corre al final de «npm run build»)
 *
 * web-nueva/ sólo se lee: si falla ahí, se corrige en su fuente y se exporta de nuevo.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * «SET» suelto también es código e inglés («ALL SET», «SET NULL»): sólo cuenta si está solo en su celda, cadena o
 * tramo de lista, si lo precede un artículo o preposición de organismo, o si lo sigue Paraguay o SIFEN.
 */
const SET = new RegExp(
  [
    String.raw`(?:^|[>·|/(\["'“:])\s*(?:[Ee]x[- ])?SET\s*(?:$|[<·|/)\]"'”.,;])`,
    String.raw`(?:\b(?:[Ll]a|[Aa]nte|[Dd]el?|[Pp]or|[Nn]a|[Dd]a|[Pp]ela|[Tt]he|[Ww]ith|[Bb]y|(?:[Pp]erante|[Pp]ara|[Cc]om) a)|à) SET\b(?![-=]| ?=)`,
    String.raw`\bSET\b(?= ?\(?(?:(?:de|do|of) )?(?:Paragua[yi]|SIFEN)\b)`,
  ].join('|'),
);

export const RETIRADOS = [
  ['RIRE', /\b(?:R\.?I\.?R\.?E|Rire)\b/],
  [
    'SET como oficina de impuestos de Paraguay (hoy es DNIT)',
    new RegExp(`${SET.source}|[Ss][Ee][Tt] [Dd][Ee] [Tt][Rr][Ii][Bb][Uu][Tt][Aa]|[Ss][Uu][Bb][Ss][Ee][Cc][Rr][Ee][Tt][Aa][Rr][IiÍí][Aa] [Dd][Ee] [Ee][Ss][Tt][Aa][Dd][Oo] [Dd][Ee] [Tt][Rr][Ii][Bb][Uu][Tt][Aa][Cc][Ii][OoÓó][Nn]`),
  ],
  // Contar que el instituto se disolvió es correcto; nombrarlo como autoridad vigente, no.
  ['INAI', /\b(?:INAI|Inai)\b(?!\)?,? (?:fue|foi|was) (?:disuelto|extinto|dissolvido|dissolved|abolished))/],
  // La Ley 1928 de 2018 de Colombia (Convenio de Budapest) existe y se puede citar.
  [
    'Ley 1928',
    /\b(?:ley|lei|law)\s+(?:(?:n\.?\s?[°º]|nro\.?|n[úu]m\.?|no\.?|n\.|de)\s*)?1\.?928\b(?!\s*(?:(?:de|of|\/)\s*2018|\(Colombia\)))/i,
  ],
];
export const CARPETAS = ['dist', 'src', 'public', 'web-nueva'];

const ENTIDADES = { nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Iacute: 'Í', Oacute: 'Ó', ordm: 'º', deg: '°', middot: '·' };

/** Lo que se lee en pantalla: entidades resueltas, sin etiquetas de línea y con los saltos como un espacio. */
function comoSeLee(texto) {
  return texto
    .replace(/&#(x?)([0-9a-f]+);/gi, (todo, hex, n) => {
      const codigo = parseInt(n, hex ? 16 : 10);
      return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : todo;
    })
    .replace(/&([a-z]+);/gi, (todo, nombre) => ENTIDADES[nombre] ?? todo)
    .replace(/<\/?(?:strong|b|em|i|u|span|sup|a|mark|small|abbr)(?:\s[^<>]*)?>/gi, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ');
}

export function retiradosEn(texto) {
  const limpio = comoSeLee(texto);
  return RETIRADOS.filter(([, patron]) => patron.test(limpio)).map(([nombre]) => nombre);
}

/** Recorre las carpetas y devuelve los hallazgos. Una carpeta que falta es un error: no se midió. */
export function revisar(raiz, carpetas = CARPETAS) {
  const hallazgos = [];
  let archivos = 0;
  for (const carpeta of carpetas) {
    const base = join(raiz, carpeta);
    if (!existsSync(base)) throw new Error(`falta ${carpeta}/: no se midió (dist/ sale de «npm run build»)`);
    for (const e of readdirSync(base, { recursive: true, withFileTypes: true })) {
      if (!e.isFile()) continue;
      const ruta = join(e.parentPath, e.name);
      const bytes = readFileSync(ruta);
      if (bytes.includes(0)) continue; // imagen, video o letra
      archivos++;
      for (const nombre of retiradosEn(bytes.toString('utf8'))) hallazgos.push(`${relative(raiz, ruta)}: ${nombre}`);
    }
  }
  return { archivos, hallazgos };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { archivos, hallazgos } = revisar(process.cwd());
  if (hallazgos.length) {
    console.error(`check-cumplimiento: volvió algo que ya se había sacado\n  ${hallazgos.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`check-cumplimiento: ${archivos} archivos de texto, sin organismos ni leyes retirados`);
}
