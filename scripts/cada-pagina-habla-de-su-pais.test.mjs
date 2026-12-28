/**
 * Cada página en español habla de una sola manera (vos: ar, py, uy; tú: las demás) y nombra sólo su país.
 * Las listas son copia literal de tools/eslogan_check.py de zymplo-hq (rama nube/voseo-legal-2812): se cambian allá primero.
 * PENDIENTES: lo que ya incumplía la regla y espera decisión. Falla con todo caso nuevo y también cuando un pendiente
 * se arregla y sigue anotado.
 *
 * Las páginas legales se miran además en lo que se publica: el texto visible de dist/.
 *
 *   npm run build && node --test scripts/cada-pagina-habla-de-su-pais.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const TRATO = { ar: 'vos', py: 'vos', uy: 'vos', bo: 'tú', cl: 'tú', co: 'tú', cr: 'tú', ec: 'tú', es: 'tú', mx: 'tú', pe: 'tú' };

const FORMAS_VOS = new Set('abrí aceptás activá activás agendame agendá agregá ahorrá ahorrás anotás aprovechá arrancás avisame ayudame borrá buscá calculá cancelás cargás cobrale cobrá cobrás comenzá compará comprá conectá conectás configurá confirmá confirmás conocé conocés considerás contame contanos controlá contá conversá cortá creá creás debés decidís decinos decí decís dejá descargate descargá descubrí ejercé elegí elegís emití emitís empezá enterate entrá entrás envianos enviá escaneá escribile escribinos escribís esperá facturá facturás fijate ganá generás gestioná hablá hacé hacés incluí intentá intercambiás invitá llamá llevate mandale mandá mandás metele mirá mirás mostrá movele mové navegás necesitás notás obtené olvidate organizá pagá pagás pedinos pedís perseguís podés poné preferís preguntá probalo probá querés recuperá registrate registrás respondé revisá sabé sabés sacá seguí seguís sentís sos sumate sumá suscribite tenés tocá trabajá trabajás unite usá usás vendé vendés vení vos'.split(' '));
const FORMAS_TU = new Set('aceptas agéndame ahorras anotas arrancas avísame avísanos ayúdame buscas cancelas cobras conectas confirmas conoces consideras contigo contáctanos creas cuéntame cuéntanos cóbrale debes decides descárgate descúbrelo dices dinos déjanos eliges emites entras envíanos envías eres escribes escríbele escríbeme escríbenos fíjate generas haces haz intercambias llámanos llévate mandas miras muévele mándale métele navegas necesitas obtén olvídate pagas persigues pides pon prefieres pruébalo puedes pídenos quieres registras regístrate sabes sientes sigues súmate ti tienes trabajas tú usas vendes únete'.split(' '));
const MAL_ESCRITAS = new Set('agendáme avisáme cobrále contáme contános dejále descubri elegi empeza enviános escribíle escribínos fijáte mandále metéle mirála mirálo movéle podes ponéle proba probálo queres registráte sumáte tenes'.split(' '));
const IMPERATIVOS_TU = new Set('abre activa agenda ahorra automatiza borra busca calcula cobra comienza comparte conecta confirma conoce consulta controla conversa crea deja descarga descubre di ejerce elige emite empieza entra envía escanea espera factura gana gestiona habla intenta invita lleva manda mira mueve olvida organiza paga pide pregunta prueba recibe recupera registra revisa sabe saca sigue suma toca trabaja usa ven'.split(' '));
const VOS_O_PASADO = new Set('pedí recibí'.split(' '));
/** Adverbios que no cambian que el verbo abra la oración. */
const ADVERBIOS = /(?:(?<![\p{L}\p{N}_])(?:solo|sólo|ahora|hoy|ya|luego|después|entonces|y)(?![\p{L}\p{N}_])[\s,]*)+$/u;
const ABRE = (previo) => !/[\p{L}\p{N}_]/u.test(previo) || '.!?¿¡·—:;"'.includes(previo.at(-1));
const SUSTANTIVO = {
  factura: "^(?:\\s*(en\\b|electrónica|emitida|#|$))",
  agenda: "^(?:\\s*(inteligente|organizada|desordenada|\\+|$))",
};
const MARCAS_PAIS = [
  ["ar", "Argentin[ao]s?|Buenos Aires|CABA|Rosario|Mendoza|La Plata|Tucumán"],
  ["bo", "Bolivia|La Paz|Santa Cruz|Cochabamba|Sucre|Tarija|Oruro"],
  ["ar es", "Córdoba"],
  ["br", "Bras(?:il|ileñ[ao]s?|ileir[ao]s?)|São Paulo|Rio de Janeiro|Belo Horizonte|Curitiba|Recife"],
  ["cl", "Chile|Chilen[ao]s?|Santiago|Valparaíso|Antofagasta|Temuco|La Serena"],
  ["cl py", "Concepción"],
  ["co", "Colombia|Colombian[ao]s?|Bogotá|Medellín|Cali|Barranquilla|Bucaramanga"],
  ["co es", "Cartagena"],
  ["cr", "Costa Rica|Costarricenses?|Cartago|Heredia|Alajuela|Puntarenas"],
  ["cr uy", "San José"],
  ["ec", "Ecuador|Ecuatorian[ao]s?|Quito|Guayaquil|Cuenca|Manta|Ambato|Loja"],
  ["es", "España|Español(?:es|as?)|Madrid|Barcelona|Valencia|Sevilla|Bilbao|Málaga"],
  ["mx", "México|Mexican[ao]s?|CDMX|Guadalajara|Monterrey|Puebla|Tijuana"],
  ["es mx", "Mérida"],
  ["pe", "Perú|Peruan[ao]s?|Lima|Arequipa|Trujillo|Cusco|Chiclayo|Piura"],
  ["py", "Paraguay|Paraguay[ao]s?|Asunción|Ciudad del Este|CDE|Encarnación|San Lorenzo|Lambaré|Pedro J\\. Caballero"],
  ["uy", "Uruguay|Uruguay[ao]s?|Montevideo|Paysandú|Punta del Este|Maldonado"],
  ["ar", "ARS"],
  ["br", "R\\$|reais"],
  ["cl", "CLP"],
  ["co", "COP"],
  ["cr", "₡|[Cc]olones"],
  ["es", "€|[Ee]uros?"],
  ["bo", "Bs|[Bb]olivianos?"],
  ["mx", "MXN"],
  ["pe", "S/(?= ?\\d)|PEN"],
  ["py", "₲|[Gg]uaraní(?:es)?"],
  ["uy", "\\$U|UYU"],
  ["ar", "ARCA|CAE"],
  ["ar uy", "[Mm]onotributo|[Mm]onotributistas?"],
  ["bo", "SIN"],
  ["bo co", "NIT"],
  ["br", "DAS|MEIs?|LGPD compliant|NFS-e"],
  ["cl", "SII"],
  ["cl co uy", "RUT"],
  ["co", "DIAN"],
  ["cr", "Hacienda"],
  ["ec", "SRI|RIMPE"],
  ["es", "IRPF|RETA|RGPD compliant"],
  ["mx", "SAT|CFDI|RESICO"],
  ["pe", "SUNAT"],
  ["ec pe py", "RUC"],
  ["py", "DNIT|IRE"],
  ["uy", "DGI"],
  ["br", "Pix"],
  ["bo py", "Tigo Money"],
  ["ar py", "Personal Pay"],
  ["bo pe", "Yape"],
  ["pe", "Plin|BIM"],
  ["cl", "Webpay"],
  ["co", "PSE|Wompi|Nequi"],
  ["cr", "SINPE"],
  ["ec", "DeUna|Pichincha"],
  ["es", "Bizum"],
  ["mx", "SPEI|CoDi|OXXO"],
  ["uy", "Redpagos"],
  // D-DATOS-PAIS-1 / D-DATOS-LEY-1: leyes y organismos que no van. Sin países = en ninguna página.
  ["", "LGPD"],
  ["es", "RGPD|GDPR"],
  ["cr es", "DGT"],
  ["", "AFIP|IRACIS|RIRE|Soli"],
];
const USAN_SIGNO_PESO = ["ar", "br", "cl", "co", "ec", "mx", "uy"];
const EXENTAS_PESO = /^(?:pricing\.|hero\.challenge_prize$)/;
const PENDIENTES = {
  ar: {
    trato: [
      'hero.referral_banner: invita',
      'hero.scan_label: escanea',
      'hero.superpowers.0.title: cobra',
      'hero.cta_app: descarga',
      'chat.title: mira',
      'features.items.0.title: cobra',
      'pricing.subtitle: empieza, paga',
      'pricing.headline_feature: contigo',
      'pricing.headline_caption: pagas, necesitas',
      'faq.title: quieres',
      'chat_widget.title: habla',
      'chat_widget.greeting: necesitas',
      'chat_widget.ask_placeholder: pregunta',
      'chat_widget.quick.2.text: ayúdame',
      'my_account.title: abre',
      'my_account.scan_label: escanea',
      'my_account.help: eres, envíanos',
      'qr_connect.eyebrow: empieza',
      'qr_connect.title: escanea, abre',
      'qr_connect.subtitle: conversa',
      'qr_connect.wa_sub: escanea',
      'exit_intent.eyebrow: espera',
      'exit_intent.title: habla',
      'exit_intent.subtitle: decides',
      'microbiz_score.title: ti',
      'microbiz_score.label_billing: facturas',
      'microbiz_score.label_clients: tienes',
      'microbiz_score.fit_low: contigo',
      'voice_lang.tooltip: habla',
      'voice_lang.listening: di',
      'voice_lang.no_match: intenta',
      'footer.tagline: conversa',
      'footer.section_apps: descarga',
      'how_it_works.steps.1.desc: cobra, agenda',
      'roi.subtitle: movéle',
    ],
  },
  py: {
    trato: [
      'hero.referral_banner: invita',
      'hero.scan_label: escanea',
      'hero.superpowers.0.title: cobra',
      'hero.cta_app: descarga',
      'chat.title: mira',
      'chat.messages.1.text: quieres',
      'features.items.0.title: cobra',
      'pricing.subtitle: empieza, paga',
      'pricing.headline_feature: contigo',
      'pricing.headline_caption: pagas, necesitas',
      'faq.title: quieres',
      'chat_widget.title: habla',
      'chat_widget.greeting: necesitas',
      'chat_widget.ask_placeholder: pregunta',
      'chat_widget.quick.2.text: ayúdame',
      'my_account.title: abre',
      'my_account.scan_label: escanea',
      'my_account.help: eres, envíanos',
      'qr_connect.eyebrow: empieza',
      'qr_connect.title: escanea, abre',
      'qr_connect.subtitle: conversa',
      'qr_connect.wa_sub: escanea',
      'exit_intent.eyebrow: espera',
      'exit_intent.title: habla',
      'exit_intent.subtitle: decides',
      'microbiz_score.title: ti',
      'microbiz_score.label_billing: facturas',
      'microbiz_score.label_clients: tienes',
      'microbiz_score.fit_low: contigo',
      'voice_lang.tooltip: habla',
      'voice_lang.listening: di',
      'voice_lang.no_match: intenta',
      'footer.tagline: conversa',
      'footer.section_apps: descarga',
      'how_it_works.steps.1.desc: cobra, agenda',
      'roi.subtitle: movéle',
    ],
    pais: [
      'chat.messages.1.text: $N',
    ],
  },
  uy: {
    trato: [
      'hero.referral_banner: invita',
      'hero.scan_label: escanea',
      'hero.superpowers.0.title: cobra',
      'hero.cta_app: descarga',
      'chat.title: mira',
      'chat.messages.1.text: quieres',
      'features.items.0.title: cobra',
      'pricing.subtitle: empieza, paga',
      'pricing.headline_feature: contigo',
      'pricing.headline_caption: pagas, necesitas',
      'faq.title: quieres',
      'chat_widget.title: habla',
      'chat_widget.greeting: necesitas',
      'chat_widget.ask_placeholder: pregunta',
      'chat_widget.quick.2.text: ayúdame',
      'my_account.title: abre',
      'my_account.scan_label: escanea',
      'my_account.help: eres, envíanos',
      'qr_connect.eyebrow: empieza',
      'qr_connect.title: escanea, abre',
      'qr_connect.subtitle: conversa',
      'qr_connect.wa_sub: escanea',
      'exit_intent.eyebrow: espera',
      'exit_intent.title: habla',
      'exit_intent.subtitle: decides',
      'microbiz_score.title: ti',
      'microbiz_score.label_billing: facturas',
      'microbiz_score.label_clients: tienes',
      'microbiz_score.fit_low: contigo',
      'voice_lang.tooltip: habla',
      'voice_lang.listening: di',
      'voice_lang.no_match: intenta',
      'footer.tagline: conversa',
      'footer.section_apps: descarga',
      'how_it_works.steps.1.desc: cobra, agenda',
      'roi.subtitle: movéle',
    ],
    pais: [
      'trust_bar.items.3.icon: 🇵🇾',
      'trust_bar.items.3.text: Paraguay',
      'footer.testimonial_quotes.3.role: Lambaré',
      'footer.testimonial_quotes.3.metric: ₲',
    ],
  },
  bo: {
    trato: [
      'hero.headline_c: vos, trabajás',
      'hero.rotate.0: vos',
      'hero.subline: vos',
      'hero.subline_bold: vos',
      'hero.subheadline_ai: vos, mandás',
      'hero.referral_banner: llevate',
      'hero.headline_d: vos, hacés',
      'hero.subline_d: vos',
      'hero.cta_primary_v2: escribile',
      'hero.superpowers.0.title: vos',
      'hero.demo_lines.10.text: cobrale',
      'hero.demo_lines.12.text: avisame',
      'hero.demo_lines.13.text: sumá',
      'hero.tagline_warm: vos',
      'features.title: vos',
      'features.items.0.title: vos',
      'faq.items.0.a: usás, tenés',
      'faq.items.1.a: tenés, vos, vos, escribís, mandás, vos',
      'faq.items.2.a: podés',
      'faq.items.3.a: cancelás',
      'faq.items.4.a: cobrás',
      'trust_bar.items.3.text: metele',
      'geo_testimonials.title: vos',
      'video_testimonials.subtitle: vos',
      'footer.made_in: vos',
      'footer.testimonial_eyebrow: vos',
      'footer.testimonial_quotes.0.quote: metele',
      'how_it_works.subtitle: escribís',
      'how_it_works.steps.0.title: escribís, necesitás',
      'how_it_works.steps.0.desc: cobrale, agendame',
      'roi.eyebrow: calculá, ahorrás',
      'roi.subtitle: movéle',
      'roi.label_price: cobrás',
      'roi.label_hours: perseguís',
    ],
    pais: [
      'chat.messages.1.text: $N',
      'trust_bar.items.3.icon: 🇵🇾',
      'trust_bar.items.3.text: Paraguay',
      'footer.testimonial_quotes.3.role: Lambaré',
      'footer.testimonial_quotes.3.metric: ₲',
    ],
  },
  cl: {
    trato: [
      'faq.items.0.a: usás, tenés',
      'trust_bar.items.3.text: metele',
    ],
    pais: [
      'trust_bar.items.3.icon: 🇵🇾',
      'trust_bar.items.3.text: Paraguay',
      'footer.testimonial_quotes.3.role: Lambaré',
      'footer.testimonial_quotes.3.metric: ₲',
    ],
  },
  co: {
    trato: [
      'faq.items.0.a: usás, tenés',
    ],
  },
  cr: {
    trato: [
      'hero.headline_c: vos, trabajás',
      'hero.rotate.0: vos',
      'hero.subline: vos',
      'hero.subline_bold: vos',
      'hero.subheadline_ai: vos, mandás',
      'hero.referral_banner: llevate',
      'hero.headline_d: vos, hacés',
      'hero.subline_d: vos',
      'hero.cta_primary_v2: escribile',
      'hero.superpowers.0.title: vos',
      'hero.demo_lines.10.text: cobrale',
      'hero.demo_lines.12.text: avisame',
      'hero.demo_lines.13.text: sumá',
      'hero.tagline_warm: vos',
      'features.title: vos',
      'features.items.0.title: vos',
      'faq.items.0.a: usás, tenés',
      'faq.items.1.a: tenés, vos, vos, escribís, mandás, vos',
      'faq.items.2.a: podés',
      'faq.items.3.a: cancelás',
      'faq.items.4.a: cobrás',
      'trust_bar.items.3.text: metele',
      'geo_testimonials.title: vos',
      'video_testimonials.subtitle: vos',
      'footer.made_in: vos',
      'footer.testimonial_eyebrow: vos',
      'footer.testimonial_quotes.0.quote: metele',
      'how_it_works.subtitle: escribís',
      'how_it_works.steps.0.title: escribís, necesitás',
      'how_it_works.steps.0.desc: cobrale, agendame',
      'roi.eyebrow: calculá, ahorrás',
      'roi.subtitle: movéle',
      'roi.label_price: cobrás',
      'roi.label_hours: perseguís',
    ],
    pais: [
      'chat.messages.1.text: $N',
      'trust_bar.items.3.icon: 🇵🇾',
      'trust_bar.items.3.text: Paraguay',
      'footer.testimonial_quotes.3.role: Lambaré',
      'footer.testimonial_quotes.3.metric: ₲',
    ],
  },
  ec: {
    trato: [
      'faq.items.0.a: usás, tenés',
      'trust_bar.items.3.text: metele',
    ],
    pais: [
      'trust_bar.items.3.icon: 🇵🇾',
      'trust_bar.items.3.text: Paraguay',
      'footer.testimonial_quotes.3.role: Lambaré',
      'footer.testimonial_quotes.3.metric: ₲',
    ],
  },
  es: {
    trato: [
      'faq.items.0.a: usás, tenés',
    ],
    pais: [
      'hero.comparison.rows.3.feature: Hacienda',
      'chat.messages.1.text: $N',
    ],
  },
  mx: {
    trato: [
      'faq.items.0.a: usás, tenés',
    ],
  },
  pe: {
    trato: [
      'faq.items.0.a: usás, tenés',
      'trust_bar.items.3.text: metele',
    ],
    pais: [
      'chat.messages.1.text: $N',
      'trust_bar.items.3.icon: 🇵🇾',
      'trust_bar.items.3.text: Paraguay',
      'footer.testimonial_quotes.3.role: Lambaré',
      'footer.testimonial_quotes.3.metric: ₲',
    ],
  },
};

