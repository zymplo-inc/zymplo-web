/**
 * La fuente de la web nueva no está en este repo, y su texto dice cuántas herramientas son la familia Zymplo. Nadie lo mide, así que
 * se redacta sin la cifra sobre lo armado (lo aplica `poner-rubros-usables.ts`, que ya renombra los trozos que cambian).
 * Si una exportación nueva trae otra frase con cifra, la frena `check-paises-y-herramientas.ts`.
 */
// Las tres frases de «reúne» van además en una fila de React que lleva su largo en bytes delante: tienen que medir lo mismo que antes.
const FRASES: [RegExp, string][] = [
  [/Reúne cinco herramientas/g, 'Reúne estas herramientas'],
  [/Cinco herramientas para /g, 'Herramientas para '],
  [/Cinco herramientas\. Un mismo/g, 'Varias herramientas. Un mismo'],
  [/Cinco herramientas\./g, 'Las herramientas.'],
  [/reúne cinco ferramentas/g, 'reúne estas ferramentas'],
  [/Cinco ferramentas para /g, 'Ferramentas para '],
  [/Cinco ferramentas\. Uma conversa/g, 'Várias ferramentas. Uma conversa'],
  [/Cinco ferramentas\./g, 'As ferramentas.'],
  [/brings together five tools/g, 'pulls together these tools'],
  [/Five tools for /g, 'Tools for '],
  [/Five tools\. One chat/g, 'Several tools. One chat'],
  [/Five tools\./g, 'The tools.'],
];
// El título animado pone cada palabra en su etiqueta: se cambia la palabra del número que va delante de «herramientas».
const PALABRA = /(>)(Cinco|Five)(<\/span><\/span> <span\b[^>]*><span\b[^>]*>)(herramientas\.|ferramentas\.|tools\.)(?=<\/span>)/g;
const ARTICULO: Record<string, string> = { 'herramientas.': 'Las', 'ferramentas.': 'As', 'tools.': 'The' };

export const sinCifraDeHerramientas = (texto: string): string =>
  FRASES.reduce((t, [de, a]) => t.replace(de, a), texto).replace(PALABRA, (_, a: string, _n: string, b: string, nombre: string) => a + ARTICULO[nombre] + b + nombre);
