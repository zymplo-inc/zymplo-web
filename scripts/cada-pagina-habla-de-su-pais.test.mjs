/**
 * Cada página en español habla de una sola manera (vos: ar, py, uy; tú: las demás) y nombra sólo su país.
 * Las listas son copia literal de tools/eslogan_check.py de zymplo-hq (29c2fe1c4202): se cambian allá primero.
 * PENDIENTES: lo que ya incumplía la regla y espera decisión. Falla con todo caso nuevo y también cuando un pendiente
 * se arregla y sigue anotado.
 *
 *   node --test scripts/cada-pagina-habla-de-su-pais.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const TRATO = { ar: 'vos', py: 'vos', uy: 'vos', bo: 'tú', cl: 'tú', co: 'tú', cr: 'tú', ec: 'tú', es: 'tú', mx: 'tú', pe: 'tú' };

const FORMAS_VOS = new Set("abrí agendame agendá ahorrás avisame ayudame calculá cancelás cobrale cobrá cobrás contanos conversá decidís decí descargá emití empezá envianos enviá escaneá escribinos escribís esperá facturá facturás hablá hacé hacés intentá invitá llevate metele mirá movéle necesitás organizá pagá pagás perseguís podés preguntá probá querés sabé sabés sos tenés trabajá usás vos".split(' '));
const FORMAS_TU = new Set("agéndame ahorras avísame ayúdame cancelas cobras contigo cuéntanos cóbrale decides envíanos eres escribes escríbenos haces haz llévate métele necesitas pagas persigues puedes quieres sabes ti tienes tú usas".split(' '));
const IMPERATIVOS_TU = new Set("abre agenda calcula cobra conversa descarga di emite empieza envía escanea espera factura habla intenta invita mira mueve organiza paga pregunta prueba sabe trabaja".split(' '));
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
      'how_it_works.steps.1.desc: cobra',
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
      'hero.headline_c: vos',
      'hero.rotate.0: vos',
      'hero.subline: vos',
      'hero.subline_bold: vos',
      'hero.subheadline_ai: vos',
      'hero.referral_banner: llevate',
      'hero.headline_d: vos, hacés',
      'hero.subline_d: vos',
      'hero.superpowers.0.title: vos',
      'hero.demo_lines.10.text: cobrale',
      'hero.demo_lines.12.text: avisame',
      'hero.tagline_warm: vos',
      'features.title: vos',
      'features.items.0.title: vos',
      'faq.items.0.a: usás, tenés',
      'faq.items.1.a: tenés, vos, vos, escribís, vos',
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
      'hero.headline_c: vos',
      'hero.rotate.0: vos',
      'hero.subline: vos',
      'hero.subline_bold: vos',
      'hero.subheadline_ai: vos',
      'hero.referral_banner: llevate',
      'hero.headline_d: vos, hacés',
      'hero.subline_d: vos',
      'hero.superpowers.0.title: vos',
      'hero.demo_lines.10.text: cobrale',
      'hero.demo_lines.12.text: avisame',
      'hero.tagline_warm: vos',
      'features.title: vos',
      'features.items.0.title: vos',
      'faq.items.0.a: usás, tenés',
      'faq.items.1.a: tenés, vos, vos, escribís, vos',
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
  const texto = original.toLowerCase();
  const vos = [], tu = [];
  let finTu = null;
  for (const m of texto.matchAll(/[\p{L}\p{N}_]+/gu)) {
    const p = m[0], fin = m.index + p.length, antes = texto.slice(0, m.index).trimEnd();
    if (FORMAS_VOS.has(p)) vos.push(p);
    else if (FORMAS_TU.has(p)) tu.push(p);
    else if (p === 'facturas' && antes.endsWith('cuánto')) tu.push(p);
    else if (IMPERATIVOS_TU.has(p)) {
      const previo = antes.replace(/(?<![\p{L}\p{N}_])solo$/u, '').trimEnd();
      const abre = !/[\p{L}\p{N}_]/u.test(previo) || '.!?¿¡·—:;"'.includes(previo.at(-1));
      const enSerie = finTu !== null && texto.slice(finTu, m.index).trim() === ',';
      const esNombre = p in SUSTANTIVO && new RegExp(SUSTANTIVO[p]).test(texto.slice(fin));
      if ((abre || enSerie) && !esNombre) { tu.push(p); finTu = fin; }
    }
  }
  return { vos, tu };
}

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
    const hallado = que === 'trato' ? formas(texto)[TRATO[pais] === 'vos' ? 'tu' : 'vos'] : otroPais(pais, ruta, texto);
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
