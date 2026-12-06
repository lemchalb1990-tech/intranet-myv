# Bitácora del Proyecto — Intranet MYV

> Documento vivo. Registra **todo movimiento** relevante del proyecto (funcionalidades, correcciones,
> decisiones, despliegues, incidentes y pendientes) y sirve como **memoria** para cualquier persona
> o agente que retome el trabajo.
>
> **Regla:** al terminar cualquier tarea, agregar una entrada al inicio de la sección
> [Registro de movimientos](#3-registro-de-movimientos) y actualizar [Pendientes](#5-pendientes--próximos-pasos)
> y [Decisiones](#4-decisiones-técnicas-y-lecciones-aprendidas) si corresponde.

---

## 1. Resumen del proyecto

Intranet para **MYV** que gestiona el seguimiento de clientes en la compra de unidades inmobiliarias:
inmobiliarias → proyectos → unidades, con pasos de seguimiento, documentos y notificaciones por correo.

| Aspecto | Detalle |
|---|---|
| Repositorio | GitHub `lemchalb1990-tech/intranet-myv` — rama principal `master` |
| Ubicación de la app | `apps/web/` (movida ahí por compatibilidad con EasyPanel) |
| Framework | **Next.js 16.2.9** (App Router) + React 19.2 — ⚠️ versión con cambios incompatibles, revisar `node_modules/next/dist/docs/` antes de programar |
| Base de datos | PostgreSQL + **Prisma 7.8** (`@prisma/adapter-pg`), cliente generado en `src/generated` |
| Autenticación | JWT con `jose` (compatible Edge), cookie `auth_token`; `src/proxy.ts` (antes `middleware.ts`) |
| UI | Tailwind CSS 4, react-hook-form + zod, editor Tiptap para correos |
| Correo | `src/lib/email.ts` (nodemailer / resend) |
| Despliegue | Docker → GitHub Actions publica imagen en ghcr.io → EasyPanel (ver `apps/web/DEPLOY.md`) |
| Arranque contenedor | `apps/web/start.sh`: `prisma migrate deploy` con recuperación automática de P3005/P3009 y verificación de tablas |

### Roles
- **SUPER_ADMIN** — acceso total.
- **EXECUTIVE** — ve todos los clientes y su detalle; **no** puede editar/eliminar inmobiliarias ni proyectos.
- **CLIENT** — portal propio (`/portal`): ve sus unidades, pasos con fechas y documentos.

### Modelo de datos (Prisma)
`User`, `Client`, `Inmobiliaria`, `Proyecto`, `ProjectStatus`, `Unidad`, `UnitStep`, `Document`,
`NotificationLog`, `EmailTemplate`, `Settings`.
Enums: `Role`, `DocumentStatus` (PENDING/UPLOADED/APPROVED/REJECTED), `DeliveryStatus` (VERDE/EN_BLANCO/ENTREGA_INMEDIATA).

### Mapa de pantallas
- `/login` — acepta RUT o email.
- `/admin` — dashboard; `clientes`, `clientes/[id]`, `inmobiliarias`, `proyectos`, `projects/[id]` (unidad),
  `ejecutivos`, `documentos`, `notificaciones`, `configuracion`.
- `/portal` — portal del cliente; `/portal/documentos`.
- API en `src/app/api/*` (auth, clients, executives, inmobiliarias, proyectos, projects/steps/notifications,
  documents, email-templates, statuses, settings, uploads, dashboard).

> Nota de nomenclatura: en la UI "Proyectos" se renombró a **Unidades**, pero en código/BD la tabla sigue
> siendo `projects` y las rutas `/admin/projects/[id]` y `/api/projects`. `Proyecto` (modelo) es el proyecto inmobiliario.

---

## 2. Cómo usar esta bitácora

Formato de cada entrada (la más reciente arriba):

```
### AAAA-MM-DD — Título corto
- **Tipo:** feature | fix | refactor | deploy | infra | decisión | incidente | docs
- **Qué se hizo:** …
- **Archivos clave:** …
- **Commit(s):** abc1234
- **Notas / pendientes:** …
```

---

## 3. Registro de movimientos

### 2026-12-06 — Creación de la bitácora
- **Tipo:** docs
- **Qué se hizo:** se crea `BITACORA.md` con el resumen del proyecto y la reconstrucción del historial desde git.
  Se agrega en `AGENTS.md` la instrucción de leerla y actualizarla en cada sesión.
- **Notas:** hay archivos sin versionar: `.vscode/`, `apps/web/node_modules/`, `documentos/`
  (contiene "Estado de Situación MyV v1.2.xlsx" y "Requisitos para tramitar créditos hipotecarios v1.5.pdf",
  material de referencia del negocio). Evaluar agregarlos a `.gitignore`.

### 2026-06-26 — Ejecutivos, portal del cliente, Unidades y Notificaciones predeterminadas
- **Tipo:** feature + fix
- **Qué se hizo:**
  - Ingreso de ejecutivos (nombre, email, clave); login acepta RUT o email. (`5fab6c2`)
  - Portal del cliente muestra pasos con fechas de completado; seguimientos colapsables. (`15c2bcb`, `b7f29c7`)
  - Al asignar proyecto a una unidad, estado y fecha se heredan del proyecto; "entrega inmediata" oculta la fecha
    y usa la fecha de creación. (`003430d`, `fca5e8b`, `944b895`)
  - Confirmación con RUT del cliente para eliminar. (`de02a38`)
  - Renombre "Proyectos" → **Unidades**; estados: Inicial / En proceso / Post Entrega / Entregado. (`d264b96`)
  - Permisos de ejecutivo: ve todos los clientes y su detalle, sin editar/eliminar inmobiliarias ni proyectos. (`51c2f5a`, `fbde5bc`)
  - Módulo **Notificaciones predeterminadas** con editor de correo rico (Tiptap). (`721bac3`, `c7c03f8`)
  - Infra: migración inicial + verificación de tablas en `start.sh`; reparación de columnas faltantes. (`347ac20`, `05f925b`)

### 2026-06-22 — Recuperación de migraciones fallidas (P3009)
- **Tipo:** infra / incidente
- **Qué se hizo:** `start.sh` aplica el schema manualmente vía SQL y marca la migración como `--applied`
  en vez de reintentar el deploy. (`6e56e84`, `bd56bcb`, `9d7a38d`)

### 2026-06-21 — Jerarquía Inmobiliaria → Proyecto → Unidad
- **Tipo:** feature + infra
- **Qué se hizo:**
  - Modal de edición de cliente con clave visible. (`c828c79`)
  - Jerarquía Inmobiliaria → Proyecto → Unidad con pasos y notificaciones; historial de notificaciones por unidad. (`e185b12`, `e825380`)
  - Estado de entrega en proyectos; inmobiliaria solo con nombre. (`603c5dc`)
  - Infra: `prisma migrate deploy` automático al iniciar el contenedor; varios ajustes del runner Docker
    (engines, wasm, prisma global + symlink, quitar `prisma.config.ts` del runner); baseline automático P3005.
    (`aa956c9` … `5c925f2`)

### 2026-06-20 — Inicio del proyecto y primer despliegue
- **Tipo:** feature + deploy
- **Qué se hizo:**
  - Proyecto base Next.js y aplicación inicial de la intranet. (`fd30198`, `c1a0186`)
  - Guía de despliegue EasyPanel y workflow GitHub Actions → ghcr.io. (`37162d7`, `fdeffcf`)
  - App movida a `apps/web/`. (`b6c8a4f`)
  - Fixes de despliegue: schema prisma antes de `npm ci`, `seed.js` y `create-tables.js` para el contenedor,
    hash bcrypt precomputado en seed, RUT válido del super admin (11.111.111-1). (`1c9f21a` … `4e4e69a`)
  - Auth: JWT con `jose` para Edge Runtime; cookie seteada directo en `NextResponse`;
    `middleware.ts` → `proxy.ts` con export `proxy` (convención Next 16). (`f24ab65`, `daa1d94`, `3371cc0`, `f198932`, `4d76719`)

---

## 4. Decisiones técnicas y lecciones aprendidas

- **Next.js 16:** el middleware se llama `proxy.ts` y exporta `proxy`. Leer la documentación local antes de usar APIs.
- **JWT en Edge:** usar `jose`, no `jsonwebtoken`, en código que corre en el proxy.
- **Cookies de login:** setearlas directamente en el `NextResponse` devuelto, si no no llegan al navegador.
- **Prisma en Docker:** el runner necesita prisma instalado globalmente (+ symlink) y no debe incluir `prisma.config.ts`.
- **Migraciones en producción:** `start.sh` maneja P3005 (BD no vacía → baseline) y P3009 (migración fallida → SQL manual
  + `resolve --applied`), y verifica que exista la tabla `projects`. Toda migración nueva debe ser idempotente
  (`IF NOT EXISTS`) por si se reaplica.
- **Seed:** usa hash bcrypt precomputado (no bcrypt en runtime del contenedor).
- **Commits:** en español, formato `tipo: descripción`.

---

## 5. Pendientes / próximos pasos

- [ ] Decidir si `documentos/` y `.vscode/` se versionan o se ignoran; `apps/web/node_modules/` debe ir al `.gitignore`.
- [ ] Reemplazar el `README.md` genérico de create-next-app por uno propio del proyecto.
- [ ] Revisar si `jsonwebtoken` sigue siendo necesario (se migró a `jose`).

---

## 6. Despliegues

| Fecha | Versión / commit | Entorno | Resultado | Notas |
|---|---|---|---|---|
| 2026-06-26 | `c7c03f8` | EasyPanel (prod) | — | Último commit en `master`; confirmar estado |