/** Devuelve las formas de vos y de tú que hay en un texto. */
function formas(original) {
  const texto = original.replace(/\bUSA\b/g, 'EEUU').toLowerCase(); // la sigla no es «usa»
  const vos = [], tu = [];
  let finTu = null;
  for (const m of texto.matchAll(/[\p{L}\p{N}_]+/gu)) {
    const p = m[0], fin = m.index + p.length, antes = texto.slice(0, m.index).trimEnd();
    if (FORMAS_VOS.has(p)) vos.push(p);
    else if (FORMAS_TU.has(p)) tu.push(p);
    else if (p === 'facturas' && antes.endsWith('cuánto')) tu.push(p);
    else if (VOS_O_PASADO.has(p)) {
      if (ABRE(antes) && /^\s+(?:a\s+)?tus?(?![\p{L}\p{N}_])/u.test(texto.slice(fin))) vos.push(p);
    } else if (IMPERATIVOS_TU.has(p)) {
      const previo = antes.replace(ADVERBIOS, '').trimEnd();
      const enSerie = finTu !== null && [',', 'y', 'o'].includes(texto.slice(finTu, m.index).trim());
      const esNombre = p in SUSTANTIVO && new RegExp(SUSTANTIVO[p]).test(texto.slice(fin));
      const anteTu = antes.endsWith(',') && /^\s+(?:a\s+)?tus?(?![\p{L}\p{N}_])/u.test(texto.slice(fin));
      if ((ABRE(previo) || enSerie || anteTu) && !esNombre) { tu.push(p); finTu = fin; }
    }
    if (FORMAS_TU.has(p)) finTu = fin;
  }
  return { vos, tu };
}

