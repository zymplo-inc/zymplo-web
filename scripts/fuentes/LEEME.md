# Lo que usa `scripts/vista-previa.ts` para dibujar

- `Sora-Bold.ttf`: Sora, de «The Sora Project Authors», licencia SIL Open Font License 1.1 (https://openfontlicense.org), cuyo texto está en `OFL.txt`.
  Sale de la Sora variable (subconjunto latino, woff2) que publica la web en `web-nueva/_next/static/media/`, fijada en peso 700
  con `fontTools.varLib.instancer`. Está como TTF porque el dibujante de `sharp` no lee woff2.
- `logo-zymplo-blanco.svg`: el logotipo de la cabecera de la web (isotipo y palabra, en trazos), en blanco. La prueba
  `scripts/la-vista-previa-de-los-productos.test.ts` compara sus trazos con los de la cabecera.
