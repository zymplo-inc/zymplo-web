/**
 * Libro de reclamos de Ecuador · el JavaScript del formulario (sólo el navegador).
 *
 * Vive acá, y no pegado dentro de `ReclamosEc.astro`, para poder ejecutarlo en las pruebas con un documento de mentira
 * (`tests/reclamos-ec-formulario.test.ts`): lo que arma el formulario y manda al servidor —el idioma, el correo opcional, el enlace de
 * respaldo— tiene que estar probado, no sólo escrito. La página lo arranca con `iniciarFormulario(document, fetch)`.
 */

type Textos = Record<string, string>;
interface Limite {
  min: number;
  max: number;
}
interface Limites {
  nombre: Limite;
  contacto: Limite;
  motivo: Limite;
  pedido: Limite;
  pasaporte: Limite;
  fechaMinima: string;
  /** Largo máximo del enlace `mailto:` de respaldo. */
  mailtoMax: number;
}

/**
 * El enlace `mailto:` con el asunto y el cuerpo, sin pasar de `maxCaracteres`. Si el cuerpo no entra, se recorta (por símbolos
 * enteros, nunca por la mitad de uno) y termina en «…»: un enlace de 18.000 caracteres lo cortan los navegadores y los programas
 * de correo, y entonces el reclamo no se manda.
 */
export function armarMailto(para: string, asunto: string, cuerpo: string, maxCaracteres: number): string {
  const base = `mailto:${para}?subject=${encodeURIComponent(asunto)}&body=`;
  // Un trozo de emoji suelto (media pareja) hace fallar a `encodeURIComponent`: se descarta.
  const simbolos = Array.from(cuerpo).filter((s) => !(s.length === 1 && s >= '\uD800' && s <= '\uDFFF'));
  const entero = base + encodeURIComponent(simbolos.join(''));
  if (entero.length <= maxCaracteres) return entero;
  const con = (n: number) => base + encodeURIComponent(`${simbolos.slice(0, n).join('')}…`);
  let desde = 0;
  let hasta = simbolos.length;
  while (desde < hasta) {
    const medio = Math.ceil((desde + hasta) / 2);
    if (con(medio).length <= maxCaracteres) desde = medio;
    else hasta = medio - 1;
  }
  return con(desde);
}

