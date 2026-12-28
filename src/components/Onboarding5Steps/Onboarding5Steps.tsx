import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Country } from '@data/countries';

interface Props {
  country: Country;
  whatsappNumber?: string;
}

const OFICIOS = [
  { id: 'eletricista', emoji: '⚡', label: { br: 'Eletricista', es: 'Electricista', en: 'Electrician' } },
  { id: 'encanador', emoji: '🔧', label: { br: 'Encanador', es: 'Plomero', en: 'Plumber' } },
  { id: 'cabeleireira', emoji: '💇', label: { br: 'Cabeleireira', es: 'Estilista', en: 'Hairstylist' } },
  { id: 'pedreiro', emoji: '🧱', label: { br: 'Pedreiro', es: 'Albañil', en: 'Mason' } },
  { id: 'pintor', emoji: '🎨', label: { br: 'Pintor', es: 'Pintor', en: 'Painter' } },
  { id: 'marceneiro', emoji: '🪚', label: { br: 'Marceneiro', es: 'Carpintero', en: 'Carpenter' } },
  { id: 'manicure', emoji: '💅', label: { br: 'Manicure', es: 'Manicurista', en: 'Nail tech' } },
  { id: 'esteticista', emoji: '✨', label: { br: 'Esteticista', es: 'Esteticista', en: 'Esthetician' } },
  { id: 'barbeiro', emoji: '💈', label: { br: 'Barbeiro', es: 'Barbero', en: 'Barber' } },
  { id: 'mecanico', emoji: '🔩', label: { br: 'Mecânico', es: 'Mecánico', en: 'Mechanic' } },
  { id: 'lavador', emoji: '🚿', label: { br: 'Lavador', es: 'Lavador', en: 'Detailer' } },
  { id: 'borracheiro', emoji: '🛞', label: { br: 'Borracheiro', es: 'Vulcanizador', en: 'Tire repair' } },
  { id: 'confeiteira', emoji: '🍰', label: { br: 'Confeiteira', es: 'Repostera', en: 'Baker' } },
  { id: 'food_truck', emoji: '🌮', label: { br: 'Food truck', es: 'Food truck', en: 'Food truck' } },
  { id: 'marmita', emoji: '🍱', label: { br: 'Marmita', es: 'Comidas', en: 'Meal prep' } },
  { id: 'acai', emoji: '🍇', label: { br: 'Açaí', es: 'Postres', en: 'Açaí' } },
  { id: 'diarista', emoji: '🧹', label: { br: 'Diarista', es: 'Limpieza', en: 'House cleaner' } },
  { id: 'cuidador', emoji: '🤝', label: { br: 'Cuidador', es: 'Cuidador', en: 'Caregiver' } },
  { id: 'baba', emoji: '👶', label: { br: 'Babá', es: 'Niñera', en: 'Nanny' } },
  { id: 'costureira', emoji: '🧵', label: { br: 'Costureira', es: 'Costurera', en: 'Seamstress' } },
  { id: 'fotografo', emoji: '📸', label: { br: 'Fotógrafo', es: 'Fotógrafo', en: 'Photographer' } },
  { id: 'pet_groomer', emoji: '🐾', label: { br: 'Pet groomer', es: 'Estética canina', en: 'Pet groomer' } },
  { id: 'mototaxi', emoji: '🛵', label: { br: 'Mototaxi', es: 'Mototaxi', en: 'Moto courier' } },
  { id: 'tec_celular', emoji: '📱', label: { br: 'Téc celular', es: 'Téc celular', en: 'Phone tech' } },
  { id: 'tec_ar', emoji: '❄️', label: { br: 'Téc A/C', es: 'Téc A/C', en: 'AC tech' } },
  { id: 'jardineiro', emoji: '🌱', label: { br: 'Jardineiro', es: 'Jardinero', en: 'Gardener' } },
  { id: 'chaveiro', emoji: '🔑', label: { br: 'Chaveiro', es: 'Cerrajero', en: 'Locksmith' } },
  { id: 'massagista', emoji: '💆', label: { br: 'Massagista', es: 'Masajista', en: 'Massage' } },
];

