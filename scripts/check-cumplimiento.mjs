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
 * «SET» en mayúsculas es la autoridad vieja de Paraguay salvo que el texto de al lado diga que es otra cosa. Se listan
 * las excepciones (inglés, SQL, código, botones) y no las formas de nombrarla, que no se terminan.
 */
const SET = new RegExp(
  [
    // Antes: frases hechas, rótulos de botón, claves de código y <button>.
    String.raw`(?<!\b(?:ALL|GET|TV|DATA|BOX|SKILL|CHARACTER|RESULT|READY,?|[Bb]ot[óo]n|[Bb]otão|[Bb]utton|[Tt]ecla) )`,
    String.raw`(?<!\b(?:type|action|op)["'\x60]?\s?[:=]\s?["'\x60])`,
    String.raw`(?<!<button(?:\s[^<>]*)?>\s?)`,
    String.raw`\bSET\b`,
    // Después: SQL, asignaciones, inglés.
    String.raw`(?!-(?:TOP|UP)\b|\s?=| (?:NULL|DEFAULT|UP|GO|NAMES|TRANSACTION|SESSION|LOCAL|YOUR|THE|AN?|IT|button|key|command|statement|clause|keyword)\b)`,
    String.raw`(?! [\w.]+\s?=)`,
    String.raw`(?!,? GO\b| of (?!(?:the )?(?:Paragua|[Tt]ax)))`,
  ].join(''),
);

/** El instituto de México se disolvió: contarlo es correcto; nombrarlo como autoridad vigente, no. */
const DISUELTO = String.raw`(?:disuelto|extinto|extinguido|dissolvido|dissolved|abolished)`;
const INAI = new RegExp(
  [
    String.raw`(?<!\b(?:[Ff]ormer|[Ee]x|[Aa]ntiguo|[Aa]ntigo|[Ee]xtinto|[Dd]isuelto|[Dd]efunct)[ -])`,
    String.raw`\b(?:INAI|Inai)\b`,
    String.raw`(?!\)?(?:,? (?:(?:que|which|that) )?(?:(?:fue|foi|was|ha sido|has been) )?| \()${DISUELTO}\b)`,
  ].join(''),
);

/** La Ley 1928 de Colombia es de 2018 (Convenio de Budapest) y se puede citar, con la fecha como venga. */
const FECHA = String.raw`(?:\d{1,2}[°º]? (?:de )?[a-zç]+ (?:de |del )?|[a-z]+ \d{1,2}(?:st|nd|rd|th)?,? (?:de )?)?2018\b`;
const LEY_1928 = new RegExp(
  [
    String.raw`\b(?:ley|lei|law)\s+(?:(?:n\.?\s?[°º]\.?|nro\.?|n[úu]m(?:ero|\.)?|no\.?|n\.|de)\s*)?1\.?928\b`,
    String.raw`(?!,?\s*(?:(?:de|del|of|\/)\s*|\(\s*)${FECHA}|\s*\(Colombia\))`,
  ].join(''),
  'i',
);

export const RETIRADOS = [
  ['RIRE', /\b(?:R\.?I\.?R\.?E|Rire)\b/],
  [
    'SET como oficina de impuestos de Paraguay (hoy es DNIT)',
    new RegExp(`${SET.source}|\\bS\\.E\\.T\\.|[Ss][Ee][Tt] [Dd][Ee] [Tt][Rr][Ii][Bb][Uu][Tt][Aa]|[Ss][Uu][Bb][Ss][Ee][Cc][Rr][Ee][Tt][Aa][Rr][IiÍí][Aa] [Dd][Ee] [Ee][Ss][Tt][Aa][Dd][Oo] [Dd][Ee] [Tt][Rr][Ii][Bb][Uu][Tt][Aa][Cc][Ii][OoÓó][Nn]`),
  ],
  ['INAI', INAI],
  ['Ley 1928', LEY_1928],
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
    .replace(/<br\s*\/?>/gi, ' ')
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
