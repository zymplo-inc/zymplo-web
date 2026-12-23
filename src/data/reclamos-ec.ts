/**
 * Libro de reclamos de Zymplo en Ecuador · lo que dice la página, lo que dice el correo y los límites del formulario.
 * Una sola fuente para la página (Astro), el punto del servidor (`functions/ec/api/reclamos.ts`) y los candados.
 *
 * Qué pide la ley de Ecuador (texto oficial leído el 23-dic-2026):
 *   - Ley Orgánica de Defensa del Consumidor (Ley 2000-21, Registro Oficial Suplemento 116 del 10-jul-2000), art. 4 num. 12:
 *     derecho a un libro de reclamos que esté a disposición del consumidor.
 *   - Reglamento General a esa ley (Decreto Ejecutivo 1314), art. 5: el libro es «todo tipo de registro, ya sea en medio
 *     magnético o escrito» y trae: nombres completos, cédula o pasaporte, RUC si es persona jurídica, teléfono o dirección,
 *     correo si lo tiene, motivo de la queja, fecha del inconveniente y pedido del consumidor. «Se otorgará constancia de la
 *     presentación del reclamo, a pedido del consumidor».
 *   - Plazo de respuesta: la ley no fija uno para este caso. El único plazo del Reglamento para reclamos (art. 33, quince días)
 *     es para los servicios públicos domiciliarios. Por eso la página NO promete un plazo.
 *   - Si la persona no queda conforme: Defensoría del Pueblo, ley art. 81 (conoce los reclamos y quejas de los consumidores).
 *   - Datos personales: Ley Orgánica de Protección de Datos Personales (Registro Oficial Suplemento 459 del 26-may-2021),
 *     art. 7 num. 2 (tratamiento por obligación legal), art. 10 letra e (pertinencia y minimización) y letra i (plazo de
 *     conservación y borrado), art. 12 (derecho a la información: n.º 4 plazo de conservación, n.º 8 quién es el responsable y cómo
 *     contactarlo, n.º 10 transferencias, n.º 11 qué pasa si no se dan los datos, n.º 14 y 16 derechos y reclamo ante la autoridad).
 *
 * El texto legal de esta página lo revisa Carlos antes de publicarse (D-EC12-1).
 * El plazo de conservación (24 meses desde que se presenta el reclamo) es la decisión D-EC12-2: si legal fija otro, se cambia
 * `PLAZO_DE_CONSERVACION_EN_MESES` y los tres textos y las pruebas lo siguen.
 */

export type Idioma = 'es' | 'pt' | 'en';
export const IDIOMAS: readonly Idioma[] = ['es', 'pt', 'en'];

export const CORREO_DE_SOPORTE = 'support@zymplo.com';

/** D-EC12-2: cuánto se guardan el reclamo y sus correos, contado desde que se presenta. Después se borran. */
export const PLAZO_DE_CONSERVACION_EN_MESES = 24;

/**
 * Quién responde por los datos (LOPDP art. 12 n.º 8). El domicilio es el que ya publica la política de privacidad
 * (`src/components/Legal/Privacy/Es.astro`, sección 1) para los países sin entidad propia.
 */
export const RESPONSABLE = {
  nombre: 'Zymplo Inc.',
  domicilio: 'Newark, DE 19713, Estados Unidos',
  correo: 'privacy@zymplo.com',
} as const;

/** Dónde vive cada versión de la página (dentro de la carpeta `ec/` del build: el proxy de países la resuelve desde `ec.zymplo.com`). */
export const RUTA_DE_LA_PAGINA: Record<Idioma, string> = {
  es: '/ec/reclamos/',
  pt: '/ec/pt/reclamos/',
  en: '/ec/en/reclamos/',
};
/** La dirección pública de cada versión (la que declara su canónica). */
export const CANONICA_DE_LA_PAGINA: Record<Idioma, string> = {
  es: 'https://ec.zymplo.com/reclamos/',
  pt: 'https://ec.zymplo.com/pt/reclamos/',
  en: 'https://ec.zymplo.com/en/reclamos/',
};
/**
 * El punto del servidor. Va bajo `/ec/`: el proxy de los subdominios de país antepone `/{cc}/` a toda ruta que no lo traiga, así que
 * esta ruta llega igual desde `ec.zymplo.com`, desde el dominio principal y desde el proyecto de Pages.
 */