const COPY: Record<string, Record<string, string>> = {
  br: {
    step: 'Passo', of: 'de', back: 'Voltar', next: 'Próximo', skip: 'Pular',
    welcome_title: 'Tua secretária IA tá pronta',
    welcome_sub: 'Sem cadastro chato. Você começa pelo WhatsApp.',
    welcome_detecting: 'Detectando seu perfil...',
    welcome_ready: 'Tudo pronto pra começar',
    oficio_title: 'Qual teu trampo?',
    oficio_sub: 'Toca no teu ofício pra eu adaptar tudo pra ti',
    oficio_chosen: 'Show, vou adaptar pra ti',
    data_title: 'Confirma teus dados',
    data_sub: 'Validamos automático · zero papelada',
    data_doc: 'CNPJ ou CPF',
    data_doc_help: 'Auto-validamos na Receita',
    data_name: 'Como queres ser chamado?',
    data_name_ph: 'Diego',
    data_phone: 'WhatsApp',
    data_phone_help: 'Mandamos um oi pra confirmar',
    demo_title: 'Tua primeira cobrança · demo',
    demo_sub: 'Vê como ficaria pra um cliente real',
    demo_amount: 'Cobrar',
    demo_to: 'De',
    demo_to_ph: 'Maria Silva',
    demo_send: 'Enviar cobrança 💸',
    demo_sent: 'Pronto! Cobrança criada · é só avisar o cliente',
    done_title: 'Pronto · agora é só usar',
    done_sub: 'Salvei tudo. Abre o WhatsApp e me chama "oi Zymplo"',
    done_cta: 'Abrir WhatsApp 💬',
  },
  es: {
    step: 'Paso', of: 'de', back: 'Atrás', next: 'Siguiente', skip: 'Saltar',
    welcome_title: 'Tu secretaria IA está lista',
    welcome_sub: 'Sin registro pesado. Empezás por WhatsApp.',
    welcome_detecting: 'Detectando tu perfil...',
    welcome_ready: 'Todo listo para empezar',
    oficio_title: '¿A qué te dedicás?',
    oficio_sub: 'Tocá tu oficio para que adapte todo a vos',
    oficio_chosen: 'Listo, lo adapto a vos',
    data_title: 'Confirmá tus datos',
    data_sub: 'Validamos automático · sin papeleo',
    data_doc: 'Tu documento',
    data_doc_help: 'Auto-validamos en el registro oficial',
    data_name: '¿Cómo te llamamos?',
    data_name_ph: 'Mario',
    data_phone: 'WhatsApp',
    data_phone_help: 'Te mando un saludo para confirmar',
    demo_title: 'Tu primer cobro · demo',
    demo_sub: 'Mirá cómo quedaría con un cliente real',
    demo_amount: 'Cobrar',
    demo_to: 'A',
    demo_to_ph: 'María Pérez',
    demo_send: 'Enviar cobro 💸',
    demo_sent: 'Listo! Cobro registrado · solo falta avisarle al cliente',
    done_title: 'Listo · ahora a usarlo',
    done_sub: 'Guardé todo. Abrí WhatsApp y decime "hola Zymplo"',
    done_cta: 'Abrir WhatsApp 💬',
  },
  en: {
    step: 'Step', of: 'of', back: 'Back', next: 'Next', skip: 'Skip',
    welcome_title: 'Your AI secretary is ready',
    welcome_sub: 'No tedious signup. Start on WhatsApp.',
    welcome_detecting: 'Detecting your profile...',
    welcome_ready: 'All set to start',
    oficio_title: 'What do you do?',
    oficio_sub: 'Tap your trade so I tailor everything to you',
    oficio_chosen: 'Got it, tailoring it for you',
    data_title: 'Confirm your details',
    data_sub: 'Auto-validated · zero paperwork',
    data_doc: 'Your tax ID',
    data_doc_help: 'We auto-verify with the IRS',
    data_name: 'What should we call you?',
    data_name_ph: 'Mike',
    data_phone: 'WhatsApp',
    data_phone_help: "We'll send a hi to confirm",
    demo_title: 'Your first charge · demo',
    demo_sub: "See what it'd look like for a real client",
    demo_amount: 'Charge',
    demo_to: 'To',
    demo_to_ph: 'Maria Smith',
    demo_send: 'Log the charge 💸',
    demo_sent: 'Done! Charge logged · just let your client know',
    done_title: "All set · let's roll",
    done_sub: 'Saved everything. Open WhatsApp and say "hi Zymplo"',
    done_cta: 'Open WhatsApp 💬',
  },
};

