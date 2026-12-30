Hecho: parcial

# web-https-comercio · 29-dic (Tarea de Redmine: 17358)

Hecho: el grupo de comercio. Parcial: la causa del aviso de HTTPS queda como hipótesis, porque confirmarla exige pedidos a zymplo.com y este trabajo no los podía hacer. Este repositorio es público: acá sólo van datos públicos y del propio repositorio.

## 1. «Este sitio no admite una conexión segura»

### Medido

| Qué | Cómo | Resultado |
|---|---|---|
| Enlaces `http://` a zymplo.com o www en este repo | `grep -rhoiE 'http://[a-z0-9.-]*zymplo[a-z0-9./-]*' -I --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git . \| wc -l` (antes de escribir este informe) | 0 |
| Cabecera HSTS declarada | `public/_headers` | `max-age=63072000; includeSubDomains; preload`. Sólo vale en las respuestas que sirva Pages; qué se sirve hoy: NO_PUDE_MEDIR |
| Lista HSTS precargada | `https://hstspreload.org/api/v2/status?domain=zymplo.com` (30-dic UTC) | `unknown`: zymplo.com no está |
| DNS de la raíz y de www | `https://dns.google/resolve?name=…` (30-dic UTC) | Los dos detrás de Cloudflare (servidores de nombres, A y AAAA; registro HTTPS con h3 y h2) |
| Certificados | `https://api.certspotter.com/v1/issuances?domain=zymplo.com` (registro público; crt.sh dio 502 para la raíz) | Hay certificados vigentes para `zymplo.com` y `*.zymplo.com`; el último de ese par vence el 20-mar-2027 |
| Qué hace Chrome | https://blog.google/security/https-by-defau/ | Chrome 154 (octubre 2026) activa por defecto «usar siempre conexiones seguras» en sitios públicos: si no puede llegar por HTTPS, pregunta antes de seguir |

### Causa más probable (hipótesis, sin confirmar)

La navegación a `zymplo.com` empezó o pasó por `http://`, Chrome intentó hacerla por HTTPS y ese intento no se completó, así que mostró el aviso. El dominio no está precargado, por lo que la primera visita depende de lo que responda el servidor. La raíz se trata distinto que los subdominios de país (reparte por país), y en el mismo recorrido `py.zymplo.com` sí abrió: lo primero a mirar es **la cadena de redirecciones de la raíz**, que no se arma en este repositorio.

Otras explicaciones que no se descartan:
- un fallo puntual de la red del teléfono (Chrome espera pocos segundos al intento por HTTPS: https://groups.google.com/a/chromium.org/g/blink-dev/c/cAS525en8XE);
- la opción de conexiones seguras activada a mano en un Chrome anterior, con el mismo efecto.

Un certificado vencido o inexistente es poco probable: el registro público muestra uno vigente. No prueba cuál se está sirviendo (NO_PUDE_MEDIR).

No hay arreglo de código en este repositorio: no encontré ningún enlace ni redirección propia hacia `http://`.

### Pedido para quien administra el dominio (texto para copiar)

> En Android, al abrir zymplo.com en Chrome salió «Este sitio no admite una conexión segura» (29-dic). Pido, en este orden:
>
> 1. Antes de cambiar nada, desde Paraguay si se puede, correr y guardar la salida:
>    `curl -sSIL http://zymplo.com/` · `curl -sSIL https://zymplo.com/` · `curl -sSIL http://www.zymplo.com/` · `curl -sSIL https://www.zymplo.com/`
>    Está bien si la primera respuesta por `http` es un 301 o 308 a `https` y ninguna línea `location:` empieza con `http://`.
> 2. En Cloudflare, zona zymplo.com, SSL/TLS → Overview: el modo tiene que ser **Full (strict)**. Si hoy es «Flexible», cambiarlo, después de comprobar que cada servidor de origen tiene un certificado válido (si no, responde error 526).
> 3. SSL/TLS → Edge Certificates → activar **Always Use HTTPS**. Comprobar que el origen no redirija a su vez de forma que haga un bucle.
> 4. Revisar las reglas de redirección y el Worker que atiende la raíz: todo destino escrito con `https://`.
> 5. Recién con 1 a 4 verificados, en Edge Certificates activar **HSTS** con un plazo corto (1 mes) y sin subdominios. Cuando se haya comprobado que todos los subdominios responden por HTTPS, pasar a 12 meses con subdominios y preload, y enviar el dominio a https://hstspreload.org. HSTS no se puede deshacer antes de que venza el plazo. `*.zymplo.com` cubre un solo nivel (`a.zymplo.com`, no `b.a.zymplo.com`).
> 6. Volver a correr el punto 1 y probar en un Android con Chrome, en una ventana de incógnito.

Guías: https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/ · https://developers.cloudflare.com/ssl/edge-certificates/additional-options/http-strict-transport-security/

## 2. Ferretería y los demás comercios

El grupo de comercio ya existía («Tiendas de barrio» · «Lojas de bairro» · «Neighborhood shops»). Se pasan ahí 7 rubros: `ferreteria`, `materiales-de-construccion`, `pintureria` (estaban en «Casa y obra»), `farmacia`, `optica`, `ortopedia` y `dietetica` (estaban en «Salud»). Almacén y tienda ya estaban en grupos de tiendas.

- La fuente de la web nueva no está en este repo, así que el cambio es un paso del armado (`scripts/agrupar-comercios.ts`) y no una edición a mano de `web-nueva/`, que una reexportación pisaría.
- El botón de la página del rubro no cambia: «Hola, quiero empezar: ferretería».
- En el directorio, los 7 quedan al final del grupo, después de «Ver más actividades».

**Para decidir:** 78 rubros están marcados como comercio en los datos. Estos siguen en su grupo temático, porque pasar todos vaciaría esos grupos:
- Autos y motos: `bicicleteria`, `repuestos`, `venta-de-autos`, `venta-de-motos`, `estacion-de-servicio`.
- Campo y animales: `vivero`, `floristeria`, `tienda-de-mascotas`, `agropecuaria`, `maderera`.
- Otros: `cosmeticos`, `elaboracion-de-jabones-cosmeticos-y-limpieza`, `cotillon`, `editorial-y-publicaciones`, `fabrica-de-ladrillos-y-premoldeados`.
- «Comida y bebida»: sus 19 comercios.

Sumar uno es agregar su id en `src/data/rubrosDeComercio.ts`.

## 3. Comprobaciones

- `npm run build` (incluye los controles del sitio): sale 0. Antes del cambio también salía 0.
- Control nuevo en `scripts/check-rubros.ts`: comercios en su grupo en 46 de 46 portadas; 267 rubros en las 6 portadas que cuenta; 12282 de 12282 enlaces llegan a su página.
- Rotura: con la portada de Paraguay sin agrupar, `check-rubros` sale 1 y nombra los 7; restaurada, sale 0.
- En Chromium, sobre `dist/py/` servido localmente y sin red externa: 7 de 7 en el grupo en es, pt y en; 0 errores de página.
- No se abrió ninguna URL de Zymplo ni se usó SSH.
