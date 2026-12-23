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
 *     art. 7 num. 2 (tratamiento por obligación legal), art. 10 letra e (pertinencia y minimización), art. 12 (derecho a la información).
 *
 * El texto legal de esta página lo revisa Carlos antes de publicarse (D-EC12-1).
 */

export type Idioma = 'es' | 'pt' | 'en';
export const IDIOMAS: readonly Idioma[] = ['es', 'pt', 'en'];

export const CORREO_DE_SOPORTE = 'support@zymplo.com';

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
  ventanaEnSegundos: 3600,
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
  exitoSinCopia: string;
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
    descripcion: 'Presenta un reclamo sobre Zymplo en Ecuador. Recibes un código de seguimiento y una copia en tu correo.',
    h1: 'Libro de reclamos',
    intro:
      'Si algo de Zymplo no salió como esperabas, déjalo anotado aquí. Tu reclamo llega al buzón de nuestro equipo de soporte y tú recibes una copia en tu correo, con un código de seguimiento.',
    idiomas: { es: 'Español', pt: 'Português', en: 'English' },
    comoFunciona: {
      titulo: 'Cómo funciona',
      pasos: [
        'Llenas el formulario con los datos que pide la ley y nada más.',
        'Al enviarlo, ves tu código de seguimiento y te llega una copia a tu correo. Esa copia es tu constancia.',
        'El equipo de soporte recibe el mismo reclamo y te escribe al correo que dejaste. Cuando nos escribas, cita tu código.',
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
      obligatorio: 'Todos los datos son obligatorios.',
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
      correo: 'Correo electrónico',
      correoAyuda: 'Aquí te enviamos la copia con tu código de seguimiento.',
      fecha: 'Fecha del inconveniente',
      motivo: 'Motivo del reclamo',
      pedido: 'Qué pides',
      pedidoAyuda: 'Cómo quieres que lo resolvamos.',
      trampa: 'Deja este campo vacío',
    },
    datos: {
      titulo: 'Tus datos',
      texto: [
        'Los datos de este formulario son los que pide el Reglamento de la Ley Orgánica de Defensa del Consumidor para el libro de reclamos. Los usamos sólo para atender tu reclamo y enviarte la copia.',
        'Los tratamos porque la ley obliga a llevar el libro de reclamos (Ley Orgánica de Protección de Datos Personales, art. 7 num. 2). Los conservamos mientras hagan falta para atender tu reclamo y para cumplir lo que la ley exija. El responsable es Zymplo Inc.',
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
      exitoCopia: 'Te enviamos una copia a {correo}. Esa copia es tu constancia.',
      exitoSinCopia: 'No pudimos enviarte la copia por correo. Guarda este código: es tu constancia.',
      exitoGuarda: 'Cita este código cuando nos escribas.',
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
    descripcion: 'Registre uma reclamação sobre a Zymplo no Equador. Você recebe um código de acompanhamento e uma cópia no seu e-mail.',
    h1: 'Livro de reclamações',
    intro:
      'Se algo na Zymplo não saiu como você esperava, deixe registrado aqui. Sua reclamação chega à caixa de entrada da nossa equipe de suporte e você recebe uma cópia no seu e-mail, com um código de acompanhamento.',
    idiomas: { es: 'Español', pt: 'Português', en: 'English' },
    comoFunciona: {
      titulo: 'Como funciona',
      pasos: [
        'Você preenche o formulário com os dados que a lei pede e nada mais.',
        'Ao enviar, você vê seu código de acompanhamento e recebe uma cópia no seu e-mail. Essa cópia é o seu comprovante.',
        'A equipe de suporte recebe a mesma reclamação e escreve para o e-mail que você deixou. Quando nos escrever, cite o seu código.',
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
      obligatorio: 'Todos os dados são obrigatórios.',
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
      correo: 'E-mail',
      correoAyuda: 'Aqui enviamos a cópia com o seu código de acompanhamento.',
      fecha: 'Data do problema',
      motivo: 'Motivo da reclamação',
      pedido: 'O que você pede',
      pedidoAyuda: 'Como você quer que a gente resolva.',
      trampa: 'Deixe este campo vazio',
    },
    datos: {
      titulo: 'Seus dados',
      texto: [
        'Os dados deste formulário são os que o Regulamento da lei de defesa do consumidor do Equador pede para o livro de reclamações. Usamos só para atender a sua reclamação e enviar a cópia.',
        'Tratamos esses dados porque a lei obriga a manter o livro de reclamações (lei de proteção de dados pessoais do Equador, art. 7 nº 2). Guardamos enquanto forem necessários para atender a sua reclamação e cumprir o que a lei exigir. O responsável é a Zymplo Inc.',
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
      exitoCopia: 'Enviamos uma cópia para {correo}. Essa cópia é o seu comprovante.',
      exitoSinCopia: 'Não conseguimos enviar a cópia por e-mail. Guarde este código: ele é o seu comprovante.',
      exitoGuarda: 'Cite este código quando nos escrever.',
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
    descripcion: 'File a complaint about Zymplo in Ecuador. You get a tracking code and a copy in your email.',
    h1: 'Complaints book',
    intro:
      'If something about Zymplo did not go the way you expected, write it down here. Your complaint goes to our support team inbox and you get a copy in your email, with a tracking code.',
    idiomas: { es: 'Español', pt: 'Português', en: 'English' },
    comoFunciona: {
      titulo: 'How it works',
      pasos: [
        'You fill in the form with the details the law asks for, and nothing more.',
        'When you send it, you see your tracking code and a copy arrives in your email. That copy is your proof of filing.',
        'The support team gets the same complaint and writes back to the email you left. When you write to us, quote your code.',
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
      obligatorio: 'All details are required.',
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
      correo: 'Email',
      correoAyuda: 'We send the copy with your tracking code here.',
      fecha: 'Date of the problem',
      motivo: 'What happened',
      pedido: 'What you are asking for',
      pedidoAyuda: 'How you would like us to fix it.',
      trampa: 'Leave this field empty',
    },
    datos: {
      titulo: 'Your data',
      texto: [
        'The details in this form are the ones the Regulation to the consumer protection law asks for in the complaints book. We use them only to handle your complaint and send you the copy.',
        'We process them because the law requires a complaints book (Ecuador’s personal data protection law, art. 7 no. 2). We keep them as long as needed to handle your complaint and to meet what the law requires. The controller is Zymplo Inc.',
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
      exitoCopia: 'We sent a copy to {correo}. That copy is your proof of filing.',
      exitoSinCopia: 'We could not email you the copy. Keep this code: it is your proof of filing.',
      exitoGuarda: 'Quote this code when you write to us.',
      noRecibido: 'We could not receive your complaint right now.',
      noRecibidoOtroMedio: 'You can send it by email to {correo} with the same details.',
      abrirCorreo: 'Open an email with my details',
      demasiados: 'You sent several complaints in a row. Please wait a while or write to {correo}.',
      correoAsunto: 'Complaint · Ecuador complaints book',
      correoIntro: 'I would like to file a complaint.',
    },
  },
};

/** El correo que recibe quien reclama (la copia con su código) y el que recibe el equipo, por idioma. */
export interface TextosDelCorreo {
  asuntoCopia: string;
  saludo: string;
  constancia: string;
  codigo: string;
  resumen: string;
  fecha: string;
  motivo: string;
  pedido: string;
  siguiente: string;
  defensoria: string;
  firma: string;
}

export const CORREO_DE_LA_COPIA: Record<Idioma, TextosDelCorreo> = {
  es: {
    asuntoCopia: 'Recibimos tu reclamo · código {codigo}',
    saludo: 'Hola, {nombre}:',
    constancia:
      'Esta es la constancia de que presentaste un reclamo en el libro de reclamos de Zymplo en Ecuador (Reglamento General a la Ley Orgánica de Defensa del Consumidor, art. 5).',
    codigo: 'Tu código de seguimiento',
    resumen: 'Lo que nos dejaste:',
    fecha: 'Fecha del inconveniente',
    motivo: 'Motivo',
    pedido: 'Tu pedido',
    siguiente: 'Nuestro equipo de soporte recibió el mismo reclamo y te escribirá a este correo. Si quieres añadir algo, responde a este mensaje y cita tu código.',
    defensoria: 'Si no quedas conforme, puedes acudir a la Defensoría del Pueblo (Ley Orgánica de Defensa del Consumidor, art. 81).',
    firma: 'Zymplo',
  },
  pt: {
    asuntoCopia: 'Recebemos a sua reclamação · código {codigo}',
    saludo: 'Olá, {nombre}:',
    constancia:
      'Este é o comprovante de que você registrou uma reclamação no livro de reclamações da Zymplo no Equador (Regulamento Geral da Lei Orgânica de Defesa do Consumidor, art. 5).',
    codigo: 'Seu código de acompanhamento',
    resumen: 'O que você nos deixou:',
    fecha: 'Data do problema',
    motivo: 'Motivo',
    pedido: 'O que você pede',
    siguiente: 'Nossa equipe de suporte recebeu a mesma reclamação e vai escrever para este e-mail. Se quiser acrescentar algo, responda a esta mensagem e cite o seu código.',
    defensoria: 'Se não ficar satisfeito, você pode recorrer à Defensoría del Pueblo, a Defensoria do Povo do Equador (Ley Orgánica de Defensa del Consumidor, art. 81).',
    firma: 'Zymplo',
  },
  en: {
    asuntoCopia: 'We got your complaint · code {codigo}',
    saludo: 'Hello, {nombre}:',
    constancia:
      'This is your proof that you filed a complaint in the Zymplo complaints book in Ecuador (General Regulation to the Ley Orgánica de Defensa del Consumidor, art. 5).',
    codigo: 'Your tracking code',
    resumen: 'What you left us:',
    fecha: 'Date of the problem',
    motivo: 'What happened',
    pedido: 'What you are asking for',
    siguiente: 'Our support team received the same complaint and will write to this email. If you want to add something, reply to this message and quote your code.',
    defensoria: 'If you are not satisfied, you can go to the Defensoría del Pueblo, Ecuador’s Ombudsman (Ley Orgánica de Defensa del Consumidor, art. 81).',
    firma: 'Zymplo',
  },
};

/** El enlace que el pie de la web nueva suma en Ecuador, en cada idioma. */
export const ENLACE_DEL_PIE: Record<Idioma, { texto: string; href: string }> = {
  es: { texto: 'Libro de reclamos', href: RUTA_DE_LA_PAGINA.es },
  pt: { texto: 'Livro de reclamações', href: RUTA_DE_LA_PAGINA.pt },
  en: { texto: 'Complaints book', href: RUTA_DE_LA_PAGINA.en },
};