const langKey = (locale: string) => (locale.startsWith('pt') ? 'br' : locale.startsWith('en') ? 'en' : 'es');

const docByCountry: Record<string, { label: string; placeholder: string; pattern?: string }> = {
  br: { label: 'CNPJ / CPF', placeholder: '12.345.678/0001-90' },
  mx: { label: 'RFC', placeholder: 'XAXX010101000' },
  us: { label: 'EIN / SSN', placeholder: '12-3456789' },
  co: { label: 'NIT / Cédula', placeholder: '900.123.456-7' },
  es: { label: 'NIF / DNI', placeholder: '12345678A' },
  ar: { label: 'CUIT', placeholder: '20-12345678-3' },
  py: { label: 'RUC', placeholder: '12345678-9' },
};

// Phone country codes · pre-selected by current subdomain · user can override (covers travelers / dual-country MEIs)
type PhoneCountry = { iso: string; flag: string; name: string; code: string; nationalPh: string };
const PHONE_COUNTRIES: PhoneCountry[] = [
  // Primary 7 (Zymplo coverage) — pre-fill order
  { iso: 'br', flag: '🇧🇷', name: 'Brasil', code: '55', nationalPh: '11 99999-9999' },
  { iso: 'mx', flag: '🇲🇽', name: 'México', code: '52', nationalPh: '55 1234 5678' },
  { iso: 'us', flag: '🇺🇸', name: 'United States', code: '1', nationalPh: '305 123 4567' },
  { iso: 'co', flag: '🇨🇴', name: 'Colombia', code: '57', nationalPh: '300 123 4567' },
  { iso: 'es', flag: '🇪🇸', name: 'España', code: '34', nationalPh: '612 345 678' },
  { iso: 'ar', flag: '🇦🇷', name: 'Argentina', code: '54', nationalPh: '11 1234-5678' },
  { iso: 'py', flag: '🇵🇾', name: 'Paraguay', code: '595', nationalPh: '981 234 567' },
  // Common neighbors / migration corridors
  { iso: 'pt', flag: '🇵🇹', name: 'Portugal', code: '351', nationalPh: '912 345 678' },
  { iso: 'cl', flag: '🇨🇱', name: 'Chile', code: '56', nationalPh: '9 1234 5678' },
  { iso: 'pe', flag: '🇵🇪', name: 'Perú', code: '51', nationalPh: '912 345 678' },
  { iso: 'uy', flag: '🇺🇾', name: 'Uruguay', code: '598', nationalPh: '99 123 456' },
  { iso: 'bo', flag: '🇧🇴', name: 'Bolivia', code: '591', nationalPh: '7 1234 5678' },
  { iso: 've', flag: '🇻🇪', name: 'Venezuela', code: '58', nationalPh: '414 123 4567' },
  { iso: 'ec', flag: '🇪🇨', name: 'Ecuador', code: '593', nationalPh: '99 123 4567' },
  { iso: 'do', flag: '🇩🇴', name: 'Rep. Dominicana', code: '1', nationalPh: '809 123 4567' },
  { iso: 'gt', flag: '🇬🇹', name: 'Guatemala', code: '502', nationalPh: '5123 4567' },
  { iso: 'cr', flag: '🇨🇷', name: 'Costa Rica', code: '506', nationalPh: '8123 4567' },
  { iso: 'pa', flag: '🇵🇦', name: 'Panamá', code: '507', nationalPh: '6123 4567' },
  { iso: 'pr', flag: '🇵🇷', name: 'Puerto Rico', code: '1', nationalPh: '787 123 4567' },
];

