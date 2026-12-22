import { useEffect, useRef, useState } from 'react';
import './tema-selector.css';
import { CLAVE_TEMA, TEXTOS_DEL_TEMA, elegirModo, leerModo, type IdiomaDelTema, type ModoDeTema } from './tema';

/*
 * «Sistema · Claro · Oscuro» (es), «Sistema · Claro · Escuro» (pt), «System · Light · Dark» (en): las tres maneras de leer la página.
 * Dos formas del mismo control, con la misma elección guardada en el navegador (`./tema.ts`):
 *   - `menu` (la cabecera, donde no hay lugar para tres botones): un botón con el icono de lo que está elegido; al tocarlo abre las
 *     tres opciones ESCRITAS (un icono solo no dice cuál de las tres está puesta).
 *   - `fila` (el pie y las páginas legales): las tres opciones a la vista, con su palabra, la elegida apretada y con el relleno macizo.
 * `sobreOscuro` es para el pie, que es oscuro en los dos temas.
 */
const ORDEN: ModoDeTema[] = ['system', 'light', 'dark'];

function Icono({ modo }: { modo: ModoDeTema }) {
  const comun = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false };
  if (modo === 'light') {
    return (
      <svg {...comun}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    );
  }
  if (modo === 'dark') {
    return (
      <svg {...comun}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  }
  return (
    <svg {...comun}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

interface Props {
  lang?: IdiomaDelTema;
  variant?: 'menu' | 'fila';
  sobreOscuro?: boolean;
  /** Texto del botón de la cabecera; si no viene sale «Tema / Theme» del idioma. */
  ariaLabel?: string;
}

export default function ThemeToggle({ lang = 'es', variant = 'menu', sobreOscuro = false, ariaLabel }: Props) {
  const tx = TEXTOS_DEL_TEMA[lang] ?? TEXTOS_DEL_TEMA.es;
  // El primer pintado es siempre «Sistema» (la página se arma sin saber la elección); la real se lee apenas la página está viva.
  const [modo, setModo] = useState<ModoDeTema>('system');
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setModo(leerModo());
    const alCambiar = (e: StorageEvent) => {
      if (e.key === CLAVE_TEMA) setModo(leerModo());
    };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener('mousedown', afuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', afuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const elegir = (m: ModoDeTema) => {
    setModo(m);
    elegirModo(m);
  };

  const opciones = ORDEN.map((m) => (
    <button key={m} type="button" data-tema={m} aria-pressed={modo === m} onClick={() => { elegir(m); if (variant === 'menu') setAbierto(false); }} className="zt-opcion">
      <Icono modo={m} />
      <span>{tx[m]}</span>
    </button>
  ));

  if (variant === 'fila') {
    return (
      <div role="group" aria-label={tx.tema} data-tema-selector="" className={`zt-grupo zt-fila${sobreOscuro ? ' zt-sobre-oscuro' : ''}`}>
        {opciones}
      </div>
    );
  }

  return (
    <div ref={caja} className="zt-menu" data-tema-selector="">
      <button
        ref={boton}
        type="button"
        className="zt-disparador"
        aria-label={ariaLabel ?? tx.tema}
        aria-haspopup="true"
        aria-expanded={abierto}
        title={`${tx.tema}: ${tx[modo]}`}
        onClick={() => setAbierto((v) => !v)}
      >
        <Icono modo={modo} />
      </button>
      {abierto && (
        <div role="group" aria-label={tx.tema} className="zt-grupo zt-panel">
          {opciones}
        </div>
      )}
    </div>
  );
}