/** Arma el formulario de `#reclamo`: valida, manda al servidor y dice qué pasó. Si algo falla, ofrece el correo con los mismos datos. */
export function iniciarFormulario(doc: Document, pedir: typeof fetch, ahoraMs: () => number = Date.now): void {
  const form = doc.getElementById('reclamo') as HTMLFormElement | null;
  if (!form) return;
  form.hidden = false;

  const T = JSON.parse(form.dataset.textos ?? '{}') as Textos;
  const L = JSON.parse(form.dataset.limites ?? '{}') as Limites;
  const punto = form.dataset.punto ?? '';
  const idioma = form.dataset.idioma ?? 'es';
  const correoDeSoporte = form.dataset.correoSoporte ?? '';
  const el = (id: string) => doc.getElementById(id) as HTMLInputElement;
  const resultado = doc.getElementById('rc-resultado') as HTMLElement;
  const boton = form.querySelector('button[type="submit"]') as HTMLButtonElement;
  const textoDelBoton = boton.textContent ?? '';
  const lleno = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

  // La fecha de hoy en Ecuador (UTC-5) como tope del selector de fecha.
  const hoy = new Date(ahoraMs() - 5 * 3600_000).toISOString().slice(0, 10);
  el('rc-fecha').max = hoy;

  const rucCaja = doc.getElementById('rc-ruc-caja') as HTMLElement;
  const alternarRuc = () => {
    rucCaja.hidden = !el('rc-empresa').checked;
  };
  el('rc-empresa').addEventListener('change', alternarRuc);
  alternarRuc();

  const mensajes: Record<string, string> = { requerido: T.requerido, invalido: T.invalido, corto: T.largoMinimo, largo: T.invalido, futuro: T.futuro };
  const marcar = (campo: string, problema: string | null) => {
    const caja = el(`rc-${campo}`)?.closest('.rc-campo') as HTMLElement | null;
    const aviso = doc.getElementById(`rc-${campo}-e`);
    if (!aviso || !caja) return;
    aviso.textContent = problema ? mensajes[problema] ?? T.invalido : '';
    if (problema) caja.setAttribute('data-con-error', '');
    else caja.removeAttribute('data-con-error');
  };
  const CAMPOS = ['nombre', 'ruc', 'documento', 'contacto', 'correo', 'fecha', 'motivo', 'pedido'];
  const general = () => doc.getElementById('rc-general') as HTMLElement;
  const limpiar = () => {
    for (const c of CAMPOS) marcar(c, null);
    general().textContent = '';
  };

  const juntar = () => ({
    nombre: el('rc-nombre').value,
    empresa: el('rc-empresa').checked,
    ruc: el('rc-ruc').value,
    documentoTipo: el('rc-documentoTipo').value,
    documento: el('rc-documento').value,
    contacto: el('rc-contacto').value,
    correo: el('rc-correo').value,
    fecha: el('rc-fecha').value,
    motivo: el('rc-motivo').value,
    pedido: el('rc-pedido').value,
    idioma,
    confirmacion_interna: el('rc-trampa').value,
  });
  type Datos = ReturnType<typeof juntar>;

  const revisar = (d: Datos): Record<string, string> => {
    const e: Record<string, string> = {};
    const largo = (campo: string, v: string, l: Limite) => {
      const s = v.trim();
      if (!s) e[campo] = 'requerido';
      else if (s.length < l.min) e[campo] = 'corto';
    };
    largo('nombre', d.nombre, L.nombre);
    largo('contacto', d.contacto, L.contacto);
    largo('motivo', d.motivo, L.motivo);
    largo('pedido', d.pedido, L.pedido);
    if (d.empresa && !/^\d{13}$/.test(d.ruc.replace(/[\s-]/g, ''))) e.ruc = d.ruc.trim() ? 'invalido' : 'requerido';
    if (!d.documento.trim()) e.documento = 'requerido';
    // El correo es opcional: sólo se revisa si la persona lo escribió.
    if (d.correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo.trim())) e.correo = 'invalido';
    if (!d.fecha) e.fecha = 'requerido';
    else if (d.fecha < L.fechaMinima) e.fecha = 'invalido';
    else if (d.fecha > hoy) e.fecha = 'futuro';
    return e;
  };

  const mostrar = (e: Record<string, string>) => {
    limpiar();
    for (const c of Object.keys(e)) marcar(c, e[c]);
    general().textContent = T.porCorregir;
    const primero = CAMPOS.find((c) => e[c]);
    if (primero) el(`rc-${primero}`).focus();
  };

  const poner = (...nodos: (Node | string)[]) => {
    resultado.replaceChildren(...nodos.map((n) => (typeof n === 'string' ? doc.createTextNode(n) : n)));
    resultado.hidden = false;
    resultado.focus();
  };
  const parrafo = (texto: string) => {
    const p = doc.createElement('p');
    p.textContent = texto;
    return p;
  };

  const exito = (codigo: string, copia: boolean, correo: string) => {
    const h = doc.createElement('h2');
    h.className = 'rc-sin-margen';
    h.textContent = T.exitoTitulo;
    const c = doc.createElement('p');
    c.textContent = `${T.exitoCodigo}: `;
    const cod = doc.createElement('span');
    cod.className = 'rc-codigo';
    cod.textContent = codigo;
    c.append(cod);
    // Sin correo no hay copia: se dice, y el código en pantalla es la constancia.
    const sobreLaCopia = !correo ? T.exitoSinCorreo : copia ? lleno(T.exitoCopia, { correo }) : T.exitoSinCopia;
    poner(h, c, parrafo(sobreLaCopia), parrafo(T.exitoGuarda));
    form.hidden = true;
  };

  const fallo = (d: Datos, mensaje: string) => {
    const rotulo = (id: string) => doc.querySelector(`label[for="${id}"]`)?.textContent ?? '';
    const linea = (id: string, valor: string) => `${rotulo(id)}: ${valor}`;
    const cuerpo = [
      T.correoIntro,
      '',
      linea('rc-nombre', d.nombre),
      linea('rc-documento', `${d.documentoTipo} ${d.documento}`),
      ...(d.empresa ? [linea('rc-ruc', d.ruc)] : []),
      linea('rc-contacto', d.contacto),
      ...(d.correo.trim() ? [linea('rc-correo', d.correo)] : []),
      linea('rc-fecha', d.fecha),
      '',
      linea('rc-motivo', d.motivo),
      '',
      linea('rc-pedido', d.pedido),
    ].join('\n');
    const a = doc.createElement('a');
    a.href = armarMailto(correoDeSoporte, T.correoAsunto, cuerpo, L.mailtoMax);
    a.textContent = T.abrirCorreo;
    const p = doc.createElement('p');
    p.append(a);
    const h = parrafo(mensaje);
    h.style.fontWeight = '600';
    poner(h, parrafo(lleno(T.noRecibidoOtroMedio, { correo: correoDeSoporte })), p);
  };

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    resultado.hidden = true;
    const d = juntar();
    const locales = revisar(d);
    if (Object.keys(locales).length > 0) {
      mostrar(locales);
      return;
    }
    limpiar();
    boton.disabled = true;
    boton.textContent = T.enviando;
    try {
      const r = await pedir(punto, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
      let j: { ok?: boolean; codigo?: string; copiaEnviada?: boolean; error?: string; campos?: Record<string, string> } | null = null;
      try {
        j = await r.json();
      } catch {
        j = null;
      }
      if (r.status === 201 && j?.ok && typeof j.codigo === 'string') exito(j.codigo, j.copiaEnviada === true, d.correo.trim());
      else if (r.status === 400 && j?.error === 'datos' && j.campos) mostrar(j.campos);
      else if (r.status === 429) poner(parrafo(lleno(T.demasiados, { correo: correoDeSoporte })));
      else fallo(d, T.noRecibido);
    } catch {
      fallo(d, T.noRecibido);
    } finally {
      boton.disabled = false;
      boton.textContent = textoDelBoton;
    }
  });
}
