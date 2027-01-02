/** Las excepciones versionadas de los controles de cifras (`excepciones-de-cifras.txt`). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { leerExcepciones, type Excepcion } from './cifras-escritas';

// La variable es para la prueba de rotura, que planta su propio archivo.
const ARCHIVO = process.env.EXCEPCIONES_DE_CIFRAS ?? join(process.cwd(), 'scripts', 'excepciones-de-cifras.txt');

export const EXCEPCIONES: Excepcion[] = leerExcepciones(readFileSync(ARCHIVO, 'utf8'));
/** Las frases que ese archivo de dist/ puede decir. */
export const exentasDe = (archivo: string): string[] => EXCEPCIONES.filter((e) => e.archivo === archivo).map((e) => e.frase);
