/**
 * Candado de los arreglos del barrido del 29-dic. Corre al final de `npm run build`, sobre `dist/`.
 *
 *   1. El material interno de campaña no se publica: nada bajo `social/`, y `/social` redirige al inicio.
 *   2. Los términos de cada país enlazan a los planes de la portada de ese país, en su idioma, y no a `/precios/`.
 *   3. El ingreso existe en es, pt y en, cada uno con sus textos (los de la tabla `INGRESO`) y con el mismo
 *      servicio, y su campo de teléfono tiene un patrón que el navegador acepta y que frena lo que no es un número.
 *   4. Los términos en español no dicen «forever free».
 *   5. Ni la página de cumplimiento ni otro archivo de texto publicado anuncia lo que todavía no está («Portugal, pronto»).
 *   6. Las páginas de vuelta del pago existen en es, pt y en, con noindex y su texto exacto; las del cliente de
 *      un negocio no llevan ningún enlace y las demás tienen el botón a WhatsApp.
 *
 * Si cambia un texto del ingreso, cambia también en `INGRESO`: la tabla está escrita acá a propósito, porque
 * leerla del mismo componente daría por bueno un texto puesto en el idioma equivocado.
 *
 * Uso: tsx scripts/check-barrido.ts [carpeta]   (por defecto, dist)
 * Sale con 0 (bien), 1 (está mal) o 2 (no pude medir).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { LEGAL_COUNTRY_SLUGS } from '../src/data/countries';

const DIST = resolve(process.argv[2] ?? 'dist');

function noPude(motivo: string): never {
  console.error(`⚠️  check-barrido: NO PUDE MEDIR · ${motivo}`);
  process.exit(2);
}
if (!existsSync(join(DIST, 'index.html'))) noPude(`no existe ${DIST}/index.html (correr el armado antes)`);

const archivos = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)]));
const todos = archivos(DIST).map((f) => relative(DIST, f).replaceAll('\\', '/'));
const problemas: string[] = [];
const leer = (ruta: string): string | undefined => {
  if (!existsSync(join(DIST, ruta))) {
    problemas.push(`${ruta}: no existe`);
    return undefined;
  }
  return readFileSync(join(DIST, ruta), 'utf8');
};
const idiomaDe = (html: string) => html.match(/<html\b[^>]*\blang="([a-z]{2})/i)?.[1].toLowerCase() ?? '';

const DOMINIO = String.raw`(?:https?:)?(?://(?:[a-z0-9-]+\.)*zymplo\.com)?`;
const enlaceA = (camino: string) => new RegExp(String.raw`<a\b[^>]*\shref="${DOMINIO}${camino}(?:[/?#][^"]*)?"`, 'i');
const A_SOCIAL = enlaceA('/social');
const A_PRECIOS = enlaceA(String.raw`(?:/[a-z]{2})?/precios`);
const titulo = (texto: string) => texto.match(/<title>([^<]*)<\/title>/i)?.[1];

// Los títulos del material interno: si aparecen publicados, es el mismo material con otro nombre u otra carpeta.
const INTERNO = resolve('interno/social');
const titulosInternos = existsSync(INTERNO)
  ? archivos(INTERNO).flatMap((f) => readFileSync(f, 'utf8').match(/^const title = '([^']+)';/m)?.[1] ?? [])
  : [];
if (titulosInternos.length === 0) noPude('no encontré los títulos del material interno en interno/social/');

// 1 · material interno
for (const ruta of todos.filter((r) => /(^|\/)social\//.test(r))) problemas.push(`${ruta}: material interno publicado`);
const reglas = (leer('_redirects') ?? '').split('\n');
for (const origen of ['/social', '/social/*'])
  if (!reglas.includes(`${origen} / 301`)) problemas.push(`_redirects: falta «${origen} / 301»`);

for (const ruta of todos.filter((r) => r.endsWith('.html'))) {
  const html = readFileSync(join(DIST, ruta), 'utf8');
  if (titulosInternos.includes(titulo(html) ?? '')) problemas.push(`${ruta}: material interno publicado`);
  if (A_SOCIAL.test(html)) problemas.push(`${ruta}: enlaza al material interno (/social)`);
  if (A_PRECIOS.test(html)) problemas.push(`${ruta}: enlaza a /precios/, que redirige a la portada`);
}

// 2 · términos → planes
let enlaces = 0;
for (const pais of LEGAL_COUNTRY_SLUGS) {
  const ruta = `${pais}/legal/terms/index.html`;
  const terminos = leer(ruta);
  const portada = leer(`${pais}/index.html`);
  if (!terminos || !portada) continue;
  // Sólo el texto del documento: el pie ya trae su propio enlace a los planes y taparía la falta de éste.
  const cuerpo = terminos.split(/<footer\b/i)[0];
  if (!cuerpo.includes(`href="https://${pais}.zymplo.com/#precios"`)) problemas.push(`${ruta}: no enlaza a los planes de su país`);
  else enlaces++;
  if (!/\sid="precios"/.test(portada)) problemas.push(`${pais}/index.html: la portada no tiene la sección de planes`);
  if (idiomaDe(portada) !== idiomaDe(terminos))
    problemas.push(`${ruta}: la portada de destino está en otro idioma (${idiomaDe(portada)} ≠ ${idiomaDe(terminos)})`);
}

// 3 · ingreso
const SELECTOR = 'Español Português English';
const INGRESO = [
  {
    ruta: 'app/login', idioma: 'es', titulo: 'Zymplo · Login', descripcion: 'Acceso a tu cuenta Zymplo',
    saludo: 'Bienvenido', bajada: 'Te mandamos un link a tu WhatsApp · 1 tap y entrás', boton: 'Mandame el link', volver: '← Volver',
    mandando: 'Mandando...', listo: 'Listo · revisá tu WhatsApp · te llegó un mensaje del bot Zymplo con el link',
    enviado: 'Link enviado ✓', error: 'Error · probá de nuevo en unos segundos', 'sin-conexion': 'Sin conexión · revisá internet y reintentá',
  },
  {
    ruta: 'pt/app/login', idioma: 'pt', titulo: 'Zymplo · Entrar', descripcion: 'Acesso à sua conta Zymplo',
    saludo: 'Boas-vindas', bajada: 'A gente manda um link no seu WhatsApp · 1 toque e você entra', boton: 'Me manda o link', volver: '← Voltar',
    mandando: 'Enviando...', listo: 'Pronto · olhe seu WhatsApp · chegou uma mensagem do bot Zymplo com o link',
    enviado: 'Link enviado ✓', error: 'Erro · tente de novo em alguns segundos', 'sin-conexion': 'Sem conexão · confira a internet e tente de novo',
  },
  {
    ruta: 'en/app/login', idioma: 'en', titulo: 'Zymplo · Log in', descripcion: 'Sign in to your Zymplo account',
    saludo: 'Welcome', bajada: "We'll send a link to your WhatsApp · 1 tap and you're in", boton: 'Send me the link', volver: '← Back',
    mandando: 'Sending...', listo: 'Done · check your WhatsApp · you got a message from the Zymplo bot with the link',
    enviado: 'Link sent ✓', error: 'Error · try again in a few seconds', 'sin-conexion': 'No connection · check your internet and try again',
  },
] as const;
const sinEntidades = (s: string) =>
  s.replace(/&#39;|&#x27;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&middot;/g, '·').replace(/&amp;/g, '&');
const limpio = (s: string) => sinEntidades(s).replace(/\s+/g, ' ').trim();
const atributo = (html: string, nombre: string) => limpio(html.match(new RegExp(`\\s${nombre}="([^"]*)"`))?.[1] ?? '');

for (const t of INGRESO) {
  const { ruta, idioma } = t;
  const html = leer(`${ruta}/index.html`);
  if (!html) continue;
  if (idiomaDe(html) !== idioma) problemas.push(`${ruta}: lang «${idiomaDe(html)}», esperaba «${idioma}»`);
  if (!html.includes('https://magic.zymplo.com/login')) problemas.push(`${ruta}: no llama al servicio de ingreso`);
  const exigir = (donde: string, hay: string, va: string) => {
    if (hay !== va) problemas.push(`${ruta}: ${donde} «${hay}», esperaba «${va}»`);
  };
  exigir('título', limpio(titulo(html) ?? ''), t.titulo);
  exigir('descripción', limpio(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''), t.descripcion);
  for (const clave of ['boton', 'mandando', 'listo', 'enviado', 'error', 'sin-conexion'] as const)
    exigir(`data-${clave}`, atributo(html, `data-${clave}`), t[clave]);
  // Todo lo que se ve, entero: así tampoco pasa un texto de más.
  const visible = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replaceAll('·', ' · ');
  const sinPuntos = (s: string) => limpio(s.replaceAll('·', ' · '));
  exigir(
    'texto visible',
    limpio(visible).replace('Español · Português · English', SELECTOR),
    sinPuntos([t.saludo, t.bajada, 'WhatsApp', t.boton, t.volver].join(' ')) + ` ${SELECTOR}`,
  );
  if (/textContent\s*=\s*(['"`])(?!\1)/.test(html)) problemas.push(`${ruta}: el guion escribe un texto fijo, igual en los tres idiomas`);
  // El navegador lee `pattern` con la bandera v, y si no compila lo descarta y envía cualquier cosa.
  const patron = atributo(html, 'pattern');
  try {
    const regla = new RegExp(`^(?:${patron})$`, 'v');
    if (!patron || regla.test('abc') || !regla.test('+12345678')) problemas.push(`${ruta}: el patrón del teléfono no distingue un número`);
  } catch {
    problemas.push(`${ruta}: el navegador descarta el patrón del teléfono «${patron}»`);
  }
}

// 4 · términos en español sin la frase en inglés
let enEspanol = 0;
for (const ruta of todos.filter((r) => /(^|\/)legal\/terms\/index\.html$/.test(r))) {
  const html = readFileSync(join(DIST, ruta), 'utf8');
  if (idiomaDe(html) !== 'es') continue;
  enEspanol++;
  if (/forever\s+free|free\s+forever/i.test(html)) problemas.push(`${ruta}: «forever free» en un texto en español`);
}

// 5 · cumplimiento sin anuncios
const cumplimiento = todos.filter((r) => /(^|\/)legal\/compliance\/index\.html$/.test(r));
const PRONTO = String.raw`(?:pronto|próximamente|em breve|coming soon)`;
const ANUNCIO = new RegExp(String.raw`Portugal[^.<>"']{0,12}?${PRONTO}|${PRONTO}[^.<>"'\w]{0,4}Portugal`, 'i');
for (const ruta of todos.filter((r) => /\.(html|md|txt|js|json|xml|webmanifest)$/.test(r)))
  if (ANUNCIO.test(readFileSync(join(DIST, ruta), 'utf8')))
    problemas.push(`${ruta}: anuncia lo que todavía no está`);

// 6 · las páginas a las que vuelve quien paga o cancela: las arma el asistente de zymplo (payments/vuelta.py)
// Lo que puede decir cada una, entero. Si cambia un texto de la página, cambia también acá.
const VUELTAS = {
  es: {
    prefijo: '',
    paginas: [
      ['listo', 'Paso de pago completado', 'Te confirmamos por WhatsApp apenas se apruebe el pago. Si la confirmación no llega, conviene escribir por WhatsApp antes de volver a pagar.', 'Volver a WhatsApp'],
      ['cancelado', 'El pago no se completó', 'Para intentarlo de nuevo, basta con pedir otro enlace por WhatsApp.', 'Volver a WhatsApp'],
      ['desde-app/listo', 'Paso de pago completado', 'El estado de tu plan se ve en la app de Zymplo. Ante cualquier duda, conviene escribir por WhatsApp antes de volver a pagar.', 'Volver a WhatsApp'],
      ['cobro/listo', 'Paso de pago completado', 'Quien te envió el cobro puede confirmar si el pago entró. Ante cualquier duda, conviene consultarle antes de volver a pagar.', ''],
      ['cobro/cancelado', 'El pago no se completó', 'Para intentarlo de nuevo, conviene pedirle el enlace a quien te envió el cobro.', ''],
    ],
  },
  pt: {
    prefijo: 'pt/',
    paginas: [
      ['listo', 'Etapa de pagamento concluída', 'Assim que o pagamento for aprovado, a gente confirma pelo WhatsApp. Se a confirmação não chegar, fale com a gente pelo WhatsApp antes de pagar de novo.', 'Voltar para o WhatsApp'],
      ['cancelado', 'O pagamento não foi concluído', 'Para tentar de novo, é só pedir outro link pelo WhatsApp.', 'Voltar para o WhatsApp'],
      ['desde-app/listo', 'Etapa de pagamento concluída', 'O status do seu plano aparece no app da Zymplo. Em caso de dúvida, fale com a gente pelo WhatsApp antes de pagar de novo.', 'Voltar para o WhatsApp'],
      ['cobro/listo', 'Etapa de pagamento concluída', 'Quem enviou a cobrança pode confirmar se o pagamento entrou. Em caso de dúvida, fale com essa pessoa antes de pagar de novo.', ''],
      ['cobro/cancelado', 'O pagamento não foi concluído', 'Para tentar de novo, peça o link para quem enviou a cobrança.', ''],
    ],
  },
  en: {
    prefijo: 'en/',
    paginas: [
      ['listo', 'Payment step completed', "We'll confirm on WhatsApp as soon as the payment is approved. If the confirmation doesn't arrive, message us on WhatsApp before paying again.", 'Back to WhatsApp'],
      ['cancelado', "The payment wasn't completed", 'To try again, just ask for a new link on WhatsApp.', 'Back to WhatsApp'],
      ['desde-app/listo', 'Payment step completed', 'Your plan status shows in the Zymplo app. If in doubt, message us on WhatsApp before paying again.', 'Back to WhatsApp'],
      ['cobro/listo', 'Payment step completed', 'Whoever sent you the charge can confirm whether the payment came through. If in doubt, check with them before paying again.', ''],
      ['cobro/cancelado', "The payment wasn't completed", 'To try again, ask whoever sent you the charge for the link.', ''],
    ],
  },
} as const;
let vueltas = 0;
let esperadas = 0;
for (const [idioma, { prefijo, paginas }] of Object.entries(VUELTAS))
  for (const [pagina, encabezado, texto, boton] of paginas) {
    esperadas++;
    const ruta = `${prefijo}pago/${pagina}`;
    const html = leer(`${ruta}/index.html`);
    if (!html) continue;
    vueltas++;
    if (idiomaDe(html) !== idioma) problemas.push(`${ruta}: lang «${idiomaDe(html)}», esperaba «${idioma}»`);
    if (!/<meta name="robots" content="noindex/.test(html)) problemas.push(`${ruta}: falta noindex`);
    // Todo lo que se ve, entero: una promesa de más o el texto de otra página no pasan.
    const visible = limpio(
      (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? '').replace(/<[^>]*>/g, ' '),
    );
    const va = limpio([encabezado, texto, boton].join(' '));
    if (visible !== va) problemas.push(`${ruta}: dice «${visible}», esperaba «${va}»`);
    if (boton ? !/<a href="https:\/\/wa\.me\/\d+"/.test(html) : /wa\.me|<a\b/i.test(html))
      problemas.push(boton ? `${ruta}: no tiene el botón para volver a WhatsApp` : `${ruta}: lleva a quien paga a un negocio hacia otro lado`);
  }

if (enEspanol === 0 || cumplimiento.length === 0) noPude('no encontré términos en español o páginas de cumplimiento');

if (problemas.length) {
  console.error(`❌ check-barrido: ${problemas.length} problema(s)`);
  for (const p of problemas.slice(0, 20)) console.error(`   ${p}`);
  process.exit(1);
}
console.log(`✅ check-barrido: 0 archivos internos publicados · ${enlaces}/${LEGAL_COUNTRY_SLUGS.length} términos enlazan a sus planes · ingreso en es, pt y en · ${enEspanol} términos en español y ${cumplimiento.length} páginas de cumplimiento miradas · ${vueltas}/${esperadas} páginas de vuelta del pago`);
