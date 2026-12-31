/**
 * Control de la forma del directorio de rubros, separado de `check-rubros.ts` para poder probarlo sin armar el sitio:
 * ids repetidos, nombres vacíos, familias que no existen o sin nombre y rubros en una familia que no es la de la lista.
 */
export type Lista = { filas: number; familias: string[]; rubros: { id: string; caso: string; familia: string; unica?: boolean }[] };
export type Familia = { id: string; nombre: string; rubros: { id: string; n: string }[] };

const repetidos = (ids: string[]) => [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];

export function controlarLista(l: Lista): string[] {
  const p: string[] = [];
  const ids = l.rubros.map((r) => r.id);
  if (!ids.length) p.push('la lista no trae rubros');
  if (ids.length !== l.filas) p.push(`la lista dice ${l.filas} filas y trae ${ids.length}`);
  if (repetidos(ids).length) p.push(`ids repetidos en la lista: ${repetidos(ids).join(', ')}`);
  for (const r of l.rubros) if (!l.familias.includes(r.familia)) p.push(`«${r.id}» está en la familia «${r.familia}», que no existe`);
  return p;
}

export function controlarPublicado(familias: Familia[], l: Lista): string[] {
  const p: string[] = [];
  const deLaLista = new Map(l.rubros.map((r) => [r.id, r.familia]));
  const ids = familias.flatMap((f) => f.rubros.map((r) => r.id));
  if (repetidos(ids).length) p.push(`ids repetidos: ${repetidos(ids).join(', ')}`);
  for (const f of familias) {
    if (!l.familias.includes(f.id)) p.push(`familia «${f.id}» que no está en la lista`);
    if (!f.nombre.trim()) p.push(`la familia «${f.id}» no tiene nombre`);
    for (const r of f.rubros) {
      if (!r.n.trim()) p.push(`«${r.id}» no tiene nombre`);
      const suya = deLaLista.get(r.id);
      if (suya && suya !== f.id) p.push(`«${r.id}» está en «${f.id}» y la lista dice «${suya}»`);
    }
  }
  return p;
}

/** Las familias de la carga de React de una portada (comillas escapadas). Se lee una sola copia del directorio. */
export function familiasDeLaCarga(html: string): Familia[] {
  const familias: Familia[] = [];
  for (const tramo of html.split(/(?=\{\\"id\\":\\"[a-z0-9-]+\\",\\"icono\\":)/).slice(1)) {
    const f = tramo.match(/^\{\\"id\\":\\"([a-z0-9-]+)\\",\\"icono\\":\\"[A-Za-z0-9]+\\",\\"nombre\\":\\"((?:(?!\\").)*)\\"/);
    if (!f) continue;
    if (familias.some((x) => x.id === f[1])) break;
    const propio = tramo.slice(0, tramo.indexOf('}]}') + 1);
    const rubros = [...propio.matchAll(/\\"id\\":\\"([a-z0-9-]+)\\",\\"n\\":\\"((?:(?!\\").)*?)\\"/g)].map((m) => ({ id: m[1], n: m[2] }));
    familias.push({ id: f[1], nombre: f[2], rubros });
  }
  return familias;
}