export const PUNTO_DEL_SERVIDOR = '/ec/api/reclamos';

/** Los límites del formulario. El navegador los usa para avisar y el servidor para decidir: son los mismos. */
export const LIMITES = {
  nombre: { min: 3, max: 120 },
  contacto: { min: 5, max: 200 },
  correo: { max: 254 },
  documentoPasaporte: { min: 5, max: 20 },
  motivo: { min: 10, max: 2000 },
  pedido: { min: 5, max: 1000 },
  /** Lo más grande que acepta el servidor en el cuerpo de la solicitud. */
  cuerpoEnBytes: 20_000,
  /** Reclamos que se aceptan por dirección en cada ventana. */
  topePorDireccion: 5,
  /** Copias que se mandan al mismo correo de destino en cada ventana, vengan de la dirección que vengan. */
  topePorCorreo: 3,
  ventanaEnSegundos: 3600,
  /** Largo máximo del enlace `mailto:` de respaldo (los navegadores y programas de correo cortan los muy largos). */
  mailtoMaxCaracteres: 1800,
  /** El reclamo no puede ser de antes de esto (descarta fechas sin sentido). */
  fechaMinima: '2000-01-01',
} as const;

/** Las normas leídas, con su enlace. */
export const FUENTES_LEGALES = [
  {
    clave: 'ley',
    nombre: 'Ley Orgánica de Defensa del Consumidor (Ley 2000-21), arts. 4 num. 12 y 81',
    url: 'https://arconel.gob.ec/wp-content/uploads/downloads/2024/08/LEY_ORGANICA_DE_DEFENSA_DEL_CONSUMIDOR.pdf',
  },
  {
    clave: 'reglamento',
    nombre: 'Reglamento General a la Ley Orgánica de Defensa del Consumidor (Decreto Ejecutivo 1314), arts. 5 y 33',
    url: 'https://www.aguaquito.gob.ec/sites/default/files/documentos/reglamento_general_a_la_ley_organica_de_defensa_del_consumidor_0.pdf',
  },
  {
    clave: 'datos',
    nombre: 'Ley Orgánica de Protección de Datos Personales, arts. 7, 10 y 12',
    url: 'https://www.consejodecomunicacion.gob.ec/wp-content/uploads/downloads/2023/12/lotaip/Ley%20Org%C3%A1nica%20de%20Protecci%C3%B3n%20de%20Datos%20Personales.pdf',
  },
] as const;

/** Lo que el navegador necesita para hablar con la persona: etiquetas, ayudas y mensajes. */
export interface TextosDelCliente {
  enviar: string;
  enviando: string;
  /** «Este dato es obligatorio.» */
  requerido: string;
  invalido: string;
  largoMinimo: string;
  futuro: string;
  /** «Hubo datos por corregir arriba.» */
  porCorregir: string;
  exitoTitulo: string;
  exitoCodigo: string;
  /** «Te enviamos una copia a {correo}.» */
  exitoCopia: string;
  /** «No pudimos enviarte la copia por correo.» (dejó correo y la copia no salió) */
  exitoSinCopia: string;
  /** «No dejaste correo, así que no hay copia por correo.» */
  exitoSinCorreo: string;
  exitoGuarda: string;
  noRecibido: string;
  noRecibidoOtroMedio: string;
  abrirCorreo: string;
  demasiados: string;
  correoAsunto: string;
  correoIntro: string;
}

export interface TextosDePagina {
  /** `lang` del documento. */
  lang: string;
  titulo: string;
  descripcion: string;
  h1: string;
  intro: string;
  idiomas: { es: string; pt: string; en: string };
  comoFunciona: { titulo: string; pasos: string[] };
  plazo: { titulo: string; texto: string };
  defensoria: { titulo: string; texto: string };
  formulario: {
    titulo: string;
    obligatorio: string;
    nombre: string;
    empresa: string;
    ruc: string;
    rucAyuda: string;
    documentoTipo: string;
    cedula: string;
    pasaporte: string;
    documento: string;
    contacto: string;
    contactoAyuda: string;
    correo: string;
    correoAyuda: string;
    fecha: string;
    motivo: string;
    pedido: string;
    pedidoAyuda: string;
    trampa: string;
  };
  datos: { titulo: string; texto: string[]; politica: string };
  fuentes: { titulo: string; intro: string };
  sinJs: string;
  volver: string;
  pie: string;
  cliente: TextosDelCliente;
}

