/**
 * Las páginas de los rubros investigados que no están en el directorio de la portada (`rubros-investigados.json`).
 *
 * Van en UN archivo por rubro (`zymplo.com/rubros/<id>/`) con es, pt y en adentro: con las 44 portadas del directorio serían más
 * archivos que los que admite el sitio (tope en `generar-rubros.ts`). El idioma sale de `?lang=`, de lo guardado o del navegador.
 * Dicen sólo lo que la matriz de funciones marca `tiene`. La cuenta de rubros sale de los datos.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Idioma = 'es' | 'pt' | 'en';
export const IDIOMAS: Idioma[] = ['es', 'pt', 'en'];
type Texto = Record<Idioma, string>;
export type Nuevo = Texto & { id: string; grupo: string; funciones: string[] };
export const INVESTIGADOS = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'rubros-investigados.json'), 'utf8')) as { investigados: number; nuevos: number; rubros: Nuevo[] };
export const CARPETA_DE_LA_LISTA = 'todos-los-rubros';

const f = (es: string, esCuerpo: string, pt: string, ptCuerpo: string, en: string, enCuerpo: string) => ({ es: [es, esCuerpo], pt: [pt, ptCuerpo], en: [en, enCuerpo] }) as Record<Idioma, [string, string]>;

/** Una entrada por función con estado `tiene` en la matriz. Facturación queda afuera: depende del país y esta página no lo sabe. */
export const FUNCIONES: Record<string, Record<Idioma, [string, string]>> = {
  agenda: f('Agenda', 'Las citas se anotan y se consultan por chat.', 'Agenda', 'Os compromissos são anotados e consultados pelo chat.', 'Schedule', 'Appointments are added and checked by chat.'),
  recordatorios: f('Recordatorios', 'Avisos de lo que está pendiente.', 'Lembretes', 'Avisos do que está pendente.', 'Reminders', 'Alerts about what is still pending.'),
  clientes_crm: f('Clientes', 'Cada cliente con sus datos.', 'Clientes', 'Cada cliente com seus dados.', 'Customers', 'Each customer with their details.'),
  historial_cliente: f('Historial por cliente', 'Lo anotado de cada cliente, en un solo lugar.', 'Histórico por cliente', 'O que foi anotado de cada cliente, em um só lugar.', 'Customer history', 'What was recorded for each customer, in one place.'),
  cobranza: f('Cobros pendientes', 'La lista de quién debe.', 'Cobranças pendentes', 'A lista de quem está devendo.', 'Money owed', 'The list of who owes.'),
  credito_fiado: f('Fiado', 'Lo que queda pendiente se anota por cliente.', 'Fiado', 'O que fica pendente é anotado por cliente.', 'Customer credit', 'What is left unpaid is recorded per customer.'),
  cobro_link: f('Cobro por enlace', 'Cobrar con Pix o con un enlace, según el país y la cuenta conectada.', 'Cobrança por link', 'Cobrar com Pix ou com um link, conforme o país e a conta conectada.', 'Payment links', 'Charge with Pix or a link, depending on the country and the connected account.'),
  recibos: f('Recibos', 'Recibos para los clientes.', 'Recibos', 'Recibos para os clientes.', 'Receipts', 'Receipts for customers.'),
  documentos: f('Documentos', 'Recibos y notas del negocio.', 'Documentos', 'Recibos e notas do negócio.', 'Documents', 'Business receipts and notes.'),
  finanzas: f('Ingresos y gastos', 'Lo que entra y lo que sale queda anotado.', 'Entradas e saídas', 'O que entra e o que sai fica anotado.', 'Income and expenses', 'Money in and money out gets recorded.'),
  reportes: f('Informes', 'Informes en la app, con opción de exportar.', 'Relatórios', 'Relatórios no app, com opção de exportar.', 'Reports', 'Reports in the app, with an export option.'),
  ventas: f('Ventas', 'Consulta de las ventas registradas.', 'Vendas', 'Consulta das vendas registradas.', 'Sales', 'Look up recorded sales.'),
  compras: f('Compras', 'Las compras quedan anotadas.', 'Compras', 'As compras ficam anotadas.', 'Purchases', 'Purchases get recorded.'),
  proveedores: f('Proveedores', 'La lista de proveedores del negocio.', 'Fornecedores', 'A lista de fornecedores do negócio.', 'Suppliers', 'The list of business suppliers.'),
  tareas: f('Tareas', 'Lo que hay que hacer, anotado.', 'Tarefas', 'O que precisa ser feito, anotado.', 'Tasks', 'What needs doing, written down.'),
  captacion_leads: f('Interesados', 'Registro de los contactos interesados.', 'Interessados', 'Registro dos contatos interessados.', 'Leads', 'A record of interested contacts.'),
  chat_mensajes: f('Mensajes', 'Una bandeja de mensajes en la app.', 'Mensagens', 'Uma caixa de mensagens no app.', 'Messages', 'A message inbox in the app.'),
  automatizaciones: f('Automatizaciones', 'Se configuran en la app.', 'Automações', 'São configuradas no app.', 'Automations', 'Set up in the app.'),
  whatsapp: f('WhatsApp', 'El negocio le escribe a Zymplo por WhatsApp.', 'WhatsApp', 'O negócio escreve para a Zymplo pelo WhatsApp.', 'WhatsApp', 'The business messages Zymplo on WhatsApp.'),
  app_movil: f('App para el teléfono', 'Pantallas para mirar lo anotado.', 'App para o celular', 'Telas para ver o que foi anotado.', 'Phone app', 'Screens to see what was recorded.'),
  seguridad: f('Seguridad', 'Opciones de seguridad de la cuenta.', 'Segurança', 'Opções de segurança da conta.', 'Security', 'Account security options.'),
  bitacora_de_cambios: f('Registro de actividad', 'La actividad de la cuenta, a la vista.', 'Registro de atividade', 'A atividade da conta, visível.', 'Activity log', 'Account activity, visible.'),
};
const BASE = ['whatsapp', 'agenda', 'recordatorios', 'clientes_crm', 'historial_cliente', 'cobranza', 'credito_fiado', 'cobro_link', 'recibos', 'finanzas', 'reportes', 'tareas'];
const DEL_RUBRO = 6;

