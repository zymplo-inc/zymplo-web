/**
 * Rubros que son un comercio y que la exportación de la web nueva trae fuera de los grupos de tiendas (una ferretería bajo
 * «Casa y obra», una farmacia bajo «Salud»). El armado los pasa al grupo de comercio que ya existe, en los tres idiomas:
 * `scripts/agrupar-comercios.ts` (el directorio de las portadas) y `scripts/generar-rubros.ts` (la página de cada rubro).
 * Cuando la fuente de la web nueva ya los traiga en ese grupo, el paso no mueve nada y esta lista sigue valiendo como control.
 */
export const GRUPO_DE_COMERCIO = 'tiendas-de-barrio';
/** Un rubro que ya está en ese grupo: de él sale el nombre del grupo en cada idioma. */
export const RUBRO_DE_REFERENCIA = 'despensa';
export const RUBROS_DE_COMERCIO = ['ferreteria', 'materiales-de-construccion', 'pintureria', 'farmacia', 'optica', 'ortopedia', 'dietetica'] as const;
