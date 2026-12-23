# «Probar ZyChat» en la web · la parte web de la entrada a ZyChat

Qué es: un botón «Probar ZyChat» en la página de ZyChat (es, pt, en) que abre una pantalla donde la persona escribe su número de WhatsApp, recibe un código de 6 números por WhatsApp, lo escribe y entra a ZyChat con un enlace de un solo uso. La web sólo muestra y pregunta: el código, su vencimiento, sus intentos, su tope y el enlace los da el servicio de entrada, que no es de la web.

**Está apagada.** Sin la dirección del servicio, la web se arma como siempre: ni el botón, ni la pantalla, ni una palabra de ellos están en las páginas. Nada de esto se prende hasta que exista el servicio y el dueño diga que sí.

## Dónde está el código

El fuente de la web (`opcion-produccion-2112`) vive fuera de git. Lo que cambia en él está en `fuente-cambios.patch` (10 archivos: 3 que ya existían y 7 nuevos, entre ellos las 3 pruebas). Se aplica sobre el fuente con `patch -p1 < fuente-cambios.patch`, desde su carpeta raíz. Lo compilado de esta PR (`web-nueva/`) sale de ese fuente con la receta de siempre, con la pieza apagada.

| Archivo | Qué hace |
|---|---|
| `lib/interruptores.ts` | `URL_DE_ENTRADA_ZYCHAT`: la dirección del servicio. Vacía: la pieza no existe. |
| `next.config.mjs` | Define la variable siempre (vacía si no se dio): sólo así el armado puede dejar la pieza fuera de las páginas apagadas. |
| `components/product-page/ficha.tsx` | El botón, sólo en la página de ZyChat y sólo con la dirección puesta. Se carga aparte: apagada, ni se importa. |
| `components/entrada-zychat/probar-zychat.tsx` y `.module.css` | El botón y la pantalla. |
| `lib/entrada-zychat/servicio.ts` | El número, las dos direcciones, el enlace que se sigue y cómo se lee cada respuesta. Sin red. |
| `lib/entrada-zychat/textos.ts` | Los textos en es, pt y en. Los del paquete van tal cual; los propios están marcados. |

## Cómo se prende (cuando exista el servicio)

`NEXT_PUBLIC_URL_DE_ENTRADA_ZYCHAT=<base del servicio>` al armar. La da el equipo de Lucas. Puede ser una ruta del mismo dominio (`/entrada-zychat`, lo más simple: la política de la web sólo admite conexiones a sí misma) o una dirección `https://`. Valor de ejemplo, que no existe: `https://entrada-zychat.invalid/entrada`. Si la dirección es de otro dominio, el servicio tiene que admitir las páginas de la web (CORS: `Access-Control-Allow-Origin` con el dominio, `Access-Control-Allow-Headers: content-type`, sin credenciales; la web no manda cookies) y la política de la web tiene que ampliar `connect-src` a ese dominio.

## Lo que la web espera del servicio (propuesto: no está escrito en ningún lado, lo confirma el equipo de Lucas)

Las dos llamadas son `POST`, con JSON en ambos sentidos, bajo la base. La web no llama a nada interno del asistente.

**`<base>/pedir-codigo`**

| | |
|---|---|
| Cuerpo | `wa_id`: sólo cifras, con el código del país, de 8 a 15 · `idioma`: `es`, `pt` o `en` · `origen`: `web` · `rubro` (opcional): el id del directorio, si la persona ya había elegido su oficio |
| 202 | `pedido` (texto, hasta 256) · `vence_en_minutos` (5) · `reenviar_en_segundos` (60; la web lo sube a 5 si es menos y lo baja a 600 si es más) |
| 422 | `{"error":"numero_invalido"}` |
| 429 | `{"error":"demasiados_pedidos"}` (el tope de 3 códigos por número y por hora) |
| 502, 503 | `{"error":"no_se_pudo_enviar"}` |

La respuesta es la misma para cualquier número válido: no dice si tiene cuenta. El número lo normaliza el servicio (el noveno dígito de Brasil, por ejemplo): la web sólo manda cifras.

**`<base>/verificar-codigo`**

| | |
|---|---|
| Cuerpo | `pedido` y `codigo` (6 cifras) |
| 200 | `url` (el enlace de un solo uso a ZyChat) · `vence_en_minutos` (5) |
| 400 | `{"error":"codigo_incorrecto","intentos_restantes":n}` (con 0 la web lo trata como código agotado) |
| 410 | `{"error":"codigo_vencido"}` |
| 423, 429 | `{"error":"intentos_agotados"}` |
| 409 | `{"error":"cupo_agotado"}` (el cupo del día se contesta acá, con el código ya comprobado, y no antes: así nadie averigua con un número ajeno si hay lugar) |

La web sigue el enlace sólo si es `https`, con nombre de dominio (no una IP ni `localhost`), sin usuario ni clave, sin puerto (o 443), de caracteres ASCII visibles y de hasta 2048: las mismas reglas del enlace de T01. Si el cuerpo trae una palabra de `error`, esa manda sobre el número del estado.

Lo que la web hace sola: corta a los 15 segundos sin respuesta («No pudimos conectar…»), no pide dos veces con un doble toque, habilita «Mandarme otro» cuando pasa la espera que el servicio dijo, ofrece siempre «¿No te llegó?» con el chat de Zymplo (mensaje ya escrito: `entrar` / `entrar` / `sign in`) y no guarda el número en el navegador ni lo manda a otro lado que el servicio.

## Cómo se prueba

Las tres pruebas están en `herramientas/v2/verificacion/` del fuente. No hacen falta suites: son tres archivos.

- `entrada_zychat_logica.mjs <raíz del fuente>`: la lógica sin navegador (78 casos).
- `servicio_de_prueba_zychat.mjs <export> <puerto>`: **doble de prueba** del servicio (no es el servicio): sirve un export armado con `NEXT_PUBLIC_URL_DE_ENTRADA_ZYCHAT=/entrada-zychat-prueba` y contesta las dos llamadas; un código que acierta es `123456`.
- `entrada_zychat.mjs <encendida> <apagada> <capturas>`: la prueba en un navegador de verdad (`MOTOR=webkit` usa el de Safari).

## Lo que no está hecho

- El servicio. Mientras no exista, la pieza queda apagada.
- Las tres primeras pantallas de ZyChat (entrar, bienvenida, aviso del tope) viven en ZyChat, no en la web.
- Una decisión de producto antes de prenderla: el paquete dice que la web no pide el número (N19) ni crea cuentas (N07); esta pantalla pide el número para mandar un código a un WhatsApp que ya existe. Si se prefiere que la web no lo pida, el camino es mandar a la pantalla de entrada de ZyChat con `URL_DE_INGRESO`, que ya está.
