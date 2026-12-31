# Macro Herramientas

Tienda de herramientas industriales con catálogo 3D, pago con Yape, Plin o tarjeta, chatbot y ERP para el equipo.

Next.js 16, React 19, Three.js y SQLite (libSQL). Requiere Node 22.18 o superior.

## Probar en tu computadora

```bash
npm install
```

```bash
cp .env.example .env.local
```

Completa en `.env.local` el nombre, correo y contraseña de las dos cuentas de staff. Luego crea la base con los 12 equipos, las respuestas del chatbot y un historial de demostración:

```bash
npm run seed
```

```bash
npm run dev
```

Abre <http://localhost:3000>. Se entra siempre por `/ingresar`: un cliente llega a `/cuenta` y el staff a `/erp`.

`npm run seed` no pisa lo que ya existe. Para empezar de cero, detén el servidor y borra `data/macro.db*`.

## Qué hay

| Ruta | Para qué |
| --- | --- |
| `/` | Portada y catálogo "puente grúa": los equipos cuelgan de una viga y se recorren arrastrando. Buscador y filtros por línea, exigencia y precio máximo; orden por ventas, nombre o precio |
| `/equipo/[slug]` | Banco de pruebas 3D: girar, acercar, desarmar y ver medidas |
| `/pedido` | Carrito, datos y envío. El pago está en `/pedido/[código]` |
| `/cuenta` | Pedidos y datos del cliente |
| `/erp/pedidos` | Tablero Pedido, Listo, Completado. Aquí se confirman los pagos de Yape y Plin |
| `/erp/inventario` | Precio, costo, stock y ficha completa de cada equipo |
| `/erp/decisiones` | Más vendidos, los que se quedan, mayor inventario y acciones sugeridas |
| `/erp/usuarios`, `/erp/chatbot`, `/erp/ajustes` | Usuarios, base de conocimiento, QR de cobro y contacto |

## Activar los cobros

**Yape y Plin.** En ERP > Ajustes sube la imagen del QR de cobro de tu negocio. La web le agrega el monto de cada pedido y divide el total si supera el tope por operación. Antes de vender, escanea con otro celular el QR de S/ 1.00 que aparece ahí y confirma que el nombre y el monto salgan bien. Yape y Plin no avisan a la web cuando llega el dinero: el cliente escribe su número de operación y el staff lo confirma en el tablero.

**Tarjeta y PagoEfectivo.** Crea una aplicación en Mercado Pago y completa `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` y `SITE_URL`. El aviso de pago va a `https://tu-dominio/api/pagos/mercadopago`. La tarjeta se escribe en la página de Mercado Pago, nunca aquí. Sin token, en local hay una tarjeta de prueba y en producción el pago con tarjeta queda apagado.

## Activar la IA del chatbot

El chatbot funciona sin IA con la base de conocimiento. Para sumar IA, define `ANTHROPIC_API_KEY` en el servidor. Si la IA falla o se queda sin saldo, el chat vuelve solo a la base de conocimiento.

## Publicar en internet

La web necesita un servidor de Node y una base de datos. GitHub Pages no sirve para vender: solo muestra archivos fijos y sus reglas no permiten tiendas. Ahí solo está la demo.

**1. Base de datos en [Turso](https://turso.tech).** Crea una base (si te pregunta el tipo, elige libSQL), de preferencia en la región más cercana al servidor de la web. Copia su URL (`libsql://...`) y crea un token de lectura y escritura.

**2. Web en [Render](https://render.com).** New > Web Service, conecta este repositorio y completa:

| Campo | Valor |
| --- | --- |
| Language | Node |
| Build Command | `npm ci --include=dev && npm run seed && npm run build` |
| Start Command | `npm start` |

Variables de entorno:

| Variable | Valor |
| --- | --- |
| `NODE_VERSION` | `22.24.0` |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Los de Turso |
| `STAFF1_NAME`, `STAFF1_EMAIL`, `STAFF1_PASSWORD` | Primera cuenta de staff |
| `STAFF2_NAME`, `STAFF2_EMAIL`, `STAFF2_PASSWORD` | Segunda cuenta de staff |
| `SITE_URL` | Solo si usas tu propio dominio: `https://tu-dominio` |

La primera publicación crea las cuentas, el catálogo y el historial de demostración; las siguientes no tocan lo que ya existe.

**3. Antes de vender.** En ERP > Ajustes borra el historial de demostración, sube tus QR y corrige el WhatsApp.

En Vercel también funciona, con el mismo Build Command y `SITE_URL`, pero su plan gratuito es solo para uso personal o no comercial.

## Demo sin servidor

```bash
npm run demo
```

Compila la tienda para que funcione entera dentro del navegador, con datos de ejemplo, y la deja en `demo/out`. Sirve para enseñarla: no cobra, no usa IA y todo se borra al recargar. La tarjeta y el WhatsApp son ficticios. No reemplaza la publicación de arriba.

La misma demo se ve en <https://idmr023.github.io/macro-herramientas/>. GitHub Pages la lee de `index.html` y `pagina/`, que se generan solos: no los edites a mano. Después de cambiar la tienda, actualízala con este comando y sube los cambios:

```bash
npm run demo:pages
```

## Datos por reemplazar

- Costos, stock y punto de reposición de los 12 equipos son de demostración.
- El precio y las especificaciones de `MH-NIMP-1`, `MH-TRQ-34` y `MH-NIV-360` son estimados.
- Las tarifas y plazos de envío (`src/lib/shipping.ts`) son referenciales.
- Los modelos 3D son originales y referenciales. Cada equipo acepta un `.glb` propio desde Inventario > Editar.

## Desarrollo

```bash
npm test
```

```bash
npm run typecheck
```

`npm run render:productos` vuelve a fotografiar los modelos 3D para las miniaturas (necesita Playwright y el servidor de desarrollo encendido).
