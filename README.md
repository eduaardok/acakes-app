<div align="center">

<img src="frontend/public/og-image.jpg" alt="Ainoa's Cakes" width="100%" />

# ACakes — Sistema de gestión para Ainoa's Cakes

**Aplicación a medida desarrollada para Ainoa's Cakes**, pastelería de pasteles personalizados y temáticos en El Empalme, Ecuador. Centraliza la operación diaria del negocio (pedidos, clientes, productos e ingresos) y expone un catálogo público para que los clientes descubran productos y coticen por WhatsApp.

[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](frontend)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](backend)
[![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?style=for-the-badge&logo=node.js&logoColor=white)](backend)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](backend/prisma)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://supabase.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](frontend)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](frontend)

[![Estado](https://img.shields.io/badge/Estado-En_producción-2ea44f?style=flat-square)](https://ainoascakes.netlify.app/)
[![CI](https://img.shields.io/github/actions/workflow/status/eduaardok/acakes-app/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/eduaardok/acakes-app/actions/workflows/ci.yml)
[![Licencia](https://img.shields.io/badge/Licencia-AGPL--3.0-662889?style=flat-square)](LICENSE)
[![Demo](https://img.shields.io/badge/Demo-ainoascakes.netlify.app-db2777?style=flat-square&logo=netlify&logoColor=white)](https://ainoascakes.netlify.app/)

</div>

<br>

<img src="frontend/public/wordmark.png" alt="Ainoa's Cakes" width="220" />

## <img src="docs/icons/about.svg" width="20" height="20" valign="middle" /> Sobre el proyecto

ACakes es el software hecho para que **Ainoa's Cakes** lleve su taller de pastelería. No es un menú de precios fijos: cada pastel se cotiza y confecciona a pedido, así que el sistema está construido alrededor de ese flujo real de negocio.

La app tiene cuatro áreas:

| Capa | Para quién | Rutas |
|---|---|---|
| **Panel administrativo** | La dueña del negocio, desde el celular | `/panel`, `/panel/clientes`, `/panel/productos`, `/panel/ingresos`, `/panel/cuenta` |
| **Sistema** | Administrador técnico (rol `SYSTEM_ADMIN`) | `/panel/sistema/resumen`, `/panel/sistema/usuarios`, `/panel/sistema/audit-log` |
| **Catálogo público** | Clientes finales | `/`, `/catalogo`, `/producto/:id` |
| **Boleto del pedido** | El cliente de ese pedido, sin iniciar sesión | `/pedido/:codigo` |

- Los precios **nunca se muestran** en el catálogo público: la cotización siempre ocurre por WhatsApp.
- El catálogo se organiza por **temática/ocasión** (cumpleaños, quinceañeras, infantil, etc.), no por categoría genérica de producto.
- Sin envíos a domicilio: el cliente **retira el pedido en El Empalme, Ecuador** (el sitio incluye el enlace "Cómo llegar").

- **Demo en producción**: [ainoascakes.netlify.app](https://ainoascakes.netlify.app/)
- **Repositorio**: [`github.com/eduaardok/acakes-app`](https://github.com/eduaardok/acakes-app)

## <img src="docs/icons/screenshots.svg" width="20" height="20" valign="middle" /> Capturas de pantalla

<div align="center">
<img src="docs/screenshot.png" alt="Panel de Pedidos, vista Próximos" width="360" />

<sub><b>Pedidos → Próximos</b>: lo que toca entregar hoy, mañana y en los siguientes 7 días, con el estado y el saldo de cada pedido. Datos de ejemplo.</sub>
</div>

## <img src="docs/icons/pedidos.svg" width="20" height="20" valign="middle" /> Funcionalidades principales

<table>
<tr>
<td width="34" align="center"><img src="docs/icons/pedidos.svg" width="24" height="24" /></td>
<td><b>Pedidos</b><br/>Vistas Próximos (atrasados, hoy, mañana y 7 días), Lista y Calendario, y búsqueda en todos los pedidos por cliente, teléfono o lo pedido. Registro en cuatro pasos: quién, qué, cuándo y cuánto. Lo pedido se elige con opciones (pastel por libras, cupcakes por unidad u otra cosa, uno o varios) o se escribe a mano. Con abono nace Confirmado y sin abono, Borrador; después pasa a Listo o Entregado, y se puede cancelar o marcar como No retirado. Abonos y saldo, fotos de referencia y mensajes de WhatsApp listos (cómo va, recordar el retiro, ya está listo), con vista previa. Cada pedido tiene un <b>boleto</b> para el cliente, un enlace privado sin iniciar sesión: muestra estado, retiro y saldo, y fotos del lugar para quien no conoce. Vence 30 días después del retiro y se puede cambiar. En el calendario se marcan los días llenos.</td>
</tr>
<tr>
<td align="center"><img src="docs/icons/clientes.svg" width="24" height="24" /></td>
<td><b>Clientes</b><br/>Búsqueda, cuántos pedidos ha hecho cada uno, historial y WhatsApp directo. Observaciones manuales y automáticas (por ejemplo, si no retiró un pedido). Nota opcional para reconocer a cada uno, que el cliente nunca ve. Los nombres escritos todo en mayúsculas o minúsculas se corrigen solos. El teléfono se guarda en formato internacional y el panel muestra el país detectado.</td>
</tr>
<tr>
<td align="center"><img src="docs/icons/productos.svg" width="24" height="24" /></td>
<td><b>Productos y categorías</b><br/>Cada pastel es un producto con su propio enlace. Fotos en Supabase Storage, clasificadas por tipo, temática y ocasión. Muestra cuántas cotizaciones siguieron a WhatsApp en los últimos 30 días y cuántas se abrieron.</td>
</tr>
<tr>
<td align="center"><img src="docs/icons/ingresos.svg" width="24" height="24" /></td>
<td><b>Ingresos</b><br/>Reporte por rango de fechas con lo vendido, lo cobrado y lo que falta por cobrar. Solo cuentan los pedidos en estado <code>ENTREGADO</code>, por su fecha de entrega. Incluye la lista de saldos pendientes y el desglose por tipo; los pedidos con pastel y cupcakes van a "Mixto", porque su precio es uno solo.</td>
</tr>
<tr>
<td align="center"><img src="docs/icons/catalogo.svg" width="24" height="24" /></td>
<td><b>Catálogo público</b><br/>Portada y catálogo con filtros que quedan en la URL, corazones sin cuenta y productos parecidos. Cotización guiada y opcional (fecha, libras del pastel o cajas de cupcakes, masa y detalles) que abre WhatsApp con el mensaje armado. Al compartir un producto se ven su foto y su nombre. Sin precios.</td>
</tr>
<tr>
<td align="center"><img src="docs/icons/seguridad.svg" width="24" height="24" /></td>
<td><b>Cuentas y seguridad</b><br/>JWT y bcrypt, con dos roles (<code>ADMIN</code> y <code>SYSTEM_ADMIN</code>), límite de intentos y cierre de las demás sesiones al cambiar la contraseña. En Sistema: estado de la base, el catálogo, el respaldo y el espacio; contraseñas y sesiones de los usuarios; y registro de actividad con su resultado. Las cuentas de clientes están desactivadas.</td>
</tr>
</table>

## <img src="docs/icons/stack.svg" width="20" height="20" valign="middle" /> Stack tecnológico (y por qué)

- **Backend: Node.js + Express + TypeScript**
  API REST simple, predecible y rápida de iterar. TypeScript reduce bugs en cambios de reglas de negocio (transiciones de estado, filtros de ingresos, etc.).
- **ORM: Prisma**
  Tipado end-to-end en la capa de datos y migraciones controladas. Modelado claro de relaciones (Cliente → Pedidos → Items y Pagos, Producto → Categoría).
- **Base de datos: PostgreSQL (Supabase)**
  Postgres por consistencia/transacciones y queries estructuradas. Supabase como Postgres gestionado, con Storage para las imágenes de productos y pedidos.
- **Frontend: React + Vite + React Router**
  React para UI por estados y componentes reutilizables. Vite para DX rápida. Router para separar panel administrativo y catálogo público sin complejidad extra.
- **UI: Tailwind CSS**
  Iteración rápida en UI mobile-first sin depender de librerías de componentes, manteniendo consistencia visual con la identidad de marca.
- **Auth: JWT propio + bcrypt**
  Control explícito del flujo (login/logout, expiración, protección de rutas) sin vendor lock-in, con auth separada para panel y clientes.

## <img src="docs/icons/estructura.svg" width="20" height="20" valign="middle" /> Arquitectura del proyecto

Monorepo simple con dos apps:

```text
acakes-app/
├── backend/     → API REST, migraciones y pruebas
├── frontend/    → panel, sitio público y función de Netlify
├── docs/        → catálogo estático y respaldos
├── scripts/     → respaldo de la base
└── .github/     → CI y respaldo nocturno
```

### Backend (`backend/src`)

```text
backend/src/
├── app.ts          → la API: CORS, /health y montaje de rutas
├── index.ts        → arranca el servidor y las tareas programadas
├── routes/         → auth, clientes, pedidos, productos, categorías, admin y public
├── controllers/    → lógica de cada recurso
├── middleware/     → sesión, roles, auditoría y subida de fotos
├── lib/            → fechas, teléfonos, cobros, transiciones, Storage, catálogo estático
├── jobs/           → avisos de fechas especiales y limpieza de registros
└── *.ts            → scripts de mantenimiento (ver package.json)
```

Rutas públicas: `/health`, `/auth` y `/api/public`. Con sesión: `/clientes`, `/pedidos`, `/productos`, `/categorias`, `/cuentas`, `/fotos-lugar` y `/usuarios-cliente`. Solo `SYSTEM_ADMIN`: `/admin`.

### Frontend (`frontend/src`)

```text
frontend/
├── src/pages/              → pantallas del panel y del sistema
├── src/public/             → portada, catálogo, detalle, cotización y boleto
├── src/components/         → piezas compartidas
├── src/hooks/              → carga de datos por pantalla
├── src/lib/                → api.ts, pagos, fechas, teléfonos, mensajes de WhatsApp
└── netlify/edge-functions/ → vista previa por producto al compartir
```

## <img src="docs/icons/decisiones.svg" width="20" height="20" valign="middle" /> Decisiones técnicas destacadas

- **`verbatimModuleSyntax`** — Fuerza imports consistentes (`import type`) y evita ambigüedades entre tipos/valores en TS, especialmente en frontend.
- **Singleton de Prisma** — Una única instancia del cliente Prisma para evitar múltiples conexiones en desarrollo/hot reload.
- **Debounce en el buscador de clientes** — Reduce carga de requests y mejora la UX en mobile; exige mínimo de caracteres para evitar ruido.
- **Skeletons en cargas** — Mejor percepción de performance y layout estable vs. spinners genéricos.
- **JWT propio** — Control total sobre expiración, payload y manejo de 401 (redirección al login) sin dependencias "mágicas".
- **Días en la hora del negocio** — Los rangos de fechas se calculan con `backend/src/lib/fechas.ts`: el servidor corre en UTC y sin esa conversión las entregas de la noche caerían en el día siguiente. Pruebas: `npm test` en `backend`.
- **Teléfonos en formato internacional** — Se guardan como `+593991234567`. Sin `+` se asume el país del negocio (Ecuador por defecto); con `+` se detecta el país. Los registrados antes se convierten con `npm run normalizar-telefonos` en `backend` (simulacro por defecto; `-- --ejecutar` para aplicar).
- **Vista previa al compartir** — Cada foto de producto se guarda también como `-og.jpg` (1200x630). Para las subidas antes: `npm run generar-previas` en `backend` (simulacro por defecto; `-- --ejecutar` para crearlas).
- **Lo pedido** — Cada cosa es una fila de `PedidoItem`. `Pedido.descripcion` es lo que ve el cliente: con opciones, un resumen que arma `backend/src/lib/items.ts` (el frontend tiene una copia para la vista previa); si se escribe a mano, ese texto. Los detalles internos van en `notas`, que no sale del panel.
- **Fotos del lugar de retiro** — Se suben en Mi cuenta (hasta 3) y se guardan en la base, sin metadatos, porque el bucket de Storage es público. Solo se entregan con el enlace de un pedido por retirar.
- **Cotizaciones** — Contador por día y producto (`ClicCotizar`), sin datos personales: cuántas se abrieron y cuántas siguieron a WhatsApp. Se ve en Productos.
- **Días llenos** — Se marcan en el calendario del panel y viajan en `catalogo.json`; el sitio los avisa al cotizar, sin bloquear.
- **Sesiones del panel** — El token dura 7 días, pero en cada petición se comprueba en la base (con un minuto de memoria) que el usuario exista, su rol y su `tokenVersion`. Cambiar la contraseña cierra las demás sesiones. Contraseña mínima: 10 caracteres.
- **Auditoría** — Guarda los cambios, los ingresos, lo rechazado y los errores del servidor, con su resultado; no las lecturas normales. Se borra a los 90 días.
- **Contraseñas olvidadas** — Un `SYSTEM_ADMIN` las restablece en Sistema → Usuarios. Si el único `SYSTEM_ADMIN` olvida la suya: `npm run restablecer-clave -- USUARIO` en `backend`, con el `.env` de esa base.
- **Cuentas de clientes desactivadas** — Sus rutas no están montadas (`backend/src/routes/public.routes.ts` explica cómo reactivarlas). El código se conserva.
- **Pruebas** — En `backend`: `npm test` (sin base) y `npm run test:api` (recorre la API completa; exige un Postgres local y desechable en `DATABASE_URL`, porque borra datos). El CI corre ambas y aplica todas las migraciones desde cero.
- **Respaldos** — Copia nocturna cifrada y probada con GitHub Actions. Configuración y restauración en `docs/respaldos.md`.
- **Sin precios en el catálogo público** — Regla de negocio aplicada de forma consistente en todo el código público; la cotización siempre pasa por WhatsApp.

## <img src="docs/icons/run.svg" width="20" height="20" valign="middle" /> Cómo correr localmente

### Requisitos

- Node.js 22 y npm
- Una base PostgreSQL **de desarrollo**, nunca la de producción
- Un proyecto de Supabase con un bucket público llamado `productos-imagenes` (la API no arranca sin sus credenciales)

### 1. Variables de entorno

Copia `backend/.env.example` a `backend/.env` y `frontend/.env.example` a `frontend/.env`. Cada variable está explicada en esos archivos.

| Archivo | Variables mínimas |
|---|---|
| `backend/.env` | `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |
| `frontend/.env` | `VITE_API_URL`, `VITE_WHATSAPP_NUMBER` (con código de país, sin `+`), `VITE_NEGOCIO_NOMBRE` |

`VITE_CATALOGO_URL` es opcional: sin ella, el catálogo se lee de la API.

### 2. Backend

Desde la carpeta `backend`, en Git Bash o una terminal de Linux o macOS:

```bash
npm ci
npx prisma generate
npx prisma migrate deploy   # crea las tablas en la base de DATABASE_URL
SEED_EMAIL=tu@correo.com SEED_PASSWORD=una-clave-de-12-o-mas npm run seed
npm run dev                 # http://localhost:3000
```

El usuario creado es `ADMIN`. Para crear uno con acceso a `/panel/sistema`, agrega `SEED_ROLE=SYSTEM_ADMIN`.

### 3. Frontend

Desde la carpeta `frontend`, en otra terminal:

```bash
npm ci
npm run dev                 # http://localhost:5173
```

Usa ese puerto: es el que CORS permite por defecto. El panel está en `/login`.

Notas operativas:
- Si el backend devuelve 401, el frontend maneja el caso y redirige al login.
- Si tu base devuelve decimales como string (común en ORMs/PG), el frontend normaliza para mostrar importes correctamente.

## Usarlo para otro negocio

El sistema está pensado para **una instalación por negocio**: cada uno con su base, su Storage y sus dominios.

**1. Variables de entorno.** Copia los `.env.example`: ahí está explicada cada una.

| Dónde | Variables | Qué cambian |
|---|---|---|
| Frontend (Netlify) | `VITE_NEGOCIO_NOMBRE`, `VITE_WHATSAPP_NUMBER` | Obligatorias: sin ellas la compilación falla |
| Frontend (Netlify) | `VITE_NEGOCIO_CIUDAD`, `_MAPA_URL`, `_RESENAS_URL`, `_NOTA_ENTREGA`, `_LEMA`, `_ABONO`, `_MASAS`, `_MASAS_NOTA` | Textos del sitio; si falta una, esa parte se oculta o usa un texto general |
| Frontend (Netlify) | `VITE_NEGOCIO_PAIS`, `VITE_NEGOCIO_MONEDA` | Teléfono por defecto, formato de fechas y símbolo de moneda |
| Backend (Render) | `CORS_ORIGINS` o `FRONTEND_URL` | Obligatoria una de las dos: sin ellas no arranca en producción |
| Backend (Render) | `NEGOCIO_NOMBRE`, `NEGOCIO_PAIS`, `NEGOCIO_ZONA_HORARIA` | Firma de los correos, teléfonos y qué día es "hoy" |

Las del frontend se incrustan al compilar: no agregan consultas ni retrasan la carga, pero cambiar una exige volver a desplegar.

**2. Imágenes.** Reemplaza en `frontend/public/`, con el mismo nombre: `logo.png`, `logo-252.webp`, `wordmark.png`, `wordmark-184.webp`, `og-image.jpg`, `apple-touch-icon.png` y los `favicon*.png`. El panel usa sus propios íconos: `panel-apple-touch-icon.png` y los `panel-favicon*.png`.

**3. Colores.** Las escalas `pink` (principal) y `brand-purple` (secundario) están en `frontend/src/index.css`. Para cambiar el principal, define también los tonos de `pink` que hoy usan el valor de Tailwind. La pantalla de carga tiene sus dos colores en `frontend/index.html`.

**4. Contenido.** Productos, temáticas y ocasiones se cargan desde el panel. Los demás textos de la portada están en `frontend/src/public/pages/Landing.tsx`.

## <img src="docs/icons/deploy.svg" width="20" height="20" valign="middle" /> Deploy

Arquitectura de deploy en producción:

- **Supabase** — PostgreSQL gestionado (`DATABASE_URL`) y Storage para imágenes.
- **Render** (plan free) — backend (API Express)
  - Root Directory: `backend`. Build: `npm install && npm run build` (aplica `prisma migrate deploy` y compila). Start: `npm start`.
  - Variables: `NODE_VERSION=22`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_USER`, `SMTP_PASS`, `FRONTEND_URL`, `CORS_ORIGINS`, `NEGOCIO_NOMBRE` (ver `backend/.env.example`).
  - `GET /health` revisa también la base de datos; un monitor externo (cron-job.org, cada 10 min, todo el día) lo usa para mantener el servidor despierto en el plan gratuito.
  - Cada deploy ejecuta migraciones sobre la base real: el auto-deploy está desactivado y se despliega manualmente.
- **Netlify** — frontend (Vite) → [ainoascakes.netlify.app](https://ainoascakes.netlify.app/)
  - Variables (se incorporan al compilar): `VITE_API_URL` (backend en Render), `VITE_WHATSAPP_NUMBER`, `VITE_CATALOGO_URL` y las `VITE_NEGOCIO_*`.
  - Build: `npm run build`, publish: `dist/`.
  - `netlify/edge-functions/vista-previa.ts`: pone la foto y el nombre del producto en la vista previa al compartir `/producto/:id`. Solo corre para los robots de WhatsApp, Facebook y similares, y usa `VITE_CATALOGO_URL`. Si esa variable tiene ámbitos (scopes) limitados en Netlify, debe incluir Functions.
  - `netlify/edge-functions/sitemap.ts`: genera `/sitemap.xml` desde `catalogo.json` (misma variable). `robots.txt` y los datos del negocio para Google (schema.org) se generan al compilar, en `vite.config.ts`.

## Licencia

Copyright (C) 2026 Eduardo Reinoso Vélez.

El código se distribuye bajo la [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`). Puedes usarlo, modificarlo y venderlo. Si distribuyes una versión modificada, o la ofreces por internet, debes dar a sus usuarios el código fuente completo bajo esta misma licencia. Se entrega sin garantía.

**La licencia no cubre la marca.** El nombre Ainoa's Cakes, su logo, las imágenes de `frontend/public/` que lo identifican y las fotos de sus productos pertenecen al negocio. Reemplázalos en tu instalación.

---

<div align="center">
<img src="frontend/public/logo.png" alt="Ainoa's Cakes" width="140" />

<sub>Desarrollado a medida para <b>Ainoa's Cakes</b> · El Empalme, Ecuador</sub>
</div>