export const TEXTOS: Record<Idioma, TextosDePagina> = {
  es: {
    lang: 'es-EC',
    titulo: 'Libro de reclamos · Zymplo Ecuador',
    descripcion: 'Presenta un reclamo sobre Zymplo en Ecuador. Recibes un código de seguimiento y, si dejas tu correo, una copia.',
    h1: 'Libro de reclamos',
    intro:
      'Si algo de Zymplo no salió como esperabas, déjalo anotado aquí. Tu reclamo llega al buzón de nuestro equipo de soporte y tú recibes un código de seguimiento; si nos dejas tu correo, también una copia.',
    idiomas: { es: 'Español', pt: 'Português', en: 'English' },
    comoFunciona: {
      titulo: 'Cómo funciona',
      pasos: [
        'Llenas el formulario con los datos que pide la ley y nada más.',
        'Al enviarlo, ves tu código de seguimiento. Si dejaste tu correo, te llega también una copia. El código es tu constancia.',
        'El equipo de soporte recibe el mismo reclamo y te responde por el medio de contacto que dejaste. Cuando nos escribas, cita tu código.',
      ],
    },
    plazo: {
      titulo: 'Sobre el plazo de respuesta',
      texto:
        'La ley de defensa del consumidor no fija un plazo de respuesta para el libro de reclamos de un servicio como este. Por eso no te prometemos uno. (El plazo de quince días del Reglamento, art. 33, es para los servicios públicos domiciliarios.)',
    },
    defensoria: {
      titulo: 'Si no quedas conforme',
      texto:
        'Puedes acudir a la Defensoría del Pueblo, que conoce y se pronuncia sobre los reclamos y quejas de los consumidores (Ley Orgánica de Defensa del Consumidor, art. 81).',
    },
    formulario: {
      titulo: 'Tu reclamo',
      obligatorio: 'Todos los datos son obligatorios, menos el correo.',
      nombre: 'Nombres completos',
      empresa: 'Reclamo en nombre de una empresa',
      ruc: 'RUC de la empresa',
      rucAyuda: '13 dígitos.',
      documentoTipo: 'Documento de quien reclama',
      cedula: 'Cédula de ciudadanía',
      pasaporte: 'Pasaporte',
      documento: 'Número de documento',
      contacto: 'Teléfono o dirección',
      contactoAyuda: 'Uno de los dos, el que prefieras.',
      correo: 'Correo electrónico (opcional)',
      correoAyuda: 'Si lo escribes, te enviamos una copia con tu código de seguimiento. Si no, guarda el código que verás en pantalla.',
      fecha: 'Fecha del inconveniente',
      motivo: 'Motivo del reclamo',
      pedido: 'Qué pides',
      pedidoAyuda: 'Cómo quieres que lo resolvamos.',
      trampa: 'Deja este campo vacío',
    },
    datos: {
      titulo: 'Tus datos',
      texto: [
        'Los datos de este formulario son los que pide el Reglamento de la Ley Orgánica de Defensa del Consumidor para el libro de reclamos. Los usamos sólo para atender tu reclamo y, si nos dejas tu correo, enviarte la copia.',
        `Los tratamos porque la ley obliga a llevar el libro de reclamos (Ley Orgánica de Protección de Datos Personales, art. 7 num. 2). El responsable es ${RESPONSABLE.nombre}, con domicilio en ${RESPONSABLE.domicilio}. Para temas de tus datos, escribe a ${RESPONSABLE.correo}.`,
        `Conservamos tu reclamo y los correos que lo acompañan ${PLAZO_DE_CONSERVACION_EN_MESES} meses desde que lo presentas y después los borramos (Ley Orgánica de Protección de Datos Personales, art. 10 letra i y art. 12 n.º 4).`,
        'Tus datos salen de Ecuador: Cloudflare recibe el formulario y Resend envía los correos. Son empresas con servidores fuera de Ecuador, principalmente en Estados Unidos.',
        'Si no nos das los datos que pide la ley para el libro de reclamos, no podemos registrar tu reclamo por esta página. El correo es opcional: sin él no recibes la copia, pero ves tu código en pantalla.',
        `Tienes derecho a pedir acceso, rectificación, eliminación u oposición sobre tus datos, entre otros derechos: escribe a ${RESPONSABLE.correo}. Si no te respondemos o no quedas conforme, puedes reclamar ante la Superintendencia de Protección de Datos Personales, la autoridad de protección de datos de Ecuador.`,
      ],
      politica: 'Política de privacidad',
    },
    fuentes: {
      titulo: 'Qué dice la ley',
      intro: 'Esta página se basa en estas normas de Ecuador:',
    },
    sinJs: 'Para enviar el formulario hace falta JavaScript. Si no lo tienes activo, escríbenos a {correo} con los mismos datos.',
    volver: 'Volver a Zymplo',
    pie: 'Zymplo Inc.',
    cliente: {
      enviar: 'Enviar reclamo',
      enviando: 'Enviando…',
      requerido: 'Este dato es obligatorio.',
      invalido: 'Revisa este dato.',
      largoMinimo: 'Cuéntanos un poco más.',
      futuro: 'La fecha no puede ser de un día que aún no llegó.',
      porCorregir: 'Hay datos por corregir.',
      exitoTitulo: 'Recibimos tu reclamo',
      exitoCodigo: 'Tu código de seguimiento',
      exitoCopia: 'Te enviamos una copia a {correo}.',
      exitoSinCopia: 'No pudimos enviarte la copia por correo.',
      exitoSinCorreo: 'No dejaste correo, así que no hay copia por correo.',
      exitoGuarda: 'Guarda este código: es tu constancia. Cítalo cuando nos escribas.',
      noRecibido: 'No pudimos recibir tu reclamo en este momento.',
      noRecibidoOtroMedio: 'Puedes enviarlo por correo a {correo} con los mismos datos.',
      abrirCorreo: 'Abrir un correo con mis datos',
      demasiados: 'Enviaste varios reclamos seguidos. Espera un rato o escríbenos a {correo}.',
      correoAsunto: 'Reclamo · libro de reclamos Ecuador',
      correoIntro: 'Quiero presentar un reclamo.',
    },
  },
  pt: {
    lang: 'pt-BR',
    titulo: 'Livro de reclamações · Zymplo Equador',
    descripcion: 'Registre uma reclamação sobre a Zymplo no Equador. Você recebe um código de acompanhamento e, se deixar o seu e-mail, uma cópia.',
    h1: 'Livro de reclamações',
    intro:
      'Se algo na Zymplo não saiu como você esperava, deixe registrado aqui. Sua reclamação chega à caixa de entrada da nossa equipe de suporte e você recebe um código de acompanhamento; se deixar o seu e-mail, também uma cópia.',
    idiomas: { es: 'Español', pt: 'Português', en: 'English' },
    comoFunciona: {
      titulo: 'Como funciona',
      pasos: [
        'Você preenche o formulário com os dados que a lei pede e nada mais.',
        'Ao enviar, você vê seu código de acompanhamento. Se deixou o seu e-mail, também recebe uma cópia. O código é o seu comprovante.',
        'A equipe de suporte recebe a mesma reclamação e responde pelo meio de contato que você deixou. Quando nos escrever, cite o seu código.',
      ],
    },
    plazo: {
      titulo: 'Sobre o prazo de resposta',
      texto:
        'A lei de defesa do consumidor do Equador não fixa um prazo de resposta para o livro de reclamações de um serviço como este. Por isso não prometemos um. (O prazo de quinze dias do Regulamento, art. 33, vale para os serviços públicos domiciliares.)',
    },
    defensoria: {
      titulo: 'Se você não ficar satisfeito',
      texto:
        'Você pode recorrer à Defensoría del Pueblo (a Defensoria do Povo do Equador), que analisa e se pronuncia sobre as reclamações e queixas dos consumidores (Ley Orgánica de Defensa del Consumidor, art. 81).',
    },
    formulario: {
      titulo: 'Sua reclamação',
      obligatorio: 'Todos os dados são obrigatórios, menos o e-mail.',
      nombre: 'Nome completo',
      empresa: 'Reclamação em nome de uma empresa',
      ruc: 'RUC da empresa',
      rucAyuda: '13 dígitos.',
      documentoTipo: 'Documento de quem reclama',
      cedula: 'Cédula de cidadania (cédula)',
      pasaporte: 'Passaporte',
      documento: 'Número do documento',
      contacto: 'Telefone ou endereço',
      contactoAyuda: 'Um dos dois, o que preferir.',
      correo: 'E-mail (opcional)',
      correoAyuda: 'Se você preencher, enviamos uma cópia com o seu código de acompanhamento. Se não, guarde o código que aparecerá na tela.',
      fecha: 'Data do problema',
      motivo: 'Motivo da reclamação',
      pedido: 'O que você pede',
      pedidoAyuda: 'Como você quer que a gente resolva.',
      trampa: 'Deixe este campo vazio',
    },
    datos: {
      titulo: 'Seus dados',
      texto: [
        'Os dados deste formulário são os que o Regulamento da lei de defesa do consumidor do Equador pede para o livro de reclamações. Usamos só para atender a sua reclamação e, se você deixar o seu e-mail, enviar a cópia.',
        `Tratamos esses dados porque a lei obriga a manter o livro de reclamações (lei de proteção de dados pessoais do Equador, art. 7 nº 2). O responsável é a ${RESPONSABLE.nombre}, com sede em ${RESPONSABLE.domicilio}. Para assuntos dos seus dados, escreva para ${RESPONSABLE.correo}.`,
        `Guardamos a sua reclamação e os e-mails que a acompanham por ${PLAZO_DE_CONSERVACION_EN_MESES} meses a partir do registro e depois os apagamos (Lei Orgânica de Proteção de Dados Pessoais do Equador, art. 10, letra i, e art. 12, nº 4).`,
        'Seus dados saem do Equador: a Cloudflare recebe o formulário e a Resend envia os e-mails. São empresas com servidores fora do Equador, principalmente nos Estados Unidos.',
        'Se você não nos der os dados que a lei pede para o livro de reclamações, não podemos registrar a sua reclamação por esta página. O e-mail é opcional: sem ele você não recebe a cópia, mas vê o seu código na tela.',
        `Você tem direito de pedir acesso, retificação, eliminação ou oposição sobre os seus dados, entre outros direitos: escreva para ${RESPONSABLE.correo}. Se não respondermos ou você não ficar satisfeito, pode reclamar à Superintendencia de Protección de Datos Personales, a autoridade de proteção de dados do Equador.`,
      ],
      politica: 'Política de privacidade',
    },
    fuentes: {
      titulo: 'O que diz a lei',
      intro: 'Esta página se baseia nestas normas do Equador (em espanhol):',
    },
    sinJs: 'Para enviar o formulário é preciso JavaScript. Se ele estiver desativado, escreva para {correo} com os mesmos dados.',
    volver: 'Voltar para a Zymplo',
    pie: 'Zymplo Inc.',
    cliente: {
      enviar: 'Enviar reclamação',
      enviando: 'Enviando…',
      requerido: 'Este dado é obrigatório.',
      invalido: 'Confira este dado.',
      largoMinimo: 'Conte um pouco mais.',
      futuro: 'A data não pode ser de um dia que ainda não chegou.',
      porCorregir: 'Há dados para corrigir.',
      exitoTitulo: 'Recebemos a sua reclamação',
      exitoCodigo: 'Seu código de acompanhamento',
      exitoCopia: 'Enviamos uma cópia para {correo}.',
      exitoSinCopia: 'Não conseguimos enviar a cópia por e-mail.',
      exitoSinCorreo: 'Você não deixou e-mail, então não há cópia por e-mail.',
      exitoGuarda: 'Guarde este código: ele é o seu comprovante. Cite-o quando nos escrever.',
      noRecibido: 'Não conseguimos receber a sua reclamação agora.',
      noRecibidoOtroMedio: 'Você pode enviá-la por e-mail para {correo} com os mesmos dados.',
      abrirCorreo: 'Abrir um e-mail com os meus dados',
      demasiados: 'Você enviou várias reclamações seguidas. Espere um pouco ou escreva para {correo}.',
      correoAsunto: 'Reclamação · livro de reclamações Equador',
      correoIntro: 'Quero registrar uma reclamação.',
    },
  },
  en: {
    lang: 'en',
    titulo: 'Complaints book · Zymplo Ecuador',
    descripcion: 'File a complaint about Zymplo in Ecuador. You get a tracking code and, if you leave your email, a copy.',
    h1: 'Complaints book',
    intro:
      'If something about Zymplo did not go the way you expected, write it down here. Your complaint goes to our support team inbox and you get a tracking code; if you leave your email, you also get a copy.',
    idiomas: { es: 'Español', pt: 'Português', en: 'English' },
    comoFunciona: {
      titulo: 'How it works',
      pasos: [
        'You fill in the form with the details the law asks for, and nothing more.',
        'When you send it, you see your tracking code. If you left your email, a copy arrives there too. The code is your proof of filing.',
        'The support team gets the same complaint and answers through the contact you left. When you write to us, quote your code.',
      ],
    },
    plazo: {
      titulo: 'About the reply time',
      texto:
        "Ecuador's consumer protection law sets no reply deadline for the complaints book of a service like this one. That is why we do not promise one. (The fifteen-day deadline in the Regulation, art. 33, applies to public utilities delivered to the home.)",
    },
    defensoria: {
      titulo: 'If you are not satisfied',
      texto:
        'You can go to the Defensoría del Pueblo (Ecuador’s Ombudsman), which hears and rules on consumers’ complaints (Ley Orgánica de Defensa del Consumidor, art. 81).',
    },
    formulario: {
      titulo: 'Your complaint',
      obligatorio: 'All details are required except the email.',
      nombre: 'Full name',
      empresa: 'Complaint on behalf of a company',
      ruc: 'Company RUC',
      rucAyuda: '13 digits.',
      documentoTipo: 'ID of the person filing',
      cedula: 'National ID (cédula)',
      pasaporte: 'Passport',
      documento: 'ID number',
      contacto: 'Phone or address',
      contactoAyuda: 'One of the two, whichever you prefer.',
      correo: 'Email (optional)',
      correoAyuda: 'If you add it, we send you a copy with your tracking code. If not, keep the code you will see on screen.',
      fecha: 'Date of the problem',
      motivo: 'What happened',
      pedido: 'What you are asking for',
      pedidoAyuda: 'How you would like us to fix it.',
      trampa: 'Leave this field empty',
    },
    datos: {
      titulo: 'Your data',
      texto: [
        'The details in this form are the ones the Regulation to the consumer protection law asks for in the complaints book. We use them only to handle your complaint and, if you leave your email, send you the copy.',
        `We process them because the law requires a complaints book (Ecuador’s personal data protection law, art. 7 no. 2). The controller is ${RESPONSABLE.nombre}, based in Newark, DE 19713, United States. For anything about your data, write to ${RESPONSABLE.correo}.`,
        `We keep your complaint and its emails for ${PLAZO_DE_CONSERVACION_EN_MESES} months from filing, then delete them (Ecuador's Personal Data Protection Law, art. 10 letter i and art. 12 no. 4).`,
        'Your data leaves Ecuador: Cloudflare receives the form and Resend sends the emails. They are companies with servers outside Ecuador, mainly in the United States.',
        'If you do not give us the details the law asks for in the complaints book, we cannot register your complaint through this page. The email is optional: without it you get no copy, but you see your code on screen.',
        `You have the right to ask for access, correction, deletion or objection regarding your data, among other rights: write to ${RESPONSABLE.correo}. If we do not answer or you are not satisfied, you can complain to the Superintendencia de Protección de Datos Personales, Ecuador’s data protection authority.`,
      ],
      politica: 'Privacy policy',
    },
    fuentes: {
      titulo: 'What the law says',
      intro: 'This page is based on these Ecuadorian laws (in Spanish):',
    },
    sinJs: 'The form needs JavaScript. If it is off, write to us at {correo} with the same details.',
    volver: 'Back to Zymplo',
    pie: 'Zymplo Inc.',
    cliente: {
      enviar: 'Send complaint',
      enviando: 'Sending…',
      requerido: 'This detail is required.',
      invalido: 'Please check this detail.',
      largoMinimo: 'Please tell us a little more.',
      futuro: 'The date cannot be a day that has not happened yet.',
      porCorregir: 'Some details need fixing.',
      exitoTitulo: 'We got your complaint',
      exitoCodigo: 'Your tracking code',
      exitoCopia: 'We sent a copy to {correo}.',
      exitoSinCopia: 'We could not email you the copy.',
      exitoSinCorreo: 'You did not leave an email, so there is no copy by email.',
      exitoGuarda: 'Keep this code: it is your proof of filing. Quote it when you write to us.',
      noRecibido: 'We could not receive your complaint right now.',
      noRecibidoOtroMedio: 'You can send it by email to {correo} with the same details.',
      abrirCorreo: 'Open an email with my details',
      demasiados: 'You sent several complaints in a row. Please wait a while or write to {correo}.',
      correoAsunto: 'Complaint · Ecuador complaints book',
      correoIntro: 'I would like to file a complaint.',
    },
  },
};