export const GRUPOS: Record<string, Texto> = {
  alquileres: { es: 'Alquileres', pt: 'Aluguéis', en: 'Rentals' },
  'arreglos-y-reparaciones': { es: 'Arreglos y reparaciones', pt: 'Consertos e reparos', en: 'Repairs' },
  'autos-y-motos': { es: 'Autos y motos', pt: 'Carros e motos', en: 'Cars and motorcycles' },
  'belleza-y-cuidado': { es: 'Belleza y cuidado', pt: 'Beleza e cuidados', en: 'Beauty and care' },
  'campo-y-animales': { es: 'Campo y animales', pt: 'Campo e animais', en: 'Farming and animals' },
  'casa-y-obra': { es: 'Casa y obra', pt: 'Casa e obra', en: 'Home and construction' },
  'clases-y-cuidados': { es: 'Clases y cuidados', pt: 'Aulas e cuidados', en: 'Lessons and care' },
  'comercio-mayorista': { es: 'Comercio mayorista', pt: 'Comércio atacadista', en: 'Wholesale' },
  'comida-y-bebida': { es: 'Comida y bebida', pt: 'Comida e bebida', en: 'Food and drink' },
  'eventos-y-arte': { es: 'Eventos y arte', pt: 'Eventos e arte', en: 'Events and art' },
  'fabricacion-y-talleres': { es: 'Fabricación y talleres', pt: 'Fabricação e oficinas', en: 'Manufacturing and workshops' },
  'finanzas-y-seguros': { es: 'Finanzas y seguros', pt: 'Finanças e seguros', en: 'Finance and insurance' },
  'mensajes-y-llamadas': { es: 'Mensajes y llamadas', pt: 'Mensagens e ligações', en: 'Messages and calls' },
  'mineria-y-energia': { es: 'Minería y energía', pt: 'Mineração e energia', en: 'Mining and energy' },
  oficios: { es: 'Oficios', pt: 'Ofícios', en: 'Trades' },
  'profesionales-y-servicios': { es: 'Profesionales y servicios', pt: 'Profissionais e serviços', en: 'Professionals and services' },
  'ropa-y-otras-tiendas': { es: 'Ropa y otras tiendas', pt: 'Roupas e outras lojas', en: 'Clothing and other shops' },
  salud: { es: 'Salud', pt: 'Saúde', en: 'Health' },
  'tiendas-de-barrio': { es: 'Tiendas de barrio', pt: 'Lojas de bairro', en: 'Neighborhood shops' },
  transporte: { es: 'Transporte', pt: 'Transporte', en: 'Transport' },
  'transporte-y-reparto': { es: 'Transporte y reparto', pt: 'Transporte e entregas', en: 'Transport and delivery' },
};

export const UI: Record<Idioma, Record<'titulo' | 'delRubro' | 'base' | 'todos' | 'cuenta' | 'idioma', string>> = {
  es: { titulo: 'Lo que Zymplo hace para {rubro}', delRubro: 'Lo que más se usa en este rubro', base: 'Para cualquier oficio', todos: 'Ver todos los rubros', cuenta: '{n} rubros', idioma: 'Español' },
  pt: { titulo: 'O que a Zymplo faz para {rubro}', delRubro: 'O que mais se usa neste ramo', base: 'Para qualquer ofício', todos: 'Ver todos os ramos', cuenta: '{n} ramos', idioma: 'Português' },
  en: { titulo: 'What Zymplo does for {rubro}', delRubro: 'What gets used most in this trade', base: 'For any trade', todos: 'See all trades', cuenta: '{n} trades', idioma: 'English' },
};

/** Las funciones de la página de un rubro: primero las suyas, después las de cualquier oficio, sin repetir. */
export function funcionesDe(r: Nuevo): { delRubro: string[]; base: string[] } {
  const delRubro = r.funciones.filter((x) => x in FUNCIONES && x !== 'whatsapp').slice(0, DEL_RUBRO);
  return { delRubro, base: BASE.filter((x) => !delRubro.includes(x)) };
}

/* Pone el idioma pedido: `?lang=`, lo guardado por la web o el del navegador. Sin ninguno queda el español. */
export const GUION_DEL_IDIOMA =
  "(function(){try{var d=document,q=new URLSearchParams(location.search).get('lang'),g='';try{g=localStorage.getItem('zymplo-lang')}catch(e){}" +
  "var l=String(q||g||navigator.language||'es').slice(0,2),t=d.querySelector('template[data-ru-lang=\"'+l+'\"]');if(!t)return;" +
  "d.querySelector('[data-ru-cuerpo]').innerHTML=t.innerHTML;d.documentElement.lang=t.getAttribute('data-html-lang');d.title=t.getAttribute('data-titulo');" +
  "var c=d.querySelector('meta[name=\"description\"]');if(c)c.setAttribute('content',t.getAttribute('data-descripcion'))}catch(e){}})()";