/** Las formas mal acentuadas fallan en cualquier página, sea de vos o de tú. */
const malEscritas = (texto) => (texto.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []).filter((p) => MAL_ESCRITAS.has(p));

/** Lo que en un texto delata un país que no es el de la página. */
function otroPais(pais, ruta, texto) {
  const hallado = MARCAS_PAIS
    .filter(([paises]) => !paises.split(' ').includes(pais))
    .flatMap(([, patron]) => texto.match(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${patron})(?![\\p{L}\\p{N}_])`, 'gu')) ?? []);
  for (const bandera of texto.match(/[\u{1F1E6}-\u{1F1FF}]{2}/gu) ?? []) {
    const codigo = [...bandera].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 97)).join('');
    if (codigo !== pais) hallado.push(bandera);
  }
  if (!USAN_SIGNO_PESO.includes(pais) && !EXENTAS_PESO.test(ruta)) hallado.push(...(texto.match(/\$ ?\d[\d.,]*/g) ?? []));
  return hallado;
}

function* textos(nodo, ruta = '') {
  if (typeof nodo === 'string') yield [ruta, nodo];
  else if (nodo && typeof nodo === 'object') {
    for (const [k, v] of Object.entries(nodo)) yield* textos(v, ruta ? `${ruta}.${k}` : k);
  }
}

/** Un caso es «clave: hallado». Las cifras van como «$N»: acá no se copia ningún monto. */
function casos(pais, que) {
  const datos = JSON.parse(readFileSync(join(raiz, `src/i18n/es-${pais}.json`), 'utf8'));
  return [...textos(datos)].flatMap(([ruta, texto]) => {
    const hallado = que === 'trato' ? [...malEscritas(texto), ...formas(texto)[TRATO[pais] === 'vos' ? 'tu' : 'vos']] : otroPais(pais, ruta, texto);
    return hallado.length ? [`${ruta}: ${hallado.join(', ').replace(/\$ ?\d[\d.,]*/g, '$N')}`] : [];
  });
}

for (const pais of Object.keys(TRATO)) {
  test(`es-${pais}: habla en ${TRATO[pais]}`, () => {
    assert.deepEqual(casos(pais, 'trato'), PENDIENTES[pais]?.trato ?? []);
  });
  test(`es-${pais}: no nombra otro país ni su moneda`, () => {
    assert.deepEqual(casos(pais, 'pais'), PENDIENTES[pais]?.pais ?? []);
  });
}

test('están las once páginas en español', () => {
  const enDisco = readdirSync(join(raiz, 'src/i18n')).filter((f) => f.startsWith('es-')).sort();
  assert.deepEqual(enDisco, Object.keys(TRATO).map((p) => `es-${p}.json`).sort());
});

// ── Páginas legales armadas: el texto visible de dist/ ─────────────────────
// El apex (zymplo.com/legal/) no tiene país: va en tú.
const DOCS = ['compliance', 'cookies', 'data-deletion', 'delete-account', 'privacy', 'support', 'terms'];
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Líneas que ve una persona (más la descripción para buscadores), una por bloque. */
function visible(html) {
  const descripcion = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  const cuerpo = html
    .replace(/<!--[\s\S]*?-->|<(script|style|svg|template|noscript)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/<\/?(?:title|p|li|h[1-6]|td|th|tr|div|ul|ol|header|footer|br|button|label|table)\b[^>]*>/g, '\n')
    .replace(/<[^>]+>/g, '');
  return `${descripcion}\n${cuerpo}`
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (todo, n) => ENTIDADES[n] ?? todo)
    .split('\n').map((l) => l.trim()).filter(Boolean);
}

/**
 * Países, monedas, organismos y leyes que hoy nombra cada documento legal (el mismo texto para todos los países, salvo cumplimiento).
 * Es deuda sin decidir (identificación de las sociedades y tabla por país, REV-WEB-VOSEO-DATOS M2): un nombre
 * nuevo, o uno que desaparece, pone rojo.
 */
const LEGAL_NOMBRA = {
  "compliance": {"Argentina":1,"Bolivia":1,"Brasil":8,"CFDI":1,"Chile":1,"Colombia":1,"Costa Rica":1,"DAS":1,"DGI":1,"DIAN":1,"DNIT":1,"Ecuador":1,"España":1,"Hacienda":2,"IRE":1,"IRPF":1,"LGPD":2,"MEI":1,"Monotributo":2,"México":1,"NFS-e":1,"NIT":2,"Paraguay":6,"Perú":2,"RESICO":1,"RETA":1,"RGPD":1,"RIMPE":1,"RUC":5,"RUT":3,"SAT":1,"SII":1,"SIN":1,"SRI":1,"SUNAT":1,"San Lorenzo":2,"Uruguay":1,"guaraníes":1,"₲":1,"🇦🇷":1,"🇧🇴":1,"🇧🇷":1,"🇨🇱":1,"🇨🇴":1,"🇨🇷":1,"🇪🇨":1,"🇪🇸":1,"🇲🇽":1,"🇵🇪":1,"🇵🇾":1,"🇺🇸":1,"🇺🇾":1},
  "cookies": {"Brasil":2},
  "data-deletion": {"Brasil":3,"NFS-e":2},
  "delete-account": {"Brasil":2,"NFS-e":1},
  "privacy": {"Brasil":12,"Colombia":1,"España":1,"GDPR":1,"LGPD":5,"México":1,"NFS-e":4,"Paraguay":8,"Paraguayas":1,"RUC":3,"San Lorenzo":2},
  "support": {"Brasil":3,"NFS-e":1,"Pix":1},
  "terms": {"Brasil":7,"LGPD":1,"NFS-e":1,"Paraguay":7,"Paraguayas":1,"RUC":3,"San Lorenzo":3},
  "dmca": {"Brasil":1},
};

// Cumplimiento en página de país: sólo su fila (más la identificación de las sociedades).
const CUMPLIMIENTO_DE = {
  "ar": {"Argentina":1,"Brasil":3,"Monotributo":1,"Paraguay":2,"RUC":2,"San Lorenzo":2,"🇦🇷":1},
  "py": {"Brasil":3,"DNIT":1,"IRE":1,"Paraguay":6,"RUC":3,"San Lorenzo":2,"guaraníes":1,"₲":1,"🇵🇾":1},
  "uy": {"Brasil":3,"DGI":1,"Monotributo":1,"Paraguay":2,"RUC":2,"RUT":1,"San Lorenzo":2,"Uruguay":1,"🇺🇾":1},
  "bo": {"Bolivia":1,"Brasil":3,"NIT":1,"Paraguay":2,"RUC":2,"SIN":1,"San Lorenzo":2,"🇧🇴":1},
  "cl": {"Brasil":3,"Chile":1,"Paraguay":2,"RUC":2,"RUT":1,"SII":1,"San Lorenzo":2,"🇨🇱":1},
  "co": {"Brasil":3,"Colombia":1,"DIAN":1,"NIT":1,"Paraguay":2,"RUC":2,"RUT":1,"San Lorenzo":2,"🇨🇴":1},
  "cr": {"Brasil":3,"Costa Rica":1,"Hacienda":1,"Paraguay":2,"RUC":2,"San Lorenzo":2,"🇨🇷":1},
  "ec": {"Brasil":3,"Ecuador":1,"Paraguay":2,"RIMPE":1,"RUC":3,"SRI":1,"San Lorenzo":2,"🇪🇨":1},
  "es": {"Brasil":3,"España":1,"Hacienda":1,"IRPF":1,"Paraguay":2,"RETA":1,"RGPD":1,"RUC":2,"San Lorenzo":2,"🇪🇸":1},
  "mx": {"Brasil":3,"CFDI":1,"México":1,"Paraguay":2,"RESICO":1,"RUC":2,"SAT":1,"San Lorenzo":2,"🇲🇽":1},
  "pe": {"Brasil":3,"Paraguay":2,"Perú":2,"RUC":3,"SUNAT":1,"San Lorenzo":2,"🇵🇪":1},
};

function nombra(lineas) {
  const cuenta = {};
  for (const x of lineas.flatMap((l) => otroPais('xx', '', l))) {
    const clave = x.replace(/\$ ?\d[\d.,]*/g, '$N');
    cuenta[clave] = (cuenta[clave] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(cuenta).sort(([a], [b]) => (a < b ? -1 : 1)));
}

for (const pais of ['', ...Object.keys(TRATO)]) {
  const trato = TRATO[pais] ?? 'tú';
  const docs = pais ? DOCS : [...DOCS, 'dmca'];
  const paginas = () => docs.map((doc) => {
    const ruta = join('dist', pais, 'legal', doc, 'index.html');
    assert.ok(existsSync(join(raiz, ruta)), `falta ${ruta}: antes hay que correr «npm run build»`);
    const lineas = visible(readFileSync(join(raiz, ruta), 'utf8'));
    assert.ok(lineas.length > 10, `${ruta}: sólo ${lineas.length} líneas de texto, no se midió`);
    return { doc, ruta, lineas };
  });
  test(`dist ${pais || 'apex'}: las páginas legales hablan en ${trato}`, () => {
    const mal = paginas().flatMap(({ ruta, lineas }) => lineas.flatMap((l) => {
      const hallado = [...malEscritas(l), ...formas(l)[trato === 'vos' ? 'tu' : 'vos']];
      return hallado.length ? [`${ruta}: ${hallado.join(', ')} en «${l.slice(0, 90)}»`] : [];
    }));
    assert.deepEqual(mal, []);
  });
  test(`dist ${pais || 'apex'}: las páginas legales no suman nombres de países`, () => {
    for (const { doc, ruta, lineas } of paginas()) assert.deepEqual(nombra(lineas), (doc === 'compliance' && CUMPLIMIENTO_DE[pais]) || LEGAL_NOMBRA[doc], ruta);
  });
}