/**
 * La copia que sale al correo que dejó la persona: TODO el texto es fijo. No lleva nada de lo que escribió quien llenó el
 * formulario (ni nombre, ni fecha, ni motivo, ni pedido), porque ese correo puede ser el de un tercero (D-EC12-2): lo único que
 * cambia de una copia a otra es el código de seguimiento, que genera el servidor.
 */
export interface TextosDelCorreo {
  asuntoCopia: string;
  saludo: string;
  constancia: string;
  codigo: string;
  siguiente: string;
  defensoria: string;
  /** Para quien recibe la copia sin haber presentado nada. */
  noFuiste: string;
  firma: string;
}

export const CORREO_DE_LA_COPIA: Record<Idioma, TextosDelCorreo> = {
  es: {
    asuntoCopia: 'Recibimos un reclamo con este correo · código {codigo}',
    saludo: 'Hola:',
    constancia:
      'Se presentó un reclamo en el libro de reclamos de Zymplo en Ecuador dejando este correo como contacto (Reglamento General a la Ley Orgánica de Defensa del Consumidor, art. 5). Este mensaje es la constancia.',
    codigo: 'Código de seguimiento',
    siguiente: 'Nuestro equipo de soporte recibió el mismo reclamo y se comunicará con quien lo presentó. Si quieres añadir algo, responde a este mensaje y cita el código.',
    defensoria: 'Si no quedas conforme, puedes acudir a la Defensoría del Pueblo (Ley Orgánica de Defensa del Consumidor, art. 81).',
    noFuiste: 'Si no fuiste tú quien presentó el reclamo, ignora este mensaje: no tienes que hacer nada.',
    firma: 'Zymplo',
  },
  pt: {
    asuntoCopia: 'Recebemos uma reclamação com este e-mail · código {codigo}',
    saludo: 'Olá:',
    constancia:
      'Foi registrada uma reclamação no livro de reclamações da Zymplo no Equador deixando este e-mail como contato (Regulamento Geral da Lei Orgânica de Defesa do Consumidor, art. 5). Esta mensagem é o comprovante.',
    codigo: 'Código de acompanhamento',
    siguiente: 'Nossa equipe de suporte recebeu a mesma reclamação e vai entrar em contato com quem a registrou. Se quiser acrescentar algo, responda a esta mensagem e cite o código.',
    defensoria: 'Se não ficar satisfeito, você pode recorrer à Defensoría del Pueblo, a Defensoria do Povo do Equador (Ley Orgánica de Defensa del Consumidor, art. 81).',
    noFuiste: 'Se não foi você quem registrou a reclamação, ignore esta mensagem: não precisa fazer nada.',
    firma: 'Zymplo',
  },
  en: {
    asuntoCopia: 'We received a complaint with this email · code {codigo}',
    saludo: 'Hello,',
    constancia:
      'A complaint was filed in the Zymplo complaints book in Ecuador leaving this email as the contact (General Regulation to the Ley Orgánica de Defensa del Consumidor, art. 5). This message is the proof of filing.',
    codigo: 'Tracking code',
    siguiente: 'Our support team received the same complaint and will get in touch with whoever filed it. If you want to add something, reply to this message and quote the code.',
    defensoria: 'If you are not satisfied, you can go to the Defensoría del Pueblo, Ecuador’s Ombudsman (Ley Orgánica de Defensa del Consumidor, art. 81).',
    noFuiste: 'If you are not the one who filed the complaint, ignore this message: you do not need to do anything.',
    firma: 'Zymplo',
  },
};

/** El enlace que el pie de la web nueva suma en Ecuador, en cada idioma. */
export const ENLACE_DEL_PIE: Record<Idioma, { texto: string; href: string }> = {
  es: { texto: 'Libro de reclamos', href: RUTA_DE_LA_PAGINA.es },
  pt: { texto: 'Livro de reclamações', href: RUTA_DE_LA_PAGINA.pt },
  en: { texto: 'Complaints book', href: RUTA_DE_LA_PAGINA.en },
};
