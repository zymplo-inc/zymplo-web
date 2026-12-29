/**
 * Las portadas de la web que llevan el directorio de rubros, y dónde cuelga la página de cada rubro en cada una.
 * La usan `generar-rubros.ts` (escribe las páginas) y `check-rubros.ts` (sigue los enlaces).
 *
 * `anfitrion` es la carpeta de `dist/` que ese dominio muestra como raíz (`''` = zymplo.com, `py` = py.zymplo.com) y `prefijo`
 * lo que va delante de `rubros/<id>/` en la dirección, que es lo que arma la web al tocar (`pageHref`, más `es/` en br y us,
 * donde sin prefijo está el idioma del país).
 */
import { COUNTRY_SLUGS, getCountry } from '../src/data/countries';

export type Idioma = 'es' | 'pt' | 'en';
export type Portal = { anfitrion: string; idioma: Idioma; prefijo: '' | 'es/' | 'pt/' | 'en/'; pais: string; portada: string };

const IDIOMAS: Idioma[] = ['es', 'pt', 'en'];

const portal = (anfitrion: string, idioma: Idioma, prefijo: Portal['prefijo'], pais: string): Portal => ({
  anfitrion,
  idioma,
  prefijo,
  pais,
  portada: [anfitrion, prefijo.slice(0, -1), 'index.html'].filter(Boolean).join('/'),
});

/** Portugal no tiene web propia: su carpeta es el portugués del dominio principal, así que se lee con el contexto neutro. */
export const PORTALES: Portal[] = [
  portal('', 'es', '', 'otro'),
  portal('', 'pt', 'pt/', 'otro'),
  portal('', 'en', 'en/', 'otro'),
  portal('pt', 'pt', 'pt/', 'otro'),
  portal('pt', 'en', 'en/', 'otro'),
  ...COUNTRY_SLUGS.filter((s) => s !== 'pt').flatMap((cc) => {
    const propio = getCountry(cc)!.locale.slice(0, 2) as Idioma;
    return IDIOMAS.map((idioma) =>
      // En br y us la portada en su idioma enlaza con prefijo (`/pt/…`, `/en/…`) y el español vive en `/es/…`.
      portal(cc, idioma, idioma === 'es' && propio === 'es' ? '' : (`${idioma}/` as Portal['prefijo']), cc),
    );
  }),
];

export const carpetaDeRubro = (p: Portal, id: string) => [p.anfitrion, p.prefijo.slice(0, -1), 'rubros', id].filter(Boolean).join('/');

/**
 * Las raíces que no están en el idioma de su país en español: `br.zymplo.com/` (portugués) y `us.zymplo.com/` (inglés). Llevan el
 * mismo directorio y enlazan las páginas de su carpeta con prefijo: no escriben páginas propias, pero sus enlaces se siguen.
 */
export const RAICES: Portal[] = PORTALES.filter((p) => p.anfitrion && p.anfitrion !== 'pt' && p.prefijo && p.idioma === getCountry(p.anfitrion)!.locale.slice(0, 2)).map((p) => ({
  ...p,
  portada: `${p.anfitrion}/index.html`,
}));