// Strip non-digits and apply a soft national format (groups of 2-4 digits w/ dashes for readability)
function formatNational(digits: string, isoCode: string): string {
  const d = digits.replace(/\D/g, '');
  if (!d) return '';
  if (isoCode === 'br') {
    if (d.length <= 2) return d;
    if (d.length <= 7) return `${d.slice(0, 2)} ${d.slice(2)}`;
    return `${d.slice(0, 2)} ${d.slice(2, 7)}-${d.slice(7, 11)}`;
  }
  // Generic: 3-3-4 or 2-4-4
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 11)}`;
}

export default function Onboarding5Steps({ country, whatsappNumber = '5511999999999' }: Props) {
  const [step, setStep] = useState(0);
  const [oficio, setOficio] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [amount, setAmount] = useState(150);
  const [clientName, setClientName] = useState('');
  const [demoSent, setDemoSent] = useState(false);
  const [welcomeReady, setWelcomeReady] = useState(false);

  // Phone state · pre-select country by subdomain · user can override via dropdown
  const initialPhoneCountry = PHONE_COUNTRIES.find((p) => p.iso === country.slug) ?? PHONE_COUNTRIES[0];
  const [phoneCountry, setPhoneCountry] = useState<PhoneCountry>(initialPhoneCountry);
  const [phoneDigits, setPhoneDigits] = useState(''); // raw digits only (national)
  const [phonePickerOpen, setPhonePickerOpen] = useState(false);
  const phoneE164 = phoneDigits ? `+${phoneCountry.code}${phoneDigits}` : '';

  const lang = langKey(country.locale);
  const t = COPY[lang];
  const labelLang = lang === 'br' ? 'br' : lang === 'en' ? 'en' : 'es';
  const docMeta = docByCountry[country.slug] ?? docByCountry.br;

  useEffect(() => {
    if (step === 0) {
      const id = setTimeout(() => setWelcomeReady(true), 1400);
      return () => clearTimeout(id);
    }
  }, [step]);

  const stepNames = ['welcome', 'oficio', 'data', 'demo', 'done'];
  const total = stepNames.length;

  const wa = useMemo(() => {
    const text = encodeURIComponent(`oi Zymplo, sou ${name || 'novo'} ${oficio ? `(${oficio})` : ''}`);
    return `https://wa.me/${whatsappNumber}?text=${text}`;
  }, [name, oficio, whatsappNumber]);

  const canNext =
    (step === 0 && welcomeReady) ||
    (step === 1 && !!oficio) ||
    (step === 2 && name.length > 1 && doc.length > 4 && phoneDigits.length >= 7) ||
    (step === 3 && demoSent) ||
    step === 4;

  const goNext = () => setStep((s) => Math.min(s + 1, total - 1));
  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 md:py-20">
      {/* Progress bar */}
      <div className="flex items-center gap-2 mb-8" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={total}>
        {stepNames.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${
              i <= step ? 'bg-turquesa' : 'bg-ink/10'
            }`}
          />
        ))}
      </div>
      <div className="text-xs uppercase tracking-widest text-mute font-bold mb-2">
        {t.step} {step + 1} {t.of} {total}
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="text-center"
          >
            <div className="mx-auto w-32 h-32 rounded-full bg-gradient-to-br from-turquesa to-turquesa-dark flex items-center justify-center shadow-[0_20px_60px_-20px_rgba(20,184,166,0.6)] mb-6">
              <motion.svg
                viewBox="0 0 96 96"
                width="64"
                height="64"
                animate={welcomeReady ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                transition={welcomeReady ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } : {}}
              >
                <g fill="none" stroke="#FAFBFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M26 44 L40 28 L54 44 L72 22" />
                  <path d="M22 56 Q48 86 74 56" />
                </g>
                <g id="IHS-Jn651" style={{ display: 'none' }} aria-hidden="true">
                  <path transform="translate(35.9880 52.6154) scale(0.013187)" d="M268.79 -700V0H118.79V-700ZM121.79 -73V0H41.79V-10Q41.79 -10 48.29 -10Q54.79 -10 54.79 -10Q80.79 -10 99.29 -28.5Q117.79 -47 118.79 -73ZM121.79 -627H118.79Q117.79 -653 99.29 -671.5Q80.79 -690 54.79 -690Q54.79 -690 48.29 -690Q41.79 -690 41.79 -690V-700H121.79ZM265.79 -73H268.79Q269.79 -47 288.29 -28.5Q306.79 -10 332.79 -10Q332.79 -10 338.79 -10Q344.79 -10 345.79 -10V0H265.79ZM265.79 -627V-700H345.79V-690Q344.79 -690 338.79 -690Q332.79 -690 332.79 -690Q306.79 -690 288.29 -671.5Q269.79 -653 268.79 -627ZM1129.36 -700V0H979.36V-700ZM655.36 -700V0H505.36V-700ZM988.36 -369.5V-327.36H645.36V-369.5ZM508.36 -73V0H428.36V-10Q428.36 -10 434.86 -10Q441.36 -10 441.36 -10Q467.36 -10 485.86 -28.5Q504.36 -47 505.36 -73ZM508.36 -627H505.36Q504.36 -653 485.86 -671.5Q467.36 -690 441.36 -690Q441.36 -690 434.86 -690Q428.36 -690 428.36 -690V-700H508.36ZM652.36 -73H655.36Q656.36 -47 674.86 -28.5Q693.36 -10 719.36 -10Q719.36 -10 725.36 -10Q731.36 -10 732.36 -10V0H652.36ZM652.36 -627V-700H732.36V-690Q731.36 -690 725.36 -690Q719.36 -690 719.36 -690Q693.36 -690 674.86 -671.5Q656.36 -653 655.36 -627ZM982.36 -73V0H902.36V-10Q903.36 -10 909.36 -10Q915.36 -10 915.36 -10Q941.36 -10 960.36 -28.5Q979.36 -47 979.36 -73ZM982.36 -627H979.36Q979.36 -653 960.36 -671.5Q941.36 -690 915.36 -690Q915.36 -690 909.36 -690Q903.36 -690 902.36 -690V-700H982.36ZM1126.36 -73H1129.36Q1130.36 -47 1148.86 -28.5Q1167.36 -10 1193.36 -10Q1193.36 -10 1199.86 -10Q1206.36 -10 1206.36 -10V0H1126.36ZM1126.36 -627V-700H1206.36V-690Q1206.36 -690 1199.86 -690Q1193.36 -690 1193.36 -690Q1167.36 -690 1148.86 -671.5Q1130.36 -653 1129.36 -627ZM1525.25 -714Q1544.89 -714 1574.62 -712Q1604.36 -710 1635.52 -706.5Q1666.68 -703 1690.59 -699.5Q1714.5 -696 1723.11 -692L1710.96 -556.71H1701.36Q1701.36 -608.96 1662.59 -640.41Q1623.82 -671.86 1560.43 -671.86Q1501.79 -671.86 1466.57 -644.04Q1431.36 -616.21 1429.54 -575.68Q1427.71 -546.36 1447.75 -524.2Q1467.79 -502.04 1499.29 -483.07L1690.21 -358.75Q1736 -332.57 1759.36 -290.86Q1782.71 -249.14 1779.68 -193.04Q1775.43 -95.46 1705.5 -40.73Q1635.57 14 1515.57 14Q1470.93 14 1429.62 6.57Q1388.32 -0.86 1356 -14.57Q1323.68 -28.29 1304.89 -47.07Q1297.04 -68.54 1298.25 -99.82Q1299.46 -131.11 1308.02 -163.07Q1316.57 -195.04 1329.04 -216.43H1338.04Q1334.25 -164.82 1356.5 -121.36Q1378.75 -77.89 1422.66 -52.62Q1466.57 -27.36 1526.36 -28.14Q1591.68 -29.32 1628.14 -61.48Q1664.61 -93.64 1664.61 -140.29Q1664.61 -171.11 1645.8 -196.13Q1627 -221.14 1584.93 -243.61L1410.54 -359.68Q1356.86 -390.11 1333.02 -437.27Q1309.18 -484.43 1314.64 -538.93Q1318.89 -590.64 1344.96 -630.25Q1371.04 -669.86 1416.61 -691.93Q1462.18 -714 1525.25 -714ZM1724.32 -704 1722.5 -683H1604.61V-704Z" />
                </g>
              </motion.svg>
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tightest">{t.welcome_title}</h1>
            <p className="mt-3 text-mute text-lg max-w-md mx-auto">{t.welcome_sub}</p>
            <motion.div
              className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-turquesa-deeper"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              {welcomeReady ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-success" /> {t.welcome_ready}
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-turquesa animate-pulse" /> {t.welcome_detecting}
                </>
              )}
            </motion.div>
          </motion.div>
        )}

        {step === 1 && (
          <motion.div
            key="oficio"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tightest text-center">{t.oficio_title}</h2>
            <p className="mt-2 text-mute text-center">{t.oficio_sub}</p>
            <div className="mt-8 grid grid-cols-3 sm:grid-cols-4 gap-2">
              {OFICIOS.map((o) => {
                const selected = oficio === o.id;
                return (
                  <button
                    type="button"
                    key={o.id}
                    onClick={() => setOficio(o.id)}
                    style={{ transition: 'transform 0.4s var(--ease-spring), border-color 0.25s var(--ease-out-expo), background-color 0.25s var(--ease-out-expo), box-shadow 0.3s var(--ease-out-expo)' }}
                    className={`group flex flex-col items-center gap-1 p-3 rounded-2xl border-2 ${
                      selected
                        ? 'border-turquesa bg-turquesa-paler shadow-[0_8px_24px_-8px_rgba(20,184,166,0.5)] scale-105'
                        : 'border-ink/5 bg-paper hover:border-turquesa/40 hover:bg-turquesa-paler/40 hover:-translate-y-0.5'
                    }`}
                  >
                    <span className="text-3xl" aria-hidden="true">{o.emoji}</span>
                    <span className={`text-xs font-bold text-center leading-tight ${selected ? 'text-turquesa-deeper' : 'text-slate'}`}>
                      {(o.label as Record<string, string>)[labelLang] ?? o.label.br}
                    </span>
                  </button>
                );
              })}
            </div>
            {oficio && (
              <motion.p
                className="mt-6 text-center text-turquesa-deeper font-semibold"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                ✨ {t.oficio_chosen}
              </motion.p>
            )}
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="data"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
          >
            <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tightest text-center">{t.data_title}</h2>
            <p className="mt-2 text-mute text-center">{t.data_sub}</p>
            <div className="mt-8 space-y-5">
              <label className="block">
                <span className="text-sm font-bold text-slate">{t.data_name}</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName((e.target as HTMLInputElement).value)}
                  placeholder={t.data_name_ph}
                  className="mt-1 w-full px-4 py-3 rounded-2xl border-2 border-ink/10 bg-paper focus:border-turquesa focus:outline-none transition font-semibold"
                />
              </label>
              <label className="block">
                <span className="text-sm font-bold text-slate">{docMeta.label}</span>
                <input
                  type="text"
                  value={doc}
                  onChange={(e) => setDoc((e.target as HTMLInputElement).value)}
                  placeholder={docMeta.placeholder}
                  className="mt-1 w-full px-4 py-3 rounded-2xl border-2 border-ink/10 bg-paper focus:border-turquesa focus:outline-none transition font-mono"
                />
                <span className="mt-1 inline-flex items-center gap-1 text-xs text-success font-semibold">
                  ✓ {t.data_doc_help}
                </span>
              </label>
              <label className="block">
                <span className="text-sm font-bold text-slate">{t.data_phone}</span>
                <div className="mt-1 flex gap-2 relative">
                  {/* Country picker · pre-selected by subdomain · user can override */}
                  <button
                    type="button"
                    onClick={() => setPhonePickerOpen((v) => !v)}
                    aria-haspopup="listbox"
                    aria-expanded={phonePickerOpen}
                    aria-label={`Country code: ${phoneCountry.name} +${phoneCountry.code}`}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-3 rounded-2xl border-2 border-ink/10 bg-paper hover:border-turquesa/40 transition font-bold text-slate"
                  >
                    <span className="text-lg leading-none">{phoneCountry.flag}</span>
                    <span className="font-mono text-sm">+{phoneCountry.code}</span>
                    <svg className="w-3 h-3 text-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
                  </button>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={formatNational(phoneDigits, phoneCountry.iso)}
                    onChange={(e) => {
                      const raw = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 12);
                      setPhoneDigits(raw);
                    }}
                    placeholder={phoneCountry.nationalPh}
                    aria-label={t.data_phone}
                    className="flex-1 min-w-0 px-4 py-3 rounded-2xl border-2 border-ink/10 bg-paper focus:border-turquesa focus:outline-none transition font-mono"
                  />

                  {phonePickerOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setPhonePickerOpen(false)}
                      />
                      <ul
                        role="listbox"
                        className="absolute z-40 left-0 top-full mt-1.5 w-72 max-h-72 overflow-y-auto bg-white rounded-2xl shadow-2xl border border-ink/10 py-1.5"
                      >
                        {PHONE_COUNTRIES.map((p) => (
                          <li key={p.iso + p.code}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={phoneCountry.iso === p.iso}
                              onClick={() => { setPhoneCountry(p); setPhonePickerOpen(false); }}
                              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-turquesa-paler transition ${phoneCountry.iso === p.iso ? 'bg-turquesa-paler/60' : ''}`}
                            >
                              <span className="text-lg leading-none">{p.flag}</span>
                              <span className="flex-1 text-sm font-semibold text-ink truncate">{p.name}</span>
                              <span className="font-mono text-xs text-mute">+{p.code}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="text-xs text-mute">{t.data_phone_help}</span>
                  {phoneE164 && (
                    <span className="text-xs text-success font-mono font-semibold whitespace-nowrap">{phoneE164}</span>
                  )}
                </div>
              </label>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="demo"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
          >
            <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tightest text-center">{t.demo_title}</h2>
            <p className="mt-2 text-mute text-center">{t.demo_sub}</p>
            <div className="mt-8 grid md:grid-cols-2 gap-6 items-center">
              <div className="space-y-4">
                <label className="block">
                  <span className="text-sm font-bold text-slate">{t.demo_to}</span>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName((e.target as HTMLInputElement).value)}
                    placeholder={t.demo_to_ph}
                    disabled={demoSent}
                    className="mt-1 w-full px-4 py-3 rounded-2xl border-2 border-ink/10 bg-paper focus:border-turquesa focus:outline-none disabled:opacity-60"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-bold text-slate">
                    {t.demo_amount} <span className="text-turquesa-deeper">{country.currency.symbol}</span>
                  </span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(Number((e.target as HTMLInputElement).value || 0))}
                    disabled={demoSent}
                    className="mt-1 w-full px-4 py-3 rounded-2xl border-2 border-ink/10 bg-paper focus:border-turquesa focus:outline-none font-display text-2xl font-bold disabled:opacity-60"
                  />
                </label>
                {!demoSent && (
                  <button
                    type="button"
                    onClick={() => setDemoSent(true)}
                    disabled={!clientName || amount < 1}
                    style={{ transition: 'transform 0.4s var(--ease-spring), background-color 0.2s var(--ease-out-expo), box-shadow 0.3s var(--ease-out-expo)' }}
                    className="w-full px-6 py-4 rounded-2xl bg-turquesa hover:bg-turquesa-dark hover:-translate-y-0.5 active:translate-y-0 text-white font-bold text-lg shadow-[0_12px_32px_-12px_rgba(20,184,166,0.6)] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  >
                    {t.demo_send}
                  </button>
                )}
                {demoSent && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="px-4 py-3 rounded-2xl bg-success/10 border border-success/30 text-success font-bold"
                  >
                    ✓ {t.demo_sent}
                  </motion.div>
                )}
              </div>
              <div className="relative aspect-square max-w-xs mx-auto rounded-3xl bg-gradient-to-br from-ink to-slate p-6 flex flex-col items-center justify-center text-paper">
                <div className="text-xs uppercase tracking-widest font-bold text-turquesa-light">
                  {country.payments[0] ?? ''}
                </div>
                <div className="mt-2 font-display text-4xl font-bold">
                  {country.currency.format(amount || 0)}
                </div>
                <svg viewBox="0 0 100 100" className="w-32 h-32 mt-3" aria-label="QR code demo">
                  <rect width="100" height="100" fill="#FAFBFF" />
                  {Array.from({ length: 64 }).map((_, i) => {
                    const x = (i % 8) * 12 + 2;
                    const y = Math.floor(i / 8) * 12 + 2;
                    const seed = (i * 7919 + (clientName.length || 1) * 31 + amount) % 7;
                    if (seed < 3) return null;
                    return <rect key={i} x={x} y={y} width="10" height="10" fill="#0A0B14" />;
                  })}
                  <rect x="2" y="2" width="22" height="22" fill="none" stroke="#0A0B14" stroke-width="3" />
                  <rect x="76" y="2" width="22" height="22" fill="none" stroke="#0A0B14" stroke-width="3" />
                  <rect x="2" y="76" width="22" height="22" fill="none" stroke="#0A0B14" stroke-width="3" />
                </svg>
                <div className="mt-2 text-xs opacity-70 truncate max-w-full">
                  {clientName || t.demo_to_ph}
                </div>
                {demoSent && (
                  <motion.div
                    className="absolute inset-0 pointer-events-none"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    {Array.from({ length: 18 }).map((_, i) => (
                      <motion.span
                        key={i}
                        className="absolute w-2 h-2 rounded-full"
                        style={{
                          background: ['#14B8A6', '#5EEAD4', '#623AE6', '#F59E0B'][i % 4],
                          left: `${(i * 53) % 100}%`,
                          top: '50%',
                        }}
                        initial={{ y: 0, opacity: 1 }}
                        animate={{ y: 200, opacity: 0, x: (i % 2 ? 1 : -1) * (20 + i * 4) }}
                        transition={{ duration: 1.4 + (i % 3) * 0.2, ease: 'easeOut' }}
                      />
                    ))}
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="text-center"
          >
            <motion.div
              className="mx-auto w-24 h-24 rounded-full bg-success/10 border-2 border-success flex items-center justify-center mb-6"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 1.6, repeat: Infinity }}
            >
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#22C55E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </motion.div>
            <h2 className="font-display text-4xl md:text-5xl font-bold tracking-tightest">{t.done_title}</h2>
            <p className="mt-3 text-mute text-lg max-w-md mx-auto">{t.done_sub}</p>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              style={{ transition: 'transform 0.4s var(--ease-spring), background-color 0.2s var(--ease-out-expo), box-shadow 0.3s var(--ease-out-expo)' }}
              className="mt-8 inline-flex items-center gap-2 px-8 py-4 rounded-full bg-success hover:bg-[#1BA651] hover:-translate-y-0.5 active:translate-y-0 text-white font-bold text-lg shadow-[0_16px_40px_-12px_rgba(34,197,94,0.6)]"
            >
              {t.done_cta}
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Nav buttons */}
      {step < total - 1 && (
        <div className="mt-12 flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            disabled={step === 0}
            className="px-5 py-2.5 rounded-full text-sm font-bold text-slate hover:bg-ink/5 transition disabled:opacity-30 disabled:cursor-not-allowed"
          >
            ← {t.back}
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={!canNext}
            style={{ transition: 'transform 0.35s var(--ease-spring), background-color 0.2s var(--ease-out-expo)' }}
            className="px-6 py-2.5 rounded-full bg-ink hover:bg-slate hover:-translate-y-0.5 active:translate-y-0 text-paper text-sm font-bold disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            {t.next} →
          </button>
        </div>
      )}
    </div>
  );
}
