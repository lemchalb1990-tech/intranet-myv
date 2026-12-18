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
- **ADMIN, OPERATOR, SALES_ADVISOR, SALES_MANAGER, CREDIT_MANAGER, DELIVERY, MARKETING** — accesos según la matriz de permisos editable en `/admin/perfiles` (valores por defecto en `src/lib/permissions.ts`).
- **EXECUTIVE** — perfil anterior a la fase 1 (ve todos los clientes, sin editar inmobiliarias ni proyectos).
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

### 2026-12-18 · feat · Entidades financieras, calculadora, solicitud a entidades, aviso de aprobación y entrega (maquetas 19–22 y 27)
- **Entidades financieras** (`/admin/entidades`, Administración y Configuración): bancos y mutuarias con tasa, plazos, % que financia, topes de carga del dividendo y total, edad + plazo, renta mínima, si acepta codeudor independiente, activa, y sus **ejecutivos bancarios**. Cada cambio queda en el registro (`ENTIDAD_UPDATED`). Se crean 6 bancos de partida con **valores referenciales** que hay que confirmar con cada entidad. APIs `api/entidades` y `api/entidades/[id]`.
- **Calculadora hipotecaria por operación** (`/admin/operaciones/[id]/calculadora`, maqueta 19): valor, pie, plazo, renta y deudas (precargadas del Estado de Situación) y UF del día; ranking de entidades Factible / Con observaciones / No factible con dividendo en UF y pesos, carga y la regla que no cumple (`lib/entidades.ts`). Guarda la simulación en la unidad (`Unidad.simulacion`) y "Postular a seleccionadas".
- **Solicitud de crédito a entidades** (`/admin/operaciones/[id]/solicitud`, maqueta 20): entidades con su resultado y ejecutivo, vista previa de la plantilla (`lib/solicitud-texto.ts`), envío de un correo por entidad al ejecutivo con copia al asesor y los documentos aprobados adjuntos (hasta 18 MB; `sendEmail` ahora acepta `cc` y adjuntos) e historial de envíos con estados Enviado/Respondido/Aprobado/Rechazado. Modelo `SolicitudCredito`.
- **Aviso de crédito aprobado** (`/admin/solicitudes/[id]/aprobacion`, maqueta 21): datos de la aprobación (monto, plazo, tasa, dividendo estimado, condiciones, opción de pasar a Promesa), tarjeta "Tu crédito hipotecario fue aprobado", envío por correo (`CREDIT_APPROVED`) y por WhatsApp (abre wa.me con el mensaje y lo registra) y línea de tiempo de avisos.
- **Entrega de la propiedad** (`/admin/operaciones/[id]/entrega`, maqueta 22): tipo, fecha, hora, lugar, quién entrega, regalos con estado, comentario; "Guardar y avisar" envía correo al cliente (`DELIVERY`), crea recordatorio 1 día antes y tarea "Coordinar regalo". Al subir el acta firmada queda en los documentos del cliente (categoría Acta de entrega), la operación pasa a Cerrada y se crea el seguimiento a 30 días.
- Accesos: cada tarjeta del pipeline muestra la acción de su etapa (Verificar, Calculadora, Solicitud a entidades, Entrega) y cada unidad en la ficha del cliente enlaza Verificación · Calculadora · Solicitudes · Entrega.
- Migración `20261218060000_entidades_solicitudes` (idempotente).

### 2026-12-18 · feat · Verificación final de documentos y resumen de reunión (maquetas 18 y 17)
- **Verificación final** (`/admin/verificacion/[unidadId]`): lista de documentos con su estado (✓ aprobado, • por revisar, ! observado, – falta subir), vista previa del archivo (imagen o PDF), datos declarados en el Estado de Situación para comparar, observación para el cliente y botones Observar/Aprobar por documento (pasa solo al siguiente por revisar). Arriba: etapa con días y SLA vencido, "Devolver al cliente (n)" (correo con lo observado o pendiente y la operación vuelve a Llenado) y "Aprobar verificación" (solo con todo aprobado; pasa a Precalificación). API `api/verificacion/[id]`. Accesos desde la tarjeta del pipeline (etapa Verificación) y desde cada unidad en la ficha del cliente.
- Para la vista previa, `/api/uploads/*` permite mostrarse en un iframe del mismo sitio (`X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`); el resto del sitio sigue con `DENY`.
- **Resumen de reunión** (`/admin/reuniones/[tareaId]`): cabecera con cliente, fecha, motivo, propiedad y estado; resumen de resultados, observaciones internas, tareas acordadas (responsable del equipo o el cliente, vencimiento) y "Al guardar": crea las tareas con recordatorio 24 h antes y envía el resumen al cliente con sus compromisos (`MEETING_SUMMARY`). La reunión queda hecha con el resumen en su nota y no se puede guardar dos veces. Acceso con "Registrar resumen" en Tareas y desde Mis tareas del inicio.

### 2026-12-18 · feat · Vistas faltantes de la propuesta (maquetas 08, 09, 23, 24, 26, 27)
- **Mi perfil del cliente** (`/portal/perfil`, maqueta 09): datos de contacto (nombre y RUT bloqueados; correo, celular y dirección editables), avisos con interruptores (guardados en `User.notifyPrefs`), cambio de clave pidiendo la actual (cierra las otras sesiones), "Cerrar todas" las sesiones, Mi equipo MYV, consentimiento Ley 19.628 y "Descargar mis datos" (JSON). APIs `api/portal/{perfil,clave,sesiones,mis-datos}`; helper `lib/portal-client.ts`. Migración `20261218050000_perfil_cliente` (`Client.address`, `User.notifyPrefs`).
- **Agendar reunión** (`/portal/reunion`, maqueta 08): semana lun–vie con bloques de 30 min (9–12 y 15–17 h, hora de Chile), ocupados según las tareas abiertas del asesor, sin feriados fijos ni horarios pasados. Al solicitar se crea una tarea "Reunión con …" para el asesor con recordatorio 1 h antes y se le envía correo (`MEETING_REQUEST`). `lib/reuniones.ts`, `api/portal/reuniones`.
- **Bandeja de correos** (`/admin/correos`, maqueta 23): enviados con búsqueda, filtros por origen y estado, pills de colores y vista previa del correo (iframe aislado). Recibidos/Programados quedan para la conexión con Microsoft 365. APIs `api/correos` y `api/correos/[id]` (respetan el alcance de clientes).
- **Reportes e indicadores** (`/admin/reportes`, maqueta 24): por mes, KPIs (operaciones nuevas vs mes anterior, escrituras, tiempo promedio, SLA vencidos, correos automáticos), días promedio por etapa con cuello de botella en rojo, embudo, documentos del mes y productividad por usuario; exportación CSV para Excel. `api/reportes`.
- **Listas de documentos por perfil** (`/admin/requisitos`, maqueta 26): perfiles a la izquierda, tabla con fase/entrega, pill de guía o video e interruptor Activo; panel "Solicitar documentos a un cliente" (unidad, fase, documentos adicionales, aviso por correo, "Reenviar pendientes"). `api/projects/[id]/requisitos` acepta `extra` y `resend`.
- **Configuración** (maqueta 27): menú de secciones a la izquierda (enlaces a usuarios, perfiles, plantillas, listas y anclas internas), motivos de reunión y tarjetas de integraciones con su estado real.
- Menú: grupo "Seguimiento" (Bandeja de correos, Reportes); "Requisitos" pasa a "Listas de documentos"; portal con "Agendar reunión" y "Mi perfil".

### 2026-12-18 — Inicio del asesor/gestor y SLA vencidos (maquetas 11 y 13)
- **Tipo:** funcionalidad / diseño
- **Inicio del asesor o gestor (maqueta 11):** título "Inicio del asesor · Buenos días, Nombre" (saludo según la hora de Chile); indicadores Mis operaciones activas, Tareas atrasadas (de N abiertas), Documentos por revisar y Correos enviados hoy (automáticos · manuales); "Mis tareas" con borde y etiqueta Atrasada (rojo) / Hoy (ámbar) / Mañana / fecha; "Actividad reciente" con cambios del Estado de Situación, documentos subidos y correos de sus clientes. `GET /api/dashboard` devuelve `mine` para el equipo que no es administrador.
- **Panel del administrador (maqueta 13):** indicador "SLA vencidos" (operaciones con más días en su etapa que el plazo, con la etapa que más acumula) en lugar de "Documentos por revisar" (los documentos por revisar siguen en Pendientes de administración).
- Revisadas contra la propuesta: portal Mis operaciones (05) y Mis documentos (07), equipo (25), tareas (16).

### 2026-12-18 — Colores y detalles según la propuesta (pipeline, ficha, equipo, tareas, móvil)
- **Tipo:** diseño
- **Pipeline:** cada etapa con su color (punto y línea en la columna, borde de la tarjeta); ámbar/rojo cuando se acerca o supera el plazo.
- **Estado de Situación:** el panel de pasos y el historial llegan hasta abajo, igual que la sección; botones al pie. RUT con formato en la cabecera.
- **Ficha del cliente:** resumen como la maqueta: Departamentos, Documentos, Por revisar · observados, Tareas abiertas (vencidas en rojo), Estado de Situación (enviado/en curso) y Reserva.
- **Equipo (maqueta 25):** avatar con iniciales, perfil en píldora de color (el cambio de perfil queda en "Editar") y estado "Activo" / "Sin primer ingreso" / "Inactivo". La API del equipo devuelve `lastLoginAt`.
- **Tareas:** filtros en píldora con flecha propia.
- **Portada pública en celular:** espacios a la mitad; "Paso 1 de 3", título, texto y botón Comenzar centrados. Se quitó la frase "Al comenzar te daremos tu link personal…".

### 2026-12-18 — Franja superior gris, ficha del cliente y subtítulos
- **Tipo:** diseño
- **Franja superior:** sin la barra blanca (mismo gris del fondo); título más chico (19 px) y centrado con el buscador (la rayita azul es un fondo con el mismo espacio arriba y abajo); buscador blanco. Espacio superior del contenido a la mitad.
- **Ficha del cliente:** título "Ficha del cliente" en la franja (el nombre ya está en la tarjeta); sin "Clientes / RUT"; se quitó el aviso "El cliente aún no activa su cuenta…" y el botón "Enviar/Reenviar link de activación" quedó en las acciones de la ficha (el link y el estado del correo aparecen debajo al enviarlo). Con el portal activo, el acceso sigue en "Equipo asignado".
- **Contadores quitados:** "N cliente(s) registrado(s)", "N documento(s)", "N inmobiliaria(s)", "N plantilla(s)", "N usuario(s)".

### 2026-12-18 — Estado de Situación como la maqueta, animación de ingreso, pipeline y ficha del cliente
- **Tipo:** diseño / funcionalidad
- **Estado de Situación (maqueta 06):** formulario por pasos (8) con menú lateral, una sección a la vez con "Paso N de 8", tablas Titular/Codeudor, montos con formato `$ 1.850.000`, renta total calculada, "Guardar y seguir" e historial de cambios a la derecha (cliente, link personal y equipo). Las API pública y del portal devuelven los últimos cambios.
- **Portada pública `/estado-situacion`:** panel azul de la marca con "3 pasos" y formulario a la derecha, como el primer ingreso de la maqueta.
- **Estados de Situación (admin):** pestañas Identificados / No identificados, botón "Copiar link público"; se quitó el bloque del link y el contador. El buscador de la franja superior filtra la lista.
- **Unidades:** vista Tabla o Tablero (columnas por estado, se arrastran las tarjetas); se quitó el subtítulo "N unidad(es)".
- **Ingreso:** al iniciar sesión el logo se construye en tres trazos y la pantalla se abre en dos (`components/ui/LogoIntro.tsx`, respeta "reducir movimiento").
- **Pipeline (maqueta 14):** filtros en píldora, 7 columnas visibles a todo el alto, tarjetas con reloj, "Día N sin completar", "SLA vencido".
- **Ficha del cliente:** botón "+ Agregar unidad" en la misma fila del título "Unidades (n)" (commit ab4ce3c).
- **Ficha del cliente (maqueta 15):** columna izquierda con Departamentos (etapa y estado), resumen del Estado de Situación (renta y carga) y Equipo asignado (con el acceso al portal); a la derecha pestañas Historial de gestiones (línea de tiempo de correos, documentos, tareas y cambios del Estado de Situación, con filtros), Correos, Documentos, Tareas y Cambios E. de Situación.

### 2026-12-18 — Invitación pública al Estado de Situación y paginación
- **Tipo:** funcionalidad / diseño
- **Clientes → "Invitación pública":** ventana con el link público del Estado de Situación (`/estado-situacion`) para copiar y la opción de enviarlo por correo a cualquier persona, aunque no sea cliente (`POST /api/estados-situacion/invitar`, permiso crear o editar clientes; queda en el registro de accesos). El link se arma con la dirección real del navegador (no depende de `NEXT_PUBLIC_APP_URL` al compilar).
- **Paginación:** Registro de accesos (25 por página) y Biblioteca (15 por página) con `usePaged`/`Pager` en `components/ui/kit.tsx`. Registro de accesos: filtro de acción de ancho normal y hora en formato 24 h.

### 2026-12-18 — Estado de Situación público por RUT, historial, títulos en la franja superior y espacios compactos
- **Tipo:** funcionalidad / seguridad / diseño
- **Link público** `/estado-situacion` (antes daba 404/pedía ingresar): cualquier persona lo inicia con RUT (validado), nombre, correo y consentimiento, y pasa a su link personal (`/estado-situacion/<código>`) para completarlo por partes. Si el RUT es de un cliente, se asocia a él; si el cliente se crea después con ese RUT, también. **Nunca muestra datos ya guardados:** si el RUT ya tiene un Estado de Situación responde que use su portal o su link personal (no lo abre ni lo sobrescribe). Límite de 10 inicios por hora por IP.
- **RUT estandarizado:** `normalizeRut` deja solo dígitos y dígito verificador, sin puntos, guion, espacios ni ceros a la izquierda; la migración `20261218040000_rut_estandar` normaliza los RUT guardados (usuarios y Estados de Situación) sin tocar los que chocarían.
- **Historial:** nueva vista **Crédito → Estados de Situación** con todos los recibidos (de clientes y del link público), búsqueda por RUT o nombre, estado (en curso/completado), "Sin cuenta" cuando aún no es cliente y detalle con el formulario y el historial campo por campo (quién, cuándo, valor anterior y nuevo).
- **Seguridad:** los límites por IP (ingreso y link público) usaban el primer valor de `X-Forwarded-For`, que el visitante puede inventar; ahora se usa `X-Real-Ip`/el último valor que agrega el proxy (`clientIp` en `lib/access-log.ts`).
- **Diseño:** el título de cada vista va en la franja blanca superior, a la altura del buscador y la campana (se toma del h1 de la vista; el h1 queda para lectores de pantalla y para imprimir). Clientes tenía doble buscador: queda solo el de la franja superior, que en esa vista filtra mientras se escribe. Inicio: sin la línea "Inicio · usuario" y la UF muestra su fecha. Espacios entre filas, columnas, tarjetas y bloques reducidos a la mitad en el backoffice.
- **Pruebas:** 12 verificaciones del link público (RUT inválido, sin consentimiento, mismo RUT con otro formato, RUT de cliente existente, historial, sesión, límite por IP).

### 2026-12-18 — Inicio: título igual a las demás vistas y fecha de la UF
- **Tipo:** diseño
- Se quitó la línea "Inicio · nombre del usuario" sobre "Panel del administrador"; el título queda a la misma altura y con el mismo estilo que el resto de las vistas.
- Estado de integraciones: la UF diaria indica la fecha del valor (ej.: "$ 41.566,06 · 17-12-2026").

### 2026-12-18 — Firma: "Desarrollado por ondatasolution.com"
- **Tipo:** texto
- La firma de todas las pantallas (login, backoffice y portal) dice ahora "Desarrollado por" en vez de "Elaborado por" (`src/components/ui/Credit.tsx`).

### 2026-12-18 — Fase 2: Tareas, Pipeline y recordatorios; reglas de usuarios y sesiones seguras
- **Tipo:** funcionalidad (fase 2) / seguridad / corrección
- **Gestor de tareas** (`/admin/tareas`, maqueta 16): tarea, cliente y unidad, asignada a, fecha límite, recordatorio (1 h a 7 días antes), aviso por correo y/o plataforma, nota y estado (pendiente, en curso, hecha; "Vencida" y "Hoy" se calculan). Filtros por asignado, estado, vencimiento y cliente; botón "Tareas" en la ficha del cliente.
- **Recordatorios:** `src/instrumentation.ts` revisa cada 5 minutos y envía la plantilla RECORDATORIO_TAREA al asignado (se marca `reminderSentAt` antes de enviar para no duplicar). La campana de la barra superior muestra cuántas tareas propias vencieron o tienen el recordatorio activo. Se puede apagar con `DISABLE_TASK_REMINDERS=1`.
- **Pipeline** (`/admin/pipeline`, maqueta 14): columnas Llenado → Verificación → Precalificación → Gestión crédito → Promesa → Escritura → Entrega (+ Cerrada), días en la etapa, borde amarillo/rojo según el plazo de cada etapa (`src/lib/pipeline.ts`), tareas abiertas e iniciales del asesor. Se arrastra entre columnas (en celular, con un selector). Cada movimiento queda en el registro de accesos.
- **Permisos nuevos:** `pipeline.move` (Admin, Operador, Gestor de crédito, Entrega, Ejecutivo) y `tasks.view_all` (Admin, Operador, Gerente de ventas, Gestor de crédito). Sin `tasks.view_all` cada uno ve sus tareas y las de sus clientes, y solo se las asigna a sí mismo. La migración los suma a los perfiles ya guardados.
- **Usuarios del equipo:** el superadministrador puede nombrar a otro superadministrador; el administrador no puede crear, editar ni resetear a un superadministrador. Siempre debe quedar al menos uno activo. Nueva ventana "Editar" (nombre, correo, perfil) y "Resetear clave", que envía un link personal de 72 h (nadie conoce la clave). Clave mínima del equipo: 10 caracteres, una mayúscula y un número. Creación, cambios, eliminación y links quedan en el registro de accesos.
- **Seguridad de sesiones:** antes, al desactivar a alguien, cambiarle el perfil o la clave, su sesión seguía valiendo hasta 7 días. Ahora cada solicitud confirma en la base que el usuario esté activo, usa su perfil vigente y rechaza sesiones abiertas antes del último cambio de clave (`User.passwordChangedAt`).
- **Corrección:** 10 plantillas de notificación tenían el botón con `{link}` en vez de `{{link}}` (el link no se reemplazaba); la migración `20261218030000_sesiones_seguras` las corrige en la base.
- **Pruebas:** 40 verificaciones de punta a punta (permisos, sesiones, tareas, pipeline); recordatorio por correo verificado con link correcto.
- **Migraciones:** `20261218020000_tareas_pipeline`, `20261218030000_sesiones_seguras`.

### 2026-12-18 — Menú en grupos desplegables, un solo título por vista, firma centrada y pantallas adaptables
- **Tipo:** diseño / responsive
- **Menú:** grupos desplegables (Crédito, Comercial, Contenidos, Administración); se abre el de la página actual y uno a la vez. El menú ya no necesita desplazarse (verificado a 1366×768).
- **Título doble:** se quitó "Backoffice / Sección" de la barra superior; cada vista muestra solo su título.
- **Firma:** "Elaborado por ondatasolution.com" al pie y al centro del contenido del backoffice y del portal (ya no en el menú); en el login, al pie de la columna azul (reemplaza "Gestión de crédito hipotecario · myvgestion.cl"). Se quitó el texto "Revisa el avance de tus operaciones…" del login, que ya no se desplaza.
- **Desplazamiento:** barras de desplazamiento finas en los tonos de la marca; tablas más compactas; Configuración en dos columnas (de 2,8 a 1,9 pantallas).
- **Celular:** las tablas anchas se desplazan dentro de su tarjeta y las filas de botones bajan de línea; ya no se sale nada hacia el lado en Inicio, ficha del cliente, Inmobiliarias, Notificaciones ni Configuración.
- **Pendiente:** Requisitos y Biblioteca siguen siendo listas largas (4–5 pantallas); se pueden agrupar o paginar.

### 2026-12-18 — Plantillas de notificación, política de privacidad y cookies, refuerzos de seguridad
- **Tipo:** feature / seguridad / legal
- **Plantillas** (editables en Notificaciones, migración `20261218010000_plantillas_notificacion`, no pisa las existentes): `BIENVENIDA_CLIENTE`, `NUEVA_CLAVE`, `DOCUMENTO_APROBADO`, `DOCUMENTO_OBSERVADO`, `CAMBIO_ESTADO_UNIDAD`, `RECORDATORIO_DOCUMENTOS`, y para la fase 2 `RECORDATORIO_TAREA`, `CONFIRMACION_REUNION`, `CREDITO_APROBADO`, `FIRMA_ESCRITURA`, `ENTREGA_UNIDAD`. La bienvenida, la revisión de documentos y el cambio de estado ya usan su plantilla (si se borra, se usa el texto anterior). Si el cliente ya activó su cuenta, "Enviar link" manda `NUEVA_CLAVE` en vez de la bienvenida. Las variables de cada una se ven en `lib/template-vars.ts` y en la pantalla de Notificaciones.
- **Privacidad y cookies (versión simple, a revisar por el área legal):** página pública `/privacidad` (responsable, datos, finalidades, destinatarios, base legal Ley 19.628 / 21.719, conservación, seguridad, derechos y cookies). Solo hay cookies técnicas (`auth_token` y la temporal de Microsoft 365), sin analítica ni publicidad, por eso no se muestra banner. Enlazada desde el login, el portal, el paso de consentimiento de la activación y el pie de los correos.
- **Seguridad:** límite de intentos de ingreso (8 fallidos por cuenta o 30 por IP en 15 minutos → espera); cabeceras `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` y HSTS; la sesión no se firma si falta `JWT_SECRET`.
- **Cómo generar el link de Estado de Situación:** ficha del cliente → botón "Estado de Situación" → "Generar link" (lo copia) o "Enviar link por correo" (plantilla `LINK_ESTADO_SITUACION`). El cliente lo completa sin ingresar; cada cambio queda registrado.
- **Verificación local:** build OK; `/privacidad` 200; cabeceras presentes; 9.º intento fallido → 429; correos de bienvenida, nueva clave y documento observado salen con su plantilla y sin el link personal en el registro.

### 2026-12-18 — Fix del login (correo), firma ondatasolution.com, botones sin flechas y permisos por cliente
- **Tipo:** fix / seguridad / diseño
- **Bug del login:** el campo "RUT o correo" borraba toda letra que no fuera K hasta escribir la "@", así que no se podía ingresar con correo. Ahora solo se da formato de RUT si lo escrito parece un RUT. Verificado escribiendo en escritorio y móvil.
- **Firma:** "Elaborado por ondatasolution.com" (link) al pie del login, del menú del backoffice y del portal (`components/ui/Credit.tsx`).
- **Botones:** sin flechas (→ / ←); el principal muestra un brillo que lo cruza al pasar el mouse, además de elevarse; anillo de enfoque para teclado.
- **Seguridad (revisión de datos):**
  - Descarga de archivos: un asesor sin "ver todos los clientes" ya no puede bajar documentos de clientes que no tiene asignados (antes bastaba con tener el link; los nombres de archivo son aleatorios, por lo que el riesgo era bajo).
  - Pasos y notificaciones de una unidad (`/api/projects/[id]/steps`, `/steps/[stepId]`, `/notifications`): ahora validan que la unidad sea de un cliente visible para el usuario y que el paso pertenezca a esa unidad.
  - Eliminar cliente valida el alcance del usuario.

### 2026-12-18 — Historial de git reescrito para quitar la firma de Claude
- **Tipo:** mantenimiento del repositorio
- **Qué se hizo:** a pedido del usuario se quitaron las líneas "Co-Authored-By: Claude…" de los 16 commits que las tenían (`git filter-branch --msg-filter`) y se hizo push forzado a `master`. El código no cambió (árbol idéntico al anterior); cambian los hashes de todos los commits, y los de esta bitácora ya se actualizaron a los nuevos.
- **Respaldo:** rama local `respaldo-antes-de-quitar-firma` con el historial anterior (no se sube a GitHub). Si alguien más tiene el repo clonado, debe hacer `git fetch` y `git reset --hard origin/master`.
- **Regla:** los commits del proyecto van sin firma de Claude.

### 2026-12-18 — Login con fotos de MYV, botones con movimiento
- **Tipo:** diseño
- **Qué se hizo:**
  - Login: se quitaron el separador "Equipo MYV", la nota sobre Microsoft 365 y el texto "¿Es tu primera vez?…"; el título "Ingresar" y "Clientes: usa tu RUT o correo y tu clave." quedan centrados. El botón de Microsoft 365 aparece solo cuando está configurado.
  - Panel izquierdo del login con 3 fotos de proyectos publicadas en myvgestion.cl (`public/brand/login-1..3.webp`, optimizadas a ~50–80 KB) que cambian suavemente cada 8 s bajo el degradado de la marca; entrada escalonada del texto y del formulario.
  - Botones de toda la plataforma: se elevan con sombra al pasar el mouse y se hunden al hacer clic; el botón "Ingresar" tiene una flecha que avanza. Se respeta "reducir movimiento" del sistema.
- **Despliegue:** con la implementación automática activa, el push de `4dc20d3` se desplegó solo en el VPS (`/activar/...` responde 200 y un token inventado 410).

### 2026-12-18 — Link de activación para el cliente (correo de bienvenida) y despliegue en el VPS
- **Tipo:** feature / seguridad / despliegue
- **Despliegue:** se hizo Deploy en EasyPanel (`9ebe6ad`, build OK 01:48 UTC) y se activó la **implementación automática** del servicio `app` (fuente GitHub `master`, ruta `/apps/web`). Producción ya muestra "M&V Gestión Inteligente"; las 15 migraciones estaban aplicadas.
- **Link para el cliente (maqueta 02 y 04):**
  - Al crear un cliente se le envía el correo de bienvenida con su **link personal** (`/activar/<token>`, vence en 72 horas): video "Así funciona tu crédito" y botón "Agendar mi reunión" si están configurados en Configuración → "Correo de bienvenida al cliente"; si no, el botón es "Activar mi cuenta".
  - La activación tiene 3 pasos: confirma tus datos, crea tu clave (mínimo 10 caracteres, una mayúscula y un número, con barra de seguridad, y preferencia de avisos: todos o solo lo importante) y acepta el uso de tus datos (Ley 19.628). Al terminar queda con la sesión iniciada y pasa a completar su Estado de Situación.
  - En la base solo queda el hash del token; el link se borra al usarse y no aparece en el registro de correos.
  - Ficha del cliente: aviso "Portal activado / sin activar", botón "Enviar link de activación" (o "Reenviar", o "Enviar link para nueva clave" si olvidó la clave) y el link para copiar, por si el correo no está configurado o se quiere mandar por WhatsApp.
  - **Seguridad:** antes la clave inicial eran los últimos 6 dígitos del RUT (fácil de adivinar) y se mandaba en el correo. Ahora los clientes nuevos parten con una clave aleatoria que nadie conoce. Los clientes ya creados conservan su clave actual.
  - Registro de accesos: "Activó su cuenta" y "Envió link de activación".
- **Fix `start.sh`:** se quitó la "verificación" que consultaba la tabla `projects` (no existe) y, si fallaba, vaciaba `_prisma_migrations`. Con Prisma 7 siempre fallaba sin efecto (`db execute --schema` ya no existe), pero de llegar a funcionar habría borrado el historial de migraciones de producción.
- **Migración:** `20261218000000_activacion_cliente` (columnas nuevas en `User` y `Settings`, idempotente; los que ya ingresaron quedan como activados).
- **Verificación local:** `tsc` y lint de `src` sin errores; `next build` OK; prueba de punta a punta: crear cliente, link, token inventado (410), clave débil (400), sin consentimiento (400), activar (200 con sesión), link reutilizado (410), ingreso con la clave nueva (200) y con la antigua de 6 dígitos (401).
- **Commits:** sin línea de firma de Claude (pedido del usuario).

### 2026-12-17 — Diseño de la plataforma igual a la maqueta de la propuesta (identidad M&V)
- **Tipo:** feature (diseño) / fix / incidente
- **Incidente:** el VPS (`appmyv-app.0xr8dd.easypanel.host`) seguía con la versión de junio (`6285602`): EasyPanel no volvió a desplegar después de los push de la fase 1, aunque GitHub Actions publicó las imágenes. Se nota porque `/api/public/settings` responde "No autorizado". Hay que hacer **Deploy** en EasyPanel y activar "Auto Deploy on Push".
- **Qué se hizo:** la app toma el diseño de `documentos/maqueta` (resumen y PDF 2 de la propuesta):
  - Identidad: logo M&V (de myvgestion.cl, en `public/brand/`), azul marino `#192D50`, azul `#0B55A0`, fondo `#F4F6FA`, DM Sans en títulos y Open Sans en el texto, botones redondeados en mayúsculas, línea azul bajo el título, pestañas con subrayado, chips de estado sin punto, tablas sin mayúsculas. Casi todo con estilos globales (`globals.css`, clases `app-main` / `portal-main`, `btn-brand`, `btn-outline`), así que aplica a todas las pantallas.
  - **Login** (pantalla 01): dos columnas, marca a la izquierda, "Ingresar" con RUT o correo, clave, botón Microsoft 365 cuando está configurado.
  - **Backoffice:** menú lateral azul marino "Gestión Hipotecaria · Backoffice" con el usuario abajo; barra superior con ruta, buscador de clientes (RUT, nombre o correo) y avisos; pantallas a todo el ancho.
  - **Panel del administrador** (pantalla 13): indicadores (operaciones activas, clientes con portal activo, usuarios internos, documentos por revisar, correos de hoy), carga por usuario con atrasos, estado de integraciones (Microsoft 365, correo, UF diaria), pendientes de administración y últimos accesos. Los perfiles sin administración ven sus indicadores. Corrección: "Unidades por estado" contaba todas las unidades aunque el asesor solo ve las suyas.
  - **Ficha del cliente** (pantalla 15): cabecera con iniciales, "Cliente desde", datos, acciones y fila de indicadores (departamentos, documentos aprobados, por revisar, observados, reserva).
  - **Portal del cliente** (pantallas 05 y 07): barra "Portal del cliente" con línea azul; "Mis operaciones" con línea de avance por departamento (pasos hechos, actual y siguientes), próximo paso, fecha y % de avance, y aviso de documentos por corregir; "Mis documentos" en tabla (estado, detalle, cómo obtenerlo) con panel lateral de la guía o video y carga del archivo.
  - Correos con cabecera azul marino; nombre por defecto de la plataforma "M&V Gestión Inteligente" (migración `20261217000000_identidad_myv`, solo si seguía el valor de fábrica).
  - Fix: el proxy bloqueaba las imágenes de `public/` sin sesión (se agregó `/brand/` a las rutas públicas).
- **Pendiente de la maqueta (son funciones de las fases 2 y 3):** pipeline, tareas, agenda, resumen de reunión, verificación con IA, solicitud a entidades, aprobación, entrega, reportes y auditoría; se hacen con este mismo diseño. "¿Olvidaste tu clave?" solo indica pedirla al asesor (no hay recuperación por correo).
- **Verificación:** `tsc` sin errores; lint de `src` sin errores (los 3 errores son los `require` de `prisma/seed.js` y `create-tables.js`, que ya estaban); `next build` OK; 15 migraciones sobre PGlite; capturas de login, panel, ficha del cliente, equipo, evaluador, reservas, perfiles, portal, documentos y Estado de Situación comparadas con la maqueta.
- **Pruebas locales:** PGlite con `--max-connections=20` evita el error "Server has closed the connection" al mezclar páginas y API. En Windows `next dev` devolvió 404 en todas las rutas API; usar `next build` + `next start`.

### 2026-12-17 — Avance de la fase 1 según el PDF de fases y entregables
- **Tipo:** docs / estado
- **Qué se hizo:** se comparó el alcance de la fase 1 de `documentos/Fases y Entregables Plataforma MYV.pdf` con lo desarrollado. Estimación: **~85 % de la fase completa** (**~97 % del desarrollo**). Las 11 funciones de "Incluye" están programadas y en producción. Lo que falta: configurar el ingreso con Microsoft en el tenant de MYV, ajustar la pre-reserva cuando llegue el formato de MYV, operar con datos reales, grabar los videos V02–V04, dar la capacitación grabada de 1 hora y obtener la aprobación de José. Se adelantó el evaluador de crédito, que el PDF asigna a la fase 2.
- **Commit(s):** — (sin cambios de código)

### 2026-12-14 — Evaluador de crédito con las reglas del evaluador hipotecario HTML
- **Tipo:** feature
- **Qué se hizo:** `/admin/evaluador` incorpora las reglas de `documentos/evaluador-hipotecario.html` manteniendo la fórmula de la planilla de MYV: tres topes de carga hipotecaria (25 % bancos conservadores, 30 % estándar, 33 % tope del mercado) con APTO / NO APTO y renta que falta; dividendos vigentes de otras propiedades; endeudamiento global 50 % con deudas de consumo (si exige más renta, manda el global); DICOM (vigente = no es sujeto de crédito; en el complemento, su renta y deudas no se consideran; aclaradas = alerta); edad + plazo ≤ 80 con plazo máximo (alerta amarilla a menos de 5 años); antigüedad laboral (dependiente 1 año, independiente/socio 2 años de boletas o balances) y bancarización < 12 meses; complemento de rentas con su propio perfil; destino Vivir/Invertir con arriendo, desembolso mensual y rentabilidad bruta; pie con bono pie, contado/upfront, cuotas y cuotón (al inicio/al final), ahorro vs contado y costo mensual mientras paga el pie; notas de la reunión; reporte imprimible con tablas (datos, complemento, operación, escenarios, alertas, notas). El modo "cuánto puede comprar con su renta" calcula el precio máximo por tope considerando consumo y dividendos vigentes. Los montos aceptan puntos de miles. Precarga desde el Estado de Situación: renta, edad, tipo de trabajador, profesional, antigüedades, consumo e hipotecarios por titular y codeudor (el codeudor se carga como complemento; los arriendos pagados no cuentan como deuda); DICOM se indica a mano. Nuevos parámetros por defecto editables por el admin: topes, endeudamiento global y edad límite (se quitó "capacidad", reemplazada por los topes). Guía de capacitación del evaluador actualizada.
- **Verificación:** con seguros 0,8 UF reproduce exacto `prueba.pdf` (dividendo $526.682; rentas $2.106.728 / $1.755.606 / $1.596.006; carga 21,1 %); con 0,7 UF sigue cuadrando con los ejemplos de la planilla ($939.692 y $892.022) y el pie de "Hoja1" (contado 78,6 UF, cuota 5,7312 UF); cálculo inverso consistente (precio máximo = 3.000 UF con la renta mínima del tope 25 %). Prueba en navegador con un cliente con codeudor: precarga, escenarios y alertas de antigüedad y edad correctos. tsc, lint y build sin errores.
- **Archivos:** `apps/web/src/lib/calculator.ts`, `apps/web/src/app/admin/evaluador/page.tsx`, `apps/web/src/app/api/evaluador/route.ts`, `apps/web/src/lib/estado-situacion.ts` (`perfilEvaluador`), `apps/web/src/lib/training-guides.ts`
- **Commits:** `297a486`
- **Pendiente:** MYV debe definir los seguros (0,7 UF de la planilla, valor actual por defecto, o 0,8 UF del HTML); se cambia en Parámetros y "Guardar como valores por defecto".

### 2026-12-14 — Verificación de `documentos/prueba.pdf` y `documentos/evaluador-hipotecario.html`
- **Tipo:** docs / verificación
- **Qué se hizo:** se recalcularon de forma independiente las cifras del reporte `prueba.pdf` (Carlos Pérez: UF 3.000, 90 %, 3,7 %, 30 años, UF $40.100, renta $2.500.000): crédito UF 2.700, dividendo UF 13,13 = $526.682, rentas mínimas $2.106.728 / $1.755.606 / $1.596.006 (topes 25/30/33 %), carga 21,1 %, edad al término 60. **Todas correctas.** El evaluador HTML usa la misma fórmula de la planilla de MYV (tasa mensual equivalente) y suma topes 25/30/33 %, endeudamiento global 50 %, DICOM, edad + plazo ≤ 80, antigüedad, complemento de rentas, inversión con arriendo, pie en cuotas con cuotón y notas.
- **Observaciones:** (1) seguros 0,8 UF fijos vs 0,7 UF en la planilla y en `/admin/evaluador` (≈ $4.000 de diferencia en el dividendo): MYV debe definir cuál; (2) el PDF no tiene las filas "Perfil laboral", "Situación DICOM", "Destino" ni "Pie requerido" que el HTML actual siempre imprime: se generó con una versión anterior; (3) "3.70 %" y "21.1 %" usan punto decimal; (4) los campos numéricos no aceptan montos escritos con puntos de miles; (5) no tiene el cálculo inverso por renta ni bono pie/upfront de la planilla, que sí tiene `/admin/evaluador`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-14 — Fase 1 (4/n): plantillas de solicitud de documentos y de reserva a la inmobiliaria
- **Tipo:** feature
- **Qué se hizo:** revisión del alcance de la fase 1 del PDF 4 punto por punto; se cerraron los dos huecos de código:
  - **Solicitud de documentos** como plantilla editable (`SOLICITUD_DOCUMENTOS`), con `{{lista_documentos}}` que inserta la lista con el link a la guía o video de cada documento. La usan la solicitud individual y la de requisitos por fase (si se borrara la plantilla, se usa el texto anterior).
  - **Reserva por correo a la inmobiliaria** (vía "correo a la inmobiliaria con plantilla"): botón en el detalle de la reserva, plantilla `RESERVA_INMOBILIARIA` con datos del cliente, unidad, estacionamiento, bodega, precio y transferencia. Campo nuevo "Correo para reservas" en la inmobiliaria (se guarda solo la primera vez). Queda en el historial de correos del cliente.
  - Notificaciones: las plantillas del sistema muestran para qué sirven y sus variables, y no se pueden eliminar (también bloqueado en la API).
  - `sendTemplateEmail` acepta variables HTML armadas por el sistema; se insertan con un marcador que los datos del cliente no pueden producir (probado con un nombre que contiene `{{lista_documentos}}`).
  - Migración `20261214000001_plantillas_solicitud_y_reserva` (idempotente).
- **Archivos clave:** `src/lib/email.ts`, `src/lib/reservas.ts`, `src/lib/template-vars.ts`, `src/app/api/reservas/[id]/route.ts`, `src/app/admin/reservas/[id]/page.tsx`, `src/app/admin/inmobiliarias/page.tsx`, `src/app/admin/notificaciones/page.tsx`, `src/app/api/email-templates/[id]/route.ts`.
- **Verificación:** `tsc`, `next build`, lint 0 errores; 14 migraciones sobre base vacía y la nueva reaplicada; prueba de humo de ambos correos (contenido en el historial), validación del correo de la inmobiliaria y bloqueo del borrado de plantillas del sistema.
- **Commit(s):** `2de89d3`.

### 2026-12-13 — Fase 1 (3/n): evaluador de crédito, capacitación por perfil y lint en cero
- **Tipo:** feature / fix
- **Qué se hizo:**
  - **Evaluador de crédito** (`/admin/evaluador`, permiso `calculator.use`: asesor, gerente de ventas, crédito, operador y admin). Replica la planilla de MYV `3 - UF que peuden aprobar.xlsx` (se leyeron sus fórmulas): dividendo = (crédito × i / (1 − (1+i)^−n) + 0,7 UF de seguros) × UF, con i = (1 + tasa)^(1/12) − 1; renta mínima = dividendo / capacidad. Cuadra exacto con los 3 ejemplos de la planilla y con el reparto del pie de "Hoja1" (bono pie, upfront y 48 cuotas). Dos modos: **por precio** (crédito, dividendo, renta mínima, pie, carga sobre la renta y cuánto falta) y **por renta** (dividendo, crédito y precio máximo, descontando deudas). UF del día desde mindicador.cl (caché 1 h; si falla se ingresa a mano). Trae renta y deudas del Estado de Situación del cliente elegido (queda en el registro de accesos). El administrador guarda los parámetros por defecto (tasa, plazo, financiamiento, capacidad, seguros) en `Settings.calculatorParams`. Imprimible. El pre-análisis por entidad sigue en la fase 2.
  - **Capacitación** (`/admin/capacitacion`, todo el equipo): guía de uso escrita por perfil (`src/lib/training-guides.ts`) más los videos y documentos de la Biblioteca marcados para ese perfil (`ContentItem.trainingRoles`). Los links de YouTube y Vimeo se ven incrustados. Los archivos de capacitación van a la carpeta `capacitacion`, que los clientes no pueden abrir. El administrador puede "ver como" cada perfil.
  - **Lint:** se corrigieron los 6 errores que venían de antes (`require` en clientes y `setState` síncrono en clientes, documentos, inmobiliarias y notificaciones). Quedan 0 errores y 8 avisos.
  - Migración `20261214000000_evaluador_y_capacitacion` (idempotente).
- **Archivos clave:** `src/lib/calculator.ts`, `src/app/api/evaluador/`, `src/app/admin/evaluador/`, `src/lib/training-guides.ts`, `src/app/api/capacitacion/`, `src/app/admin/capacitacion/`, `src/app/admin/biblioteca/page.tsx`, `src/lib/content-input.ts`, `prisma/schema.prisma`.
- **Verificación:** `tsc`, `next build` y lint (0 errores). Las 13 migraciones se aplicaron sobre una base vacía y la nueva se reaplicó sin error. Prueba de humo: parámetros (lectura, guardado parcial y límites), UF desde mindicador, renta y deudas desde el Estado de Situación, asesor sin acceso a clientes ajenos ni a cambiar parámetros, Marketing sin evaluador, contenido de capacitación por perfil y su archivo bloqueado para clientes (404), páginas 200.
- **Commit(s):** `200a668`.

### 2026-12-13 — Fase 1 (2/n): Estado de Situación, reservas, ventas, biblioteca, requisitos, correos, accesos y Microsoft
- **Tipo:** feature
- **Qué se hizo:** se desarrolló el resto de la fase 1 sobre la base de perfiles y permisos.
  - **Modelo de datos** (migraciones `20261213000001_fase1_crm_ventas` y `20261213000002_fase1_datos_iniciales`, idempotentes): tipo de entrega (inmediata/futura) por proyecto y unidad, comuna, ficha comercial de la unidad (modelo, tipología, orientación, m², precios UF), perfil del comprador del cliente, `EstadoSituacion` + historial de cambios, `Reserva`, `Venta`, `RequirementTemplate`, `ContentItem` + versiones, `EmailLog` y `AccessLog`. Datos iniciales: 38 contenidos (V01–V15, G01–G23, sin archivo), 51 requisitos de 1.ª y 2.ª fase según los procedimientos de MYV y 4 plantillas de correo (procedimiento de reserva inmediata/futura, aviso de pre-reserva y link del Estado de Situación).
  - **Estado de Situación web** (formato v1.3): se llena desde la ficha del cliente, desde el portal o con un link sin contraseña. Uno por RUT. Historial de cada cambio (campo, antes, después, quién). El link pide aceptar el uso de los datos.
  - **Pre-reserva → reserva → devolución** (`/admin/reservas`): formulario con los campos del formato de pre-reserva. Crea la unidad, la fila de la relación de ventas y la reserva; pide los requisitos de 1.ª fase y avisa a la jefatura de ventas y a los correos configurados. Desde el detalle: registrar la reserva en la inmobiliaria (vía, fechas, UF), enviar el procedimiento de reserva (pide los requisitos de 2.ª fase según tipo de entrega y perfil, e incluye los datos bancarios de Configuración), solicitar devolución con formulario, marcar devuelta, anular y reabrir. Informe de pre-reserva y formulario de devolución imprimibles (guardar como PDF).
  - **Relación de ventas** (`/admin/ventas`) y **Marketing** (`/admin/marketing`: origen de los clientes cerrados por medio y campaña, con fechas); ambos exportan a Excel (CSV con `;`).
  - **Requisitos** (`/admin/requisitos`) y **Biblioteca** (`/admin/biblioteca`): MYV edita los documentos que se piden por fase, entrega y perfil, y carga o reemplaza videos y guías (link o archivo) con historial de versiones. En la unidad, botones "Pedir requisitos 1.ª / 2.ª fase".
  - **Portal del cliente:** consentimiento de datos al primer ingreso, Estado de Situación, "Documentos de tu compra" (promesa, oferta y otros que comparte el equipo desde la ficha), guía o video junto a cada requisito y reemplazo de un documento observado.
  - **Correos:** todos quedan en `EmailLog` (enviado, fallido o sin proveedor); pestaña "Correos" en la ficha del cliente con el contenido de cada uno.
  - **Registro de accesos** (`/admin/accesos`): ingresos, ingresos fallidos, salidas, consentimientos y consultas del Estado de Situación.
  - **Ingreso con Microsoft** (Entra ID, OIDC con PKCE): botón en el login solo si están `MS_TENANT_ID`, `MS_CLIENT_ID` y `MS_CLIENT_SECRET`. Solo entra quien ya existe en Equipo con el mismo correo; la clave sigue funcionando.
  - **Seguridad:** las respuestas ya no incluyen el hash de la contraseña (crear cliente, unidades, documentos, etc.: se usa `SAFE_USER_SELECT`); `/api/uploads` valida rutas y el cliente solo abre sus propios archivos.
  - Configuración: correos del aviso de pre-reserva y datos bancarios para la reserva. Proyecto: comuna. Ficha del cliente: perfil del comprador, Estado de Situación, nueva pre-reserva, compartir promesa/oferta, estado de la reserva por unidad.
- **Archivos clave:** `prisma/schema.prisma`, `prisma/migrations/20261213000001_*`, `20261213000002_*`, `src/lib/{estado-situacion,estado-situacion-server,reservas,reservas-fields,requirements,catalogs,email,access-log,microsoft,safe-user}.ts`, `src/app/admin/{reservas,ventas,marketing,biblioteca,requisitos,accesos}/`, `src/app/admin/clientes/[id]/estado-situacion/`, `src/app/estado-situacion/[token]/`, `src/app/portal/estado-situacion/`, `src/components/{estado,reservas}/`, `src/components/ui/kit.tsx`, `src/app/api/{reservas,ventas,marketing,requisitos,contenidos,access-logs,portal,public/estado-situacion,auth/microsoft}/`.
- **Verificación:** `tsc`, `next build` y `prisma validate` OK. Las 12 migraciones se aplicaron sobre una base vacía (PGlite) y las 3 nuevas se reaplicaron sin error. Prueba de humo con la app compilada: login, cliente, pre-reserva (3 requisitos de 1.ª fase), procedimiento (16 de 2.ª fase), reservar, devolución, ventas/CSV, marketing, Estado de Situación y link público (exige consentimiento), historial de correos, accesos, todas las pantallas nuevas (200), asesor limitado a sus clientes y sin ventas ni permisos, y cliente sin acceso a la API interna. Lint: quedan 6 errores que ya estaban en HEAD (clientes, documentos, inmobiliarias, notificaciones).
- **Commit(s):** `b7c1656` (incluye también la entrada 1/n). Push directo a GitHub: el `origin` de esta carpeta es el clon local `F:/Proyectos/intranet-myv`, que rechaza el push porque tiene `master` en uso.
- **Notas / pendientes:** ver la sección 5.

### 2026-12-13 — Fase 1 (1/n): perfiles nuevos y permisos configurables
- **Tipo:** feature
- **Qué se hizo:** inicio del desarrollo de la fase 1.
  - Perfiles nuevos en el enum `Role`: ADMIN, OPERATOR, SALES_ADVISOR (asesor inmobiliario), SALES_MANAGER (gerente de ventas), CREDIT_MANAGER, DELIVERY y MARKETING. EXECUTIVE queda como "perfil anterior", con los mismos accesos que tenía; se cambia de perfil desde la pantalla Equipo.
  - Catálogo de 22 permisos con valores por defecto por perfil (`src/lib/permissions.ts`). Según lo pedido por el cliente: el operador tiene todo menos comisiones (y menos usuarios, configuración y permisos); el asesor ve solo a sus clientes y usa el evaluador; Marketing ve el origen de los clientes cerrados.
  - Tabla `RoleConfig`: el administrador edita la matriz en **/admin/perfiles** ("Perfiles y permisos"). Si un perfil no tiene fila, rigen los permisos por defecto ("Restablecer" borra la fila).
  - `src/lib/authz.ts`: `requireStaff(...permisos)` para las rutas API, `getStaffContext()` y `canAccessClient()`. Todas las rutas que revisaban `SUPER_ADMIN`/`CLIENT` pasan a permisos. Quien no tiene `clients.view_all` ve solo los clientes donde es el asesor asignado (`Client.executiveId`), en las listas, el detalle, los documentos, las unidades y el dashboard. Si un asesor crea un cliente, queda asignado a él.
  - El menú lateral se filtra por permisos. "Ejecutivos" pasa a "Equipo", con perfil por usuario y alta con perfil. El campo "Ejecutivo asignado" pasa a "Asesor asignado".
  - Seguridad: la API de usuarios ya no devuelve el hash de la contraseña. No se puede desactivar, cambiar de perfil ni eliminar el propio usuario. Solo un superadministrador edita a otro superadministrador.
  - Se corrigió el error de lint "componente creado durante el render" del `AdminShell`. `.gitignore` ahora ignora `node_modules/` y `.next/` también dentro de `apps/web`.
- **Archivos clave:** `prisma/schema.prisma`, `prisma/migrations/20261213000000_perfiles_y_permisos/`, `src/lib/permissions.ts`, `src/lib/authz.ts`, `src/hooks/usePermissions.ts`, `src/app/api/permissions/`, `src/app/api/auth/permissions/`, `src/app/admin/perfiles/`, `src/app/admin/ejecutivos/page.tsx`, `src/components/layout/AdminShell.tsx`, `src/proxy.ts`.
- **Verificación:** `tsc --noEmit` y `next build` OK. No hay Postgres local, así que la migración y los flujos **no se probaron contra una base de datos**.
- **Commit(s):** `b7c1656`.

### 2026-12-13 — Facturación exenta, cuenta bancaria y garantía respondidas
- **Tipo:** decisión
- **Decisión del usuario:** cada pago se cobra con **factura exenta** (sin IVA), una por cada pago de CLP 1.000.000. El usuario ya le envió al cliente la cuenta bancaria y su respuesta sobre la garantía (los términos no quedaron registrados aquí).
- **Impacto:** el PDF 4 dice "+ IVA" en las fases, la tabla de pagos y la sección 8 (Condiciones). Hay que corregirlo a montos exentos y revisar si el soporte (4 UF + IVA) también pasa a exento.
- **Commit(s):** — (sin cambios de código)

### 2026-12-13 — Respuesta del cliente al PDF 4 (perfiles, fases 1–2 y pagos)
- **Tipo:** decisión (del cliente) / docs
- **Qué se recibió:** comentarios de MYV sobre el PDF 4. Revisó perfiles, fases y pagos; **no** revisó videos y guías, lo que necesita MYV, condiciones ni la Gantt. Puede volver a revisar el **miércoles 16-12 en la tarde** y pide avanzar rápido.
- **Perfiles:** asesor inmobiliario con acceso a la calculadora/evaluador de crédito; **operador** a cargo de todo el CRM (valida, edita y avanza pasos; ve todo menos comisiones); cliente ve el estado de su gestión y además su **promesa, oferta** y los datos que se le carguen; **nuevo perfil Marketing** (origen de cada cliente cerrado: campaña, propio, referido, con fechas); **permisos de acceso configurables** por el administrador.
- **Fase 1:** ingreso con Microsoft en duda: en Bitrix no les dieron permisos de administrador del tenant (esperan respuesta de Greibeth); preguntan si es compatible. Preguntan si la capacitación es 1 hora por perfil.
- **Fase 2:** calculadora como un ejemplo que adjuntaron (no llegó a este repo); **pre-análisis por entidad** según la política de cada una y los bancos donde el cliente tiene cuentas (el dato lo carga el operador o el cliente); capacitación para operador y administrador, quizás más de 1 hora.
- **Pagos:** preguntan si el anticipo es con factura (si es así, una factura por cada pago de 1.000.000) y piden la cuenta bancaria; preguntan cuánta garantía hay para ajustes de implementación y desarrollo.
- **Pendiente del usuario:** decidir factura, cuenta, garantía, capacitaciones y si los agregados cambian el precio; pedir el ejemplo de calculadora.
- **Commit(s):** — (sin cambios de código)

### 2026-12-11 — Títulos que no quedan al final de página en el PDF 4
- **Tipo:** docs
- **Qué se hizo:** el título de la Fase 2 quedaba solo al final de la pág. 3; ahora empieza en la pág. 4. Regla general en `fases.html`: los títulos (h2, h3) y la línea Plazo/Pago no se separan del contenido que sigue (si no cabe, pasan a la página siguiente) + orphans/widows en párrafos. Interlineado de la Fase 2 algo más ajustado para que entre completa en una página. Sigue en 11 págs.
- **Commit(s):** — (sin cambios de código)

### 2026-12-11 — Se quitan las cifras del resumen del PDF 4
- **Tipo:** docs
- **Qué se hizo:** en `documentos/4 Fases y Entregables Plataforma MYV.pdf` se quitó el bloque de cifras al inicio de "1. Resumen" (CLP 3.000.000, 3 × CLP 1.000.000, ≈ 3 meses, 4 UF + IVA). Los montos siguen en las fases, en la tabla de pagos y en la sección 8 (Condiciones). Sigue en 11 págs.
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Condiciones del proyecto y WhatsApp automático
- **Tipo:** decisión / docs
- **Decisiones del usuario:** pagos CLP 1.000.000 + impuestos; el código y el proyecto son **propiedad del cliente**; aceptación por correo y el proyecto parte con el primer pago; MYV paga los servidores desde la fase 2; WhatsApp con **botón** (WhatsApp del asesor con sesión iniciada) **o envío automático** desde el WhatsApp de atención al cliente de MYV; ~10 usuarios del equipo; soporte con **respuesta o solución en 6 a 12 horas**.
- **Qué se hizo:** PDF 4 (11 págs.): nueva sección **8. Condiciones** (montos netos + IVA, aceptación e inicio, aprobación de José, propiedad de MYV con entrega de código, accesos y documentación, servidores, usuarios, soporte con tiempo de respuesta); la Gantt pasa a ser la sección 9; aprobación en F2 con las dos formas de WhatsApp; se quitó "WhatsApp por API" de fuera de alcance; costo mensual "envío automático por WhatsApp (Meta cobra por mensaje)"; en la sección 7, fila "WhatsApp de atención" (número registrado en WhatsApp Business de Meta y plantilla aprobada; mientras tanto funciona el botón).
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Lista completa de videos y guías con responsable en el PDF 4
- **Tipo:** docs
- **Qué se hizo:** en la sección 6 del PDF 4 se reemplazó la tabla corta (V02–V06) por la lista completa de 38 contenidos del PDF 3, agrupada como allí (generales, todos los perfiles, empleado, independiente, dueño de empresa, rentista, propiedad y codeudor), con columnas código, contenido, tipo, responsable y entrega: **OnData 5** (V02–V04 fase 1, V05–V06 fase 2) y **MYV 33** (V01, G01, V07–V15, G02–G23, "cuando MYV lo tenga"). PDF 4 queda en 10 págs. Script `lista_videos.py` (scratchpad).
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Puntos abiertos resueltos e incorporados al PDF 4
- **Tipo:** decisión / docs
- **Decisiones del usuario:**
  1. El "canva final" es el tablero para ver el proceso de los clientes, como en la maqueta de la propuesta.
  2. Existe un formato de pre-reserva de departamento (MYV debe enviarlo).
  3. Greibeth es el gerente de ventas (encargado del equipo de ventas) → nuevo perfil "Gerente de ventas".
  4. Las reglas de comisión se definen durante el desarrollo (reunión de trabajo en F3).
  5. José aprueba cada fase.
  6. El proyecto comienza con el pago 1 (S1 = semana del pago).
  7. El soporte incluye correcciones y desarrollos adicionales.
  8. Tras los 3 meses, el soporte sigue al mismo valor si el cliente quiere; si no, los adicionales se cobran aparte.
  9. F1 se desarrolla en servidores de OnData; con la entrega de F2 se instala en los servidores de MYV.
- **Qué se hizo:** PDF 4 actualizado (9 págs.): perfil Gerente de ventas, pre-reserva con aviso a ventas y gerente de ventas, "Tablero de procesos (canvas)" en F3, comisiones definidas con MYV, pagos "aprobada por José", inicio con el pago 1, soporte con alcance y continuidad, instalación en servidores de MYV en F2 (nueva fila "Servidores" en la sección 7), Gantt con filas "Contratar servidores" (MYV, S6), "Instalación en los servidores de MYV" (S8) y "Definición de reglas de comisión" (Ambos, S9).
- **Supuesto propio (por confirmar):** desde la instalación en F2 los costos mensuales de servidor los paga MYV.
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Videos del portal V02–V06 pasan a OnData
- **Tipo:** decisión / docs
- **Decisión del usuario:** OnData hace los videos tutoriales del portal V02–V06 (los "generales" que pidió el cliente, salvo V01). MYV hace V01, la guía de preguntas frecuentes (G01) y todos los videos y guías por documento. Ajusta la decisión "OnData no produce contenido".
- **Qué se hizo:** en el PDF 4: entregables de F1 (V02, V03, V04) y F2 (V05, V06); sección 6 con tabla de videos de OnData (regraba si cambia una pantalla) y lista del contenido de MYV; fila de la sección 7 ajustada; dos filas nuevas en la Gantt (S4 y S8); Fase 3 empieza en página nueva. Sigue en 8 págs.
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Carta Gantt con tareas y responsables
- **Tipo:** docs
- **Qué se hizo:** nueva sección 8 en `documentos/4 Fases y Entregables…pdf` (ahora 8 págs.): carta Gantt en página horizontal, S1–S12 + "Meses 4–6" (soporte), 31 tareas agrupadas en Inicio, Fase 1, Fase 2, Fase 3 y continuas, con responsable OnData, MYV o Ambos (colores). Revisión semanal de avance; aprobaciones y pagos en S4/S8/S12 (pago 1 al inicio); tareas de MYV marcadas como no bloqueantes. Generada con `gantt.py` (scratchpad, fuera del repo).
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Las fases avanzan aunque MYV no entregue el contenido
- **Tipo:** decisión / docs
- **Decisión del usuario:** el desarrollo de las fases no depende de que MYV entregue videos, guías y documentos.
- **Qué se hizo:** en el PDF 4 se quitó el bloque "Proceso completo…" del resumen; en la sección 5 se reemplazó "los plazos corren desde que MYV entrega…" por que el contenido no condiciona las fases; en la sección 6, punto "El contenido no frena el proyecto"; en la sección 7, aclaración de que nada de la lista detiene las fases (listas y parámetros con valores de ejemplo) salvo el formato de pre-reserva, las reglas de comisión y los archivos a migrar, que se necesitan para terminar esas funciones.
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Videos, guías y documentos los hace y carga MYV: plataforma autosustentable
- **Tipo:** decisión / docs
- **Decisión del usuario:** MYV elabora todos los videos, guías y documentos y los ingresa al flujo; OnData no produce contenido. La plataforma debe ser autosustentable para que MYV los actualice. Reemplaza "videos generales los hace OnData" y "guías con capturas las hace OnData".
- **Qué se hizo:** en `documentos/4 Fases y Entregables…pdf` (ahora 7 págs.): sección 6 reescrita como "plataforma autosustentable" (biblioteca de contenidos, asociación a documento/etapa/correo, reemplazo con versiones, configuración editable por el administrador, documento sin guía no bloquea el flujo); la biblioteca entra en la fase 1; se quitaron los guiones y videos generales de los entregables de F1 y F3; nueva fila en "Lo que necesitamos de MYV".
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Alcance ampliado (CRM ventas + crédito) y documento de fases y entregables
- **Tipo:** decisión / docs
- **Decisión del usuario:** se acepta el alcance ampliado del cliente por **CLP 3.000.000 + IVA**, en **3 pagos de CLP 1.000.000 + IVA** (uno por fase); soporte **4 UF + IVA por 3 meses** desde la entrega final. Reemplaza el 50/30/20 y las 4,5 UF del 09-12. Comisiones y migración pasan a estar dentro del alcance; vuelve el perfil Operador.
- **Qué se hizo:** nuevo `documentos/4 Fases y Entregables Plataforma MYV.pdf` (6 págs., identidad OnData): F1 Base, ventas y reserva (sem. 1–4, pago al inicio); F2 Gestión del crédito (sem. 5–8, pago contra entrega aprobada); F3 Escrituración, entrega, posfirma CBR, comisiones, informes y migración (sem. 9–12, pago contra entrega aprobada). Incluye perfiles (7), qué se entrega en cada fase, costos mensuales, fuera de alcance, videos/guías (guías por documento con capturas las hace OnData) y tabla de lo que se necesita de MYV con fecha por fase. Fuente: `fases.html` en el scratchpad de la sesión (fuera del repo).
- **Supuestos propios (por confirmar con el usuario):** cuándo se paga cada cuota (inicio / entrega F2 / entrega F3); plazo ≈ 3 meses; guías por documento hechas por OnData con capturas.
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Comentarios del cliente a la propuesta + documentos entregados por JJ
- **Tipo:** decisión (del cliente) / docs
- **Qué se recibió:** comentarios escritos de MYV y la carpeta `documentos/Documentos Entregados por JJ/` (Estado de Situación v1.3, formularios de solicitud por entidad: BCI, BCH, BICE, Consorcio, Evoluciona, Coopeuch, Metlife, 4Life, Renta Nacional; tabla "UF que pueden aprobar"; procedimientos de reserva entrega inmediata y futura; formato de devolución de reserva; `Libro2.xlsx` = **Relación de Ventas**; Requisitos v1.5 en docx).
- **Propuesta del cliente:** soporte **4 UF + IVA por 3 meses**; **3 pagos de CLP 1.000.000** (uno por fase).
- **Alcance que pide el cliente (más amplio que la propuesta actual):** CRM de **ventas + crédito hipotecario**; verificaciones CMF, cédula, AFP, SII (apostilla de títulos venezolanos dudosa); flujo: asesor inmobiliario crea al cliente → informe **pre-reserva** (requisitos fase 1, aviso a ventas y a Greibeth; puede ser link o usuario del cliente) → Aledna (operador) reserva el depto. en el CRM o por correo de la inmobiliaria → gestión de crédito (distinta en entrega inmediata y futura; carga de información en fase 1 y fase 2 de la reserva) → escrituración → entrega → posfirma hasta el CBR; **comisiones** por ejecutivo desde la relación de ventas; **migración** de operaciones actuales y relaciones de ventas anteriores; canvas final de la etapa de ventas; informes ejecutivos y operativos (estado de operaciones por fase, relación de ventas y sus resultados).
- **Choca con decisiones previas:** el 06-12 se decidió sin comisiones; vuelve el rol "Operador" (eliminado el 09-12); soporte 4,5 UF → 4 UF; pagos 50/30/20 → 3 × 1 M.
- **El cliente pide:** que se diseñen las fases con todo lo de la reunión grabada y estos comentarios, sin suponer; precisar bancos/mutuarias con ejecutivos y parámetros, motivos de reunión, tipos de entrega y regalos; los videos generales los hace el desarrollador y los demás deben venir con guion exacto.
- **Commit(s):** — (sin cambios de código)

### 2026-12-10 — Transcripción del audio de la reunión con José (crédito hipotecario)
- **Tipo:** docs
- **Qué se hizo:** se transcribió `documentos/audio1953634533.m4a` (29 min) con Whisper local (modelo small) → `documentos/audio1953634533_transcripcion.txt`. Es la reunión de levantamiento con José, encargado de crédito hipotecario de MYV: flujo completo (solicitud de crédito → envío a entidades → aprobación → formalización → firma → entrega), alcances y precio. La mayoría ya estaba en la entrada "Cambios acordados en la reunión" del 09-12.
- **Puntos del audio que no aparecen explícitos en los documentos:** orden de aprobación por departamento (cada propiedad con sus entidades "pintadas", de la más alta a la más baja; al rechazo se pasa a la siguiente); al rechazo, el cliente no ve el detalle (solo estados generales); recordatorio a los 7 días de seguimiento con opción automática, manual, posponer o reprogramar; correo plantilla de revisión del borrador; correo el día de la firma (dirección de la notaría, contactos, montos a pagar); link al blog/video "qué viene después de la aprobación"; Estado de Situación y calculadora accesibles por link, independientes del flujo; ficha de ejecutivo bancario con teléfono público/privado; consentimiento de la ley de datos personales; hosting inicial en VPS del desarrollador con migración posterior a servidores de MYV.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Soporte mínimo 3 meses tras entregar todas las fases
- **Tipo:** decisión / docs
- **Qué se hizo:** decisión del usuario: el soporte (4,5 UF + IVA al mes) se contrata por un **mínimo de 3 meses** y comienza cuando el proyecto se entrega con **todas sus fases**; después sigue mes a mes. Se actualizó en el PDF 0 (recuadro de cifras y tabla de requerimientos), en el PDF 1 (recuadro, tabla de soporte y nota de precios) y en el Bosquejo (nota de precios).
- **Archivos:** `documentos/0 Resumen…pdf`, `documentos/1 Detalle…pdf`, Claude Doc Bosquejo.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Objetivos completos en el resumen y el detalle
- **Tipo:** docs
- **Qué se hizo:** a pedido del usuario, la sección Objetivos del resumen (PDF 0) pasó de 6 a 19 objetivos en tres grupos: para el cliente (6), para la operación (7) y para la gestión (6). Incluye la agenda con Teams y la verificación con IA y conexiones externas. Se agregó la misma sección al PDF 1, en "Situación actual". Los objetivos están en un solo archivo, `objetivos.py`, que usan los dos documentos. El resumen sigue en 4 páginas.
- **Archivos:** `documentos/0 Resumen…pdf`, `documentos/1 Detalle…pdf`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Verificación de documentos con IA y conexiones externas
- **Tipo:** decisión / docs
- **Qué se hizo:** aclaración del usuario: la verificación de los documentos que ingresa el cliente puede hacerse con IA o con la plataforma, por lo que puede usar **tokens de IA y conexiones externas** (ej. código verificador de la AFP, SII, Registro Civil). Se actualizó en los PDF 0, 1 y 2 y en el Bosquejo: descripción de la función, etapa 5 del proceso, proceso P3 y la línea de costo mensual, que ahora es "tokens de IA y conexiones externas (variable según volumen), USD 10–20". Nota agregada: si una conexión externa tiene costo propio, se informa antes de activarla.
- **Pendiente:** definir qué emisores permiten validación externa y su costo; afinar la estimación de tokens con el volumen real de documentos.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Punto clave: agenda con Teams
- **Tipo:** decisión / docs
- **Qué se hizo:** decisión del usuario, marcada como punto importante: el cliente agenda según la disponibilidad del asesor hipotecario (gestor de crédito); al confirmar se **bloquea su calendario principal**, se crea la **reunión de Microsoft Teams**, se **notifica a los asesores de venta asignados** y el **cliente recibe la confirmación por correo**. Se agregó como función destacada en el PDF 1, en el proceso P1 del PDF 2, como recuadro en la página 1 del resumen y en el Bosquejo. La integración con el calendario de Outlook y Teams pasa a la **fase 1**; la fase 3 queda con correo Microsoft 365 (envío y respuestas), recordatorios, UF y reportes.
- **Archivos:** `documentos/0 Resumen…pdf`, `documentos/1 Detalle…pdf`, `documentos/2 Procesos y Maqueta…pdf`, Claude Doc Bosquejo.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Resumen para el cliente ampliado (4 páginas)
- **Tipo:** docs
- **Qué se hizo:** a pedido del usuario se agregó al resumen: objetivos (6), requerimientos (técnicos mensuales y lo que MYV debe entregar para comenzar), videos y guías para el cliente agrupados por tema y las 27 pantallas en miniatura con su nombre. La página 1 no cambia. Miniaturas en JPEG para que el PDF pese 1,9 MB.
- **Archivos:** `documentos/0 Resumen Plataforma Gestion Hipotecaria MYV.pdf`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Resumen de 1 página para el cliente + Bosquejo con cifras nuevas
- **Tipo:** docs
- **Qué se hizo:**
  - Nuevo `documentos/0 Resumen Plataforma Gestion Hipotecaria MYV.pdf` (1 página, a pedido del usuario: solo lo que le interesa al cliente, texto puntual): cifras clave, qué obtiene MYV, cómo funciona (5 pasos), perfiles, fases y pagos, y lo que se necesita de MYV.
  - Claude Doc "Bosquejo funcional" (https://claude.ai/artifact/1En2MnTc8mfb968TamfF7C): las secciones "Fases y estimación referencial" y "Costo aproximado" se reemplazaron por una sola, "Fases, plazos y costo", con CLP 3.000.000 + IVA (50/30/20), 2–3 meses, USD 55–65/mes y soporte 4,5 UF + IVA. Se quitó el gráfico del plan de 16 semanas. El resto del Bosquejo (roles con operador, 11 etapas antiguas) no se tocó.
- **Pendiente:** volver a exportar a PDF el Bosquejo (`documentos/Bosquejo…pdf` sigue con las cifras antiguas).
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Videos y guías solo para el cliente
- **Tipo:** decisión / docs
- **Qué se hizo:** decisión del usuario: no se hacen videos ni guías para el equipo (asesor, administrador, gestor); solo explicaciones para el cliente. El PDF 3 quedó con **15 videos y 23 guías** (se quitaron V16–V19 y G24, la sección 4 "equipo MYV"). En la maqueta, la pantalla 10 ya no menciona una guía de uso para el equipo.
- **Archivos:** `documentos/3 Videos y Guias…pdf`, `documentos/2 Procesos y Maqueta…pdf`, `documentos/maqueta/10-primer-ingreso-equipo.png`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Soporte mensual sube a 4,5 UF + IVA
- **Tipo:** decisión / docs
- **Qué se hizo:** a pedido del usuario el soporte mensual pasa de 4 UF a **4,5 UF + IVA** (≈ CLP 176.000 + IVA, UF a $ 39.105). Se actualizó el recuadro del resumen y el cuadro "Soporte" del PDF 1.
- **Archivos:** `documentos/1 Detalle Plataforma Gestion Hipotecaria MYV.pdf`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-09 — Cambios acordados en la reunión con el cliente + lista de videos y guías
- **Tipo:** docs / decisión
- **Qué se hizo:** tras la reunión con MYV se actualizaron los PDF 1 y 2 y la maqueta, y se creó el PDF 3.
  - **Perfiles:** 4 — Superadministrador (desarrollador), Administrador, Asesor (dos tipos: gestor de crédito/asesor hipotecario, cuyo calendario es la agenda principal, y asesor de venta) y Cliente. Desaparece el "Operador".
  - **Alcances nuevos:** verificación de documentos con IA (autenticidad, legibilidad, vigencia, coincidencia); motivos de reunión en lista desplegable + departamento; correos dirigidos también al asesor asignado; guía o video por cada documento; bienvenida automática al ingresar el cliente, con video y botón Agendar → página de bienvenida con disponibilidad del gestor de crédito, que avisa al asesor de venta; gestión por departamento con un Estado de Situación compartido, editable por el cliente y con historial; plantillas de solicitud a entidades enviadas al ejecutivo bancario de cada entidad con historial de envío; aviso de aprobación con imagen por correo y WhatsApp; entrega con tipo, regalos, fecha y comentario; gestor de tareas con fecha límite y recordatorio; resumen por cliente; listas de documentos por perfil editables por el admin (adicionales y reenvío); asesores y admin pueden subir o solicitar documentos y adjuntar capturas; resumen de reunión (resultados, tareas, observaciones).
  - **Decisión del usuario (precio):** **CLP 3.000.000 + IVA** el proyecto completo. Fases: F1 Núcleo y portal 50 % (CLP 1.500.000, se paga al inicio), F2 Gestión del crédito 30 % (CLP 900.000), F3 Integraciones y reportes 20 % (CLP 600.000). Plazo sigue en 2–3 meses.
  - **Supuestos propios (por confirmar con el usuario):** WhatsApp se envía con botón (sin API de WhatsApp Business, que queda como opcional); costo de IA USD 10–20/mes agregado a requerimientos (total USD 55–65/mes); los videos y guías los produce MYV.
  - **Maqueta:** 27 pantallas (antes 20). Nuevas: página de bienvenida y agenda, tareas, resumen de reunión, solicitud a entidades, aviso de aprobación, entrega, listas de documentos por perfil. Modificadas: correo de bienvenida, Estado de Situación, documentos, agendar, ficha del cliente, verificación, usuarios y perfiles, configuración, correos.
  - **PDF 3 (nuevo):** 19 videos y 24 guías: generales del cliente, por documento según el instructivo v1.5 (por perfil) y para el equipo.
- **Archivos:** `documentos/1 Detalle…pdf` (5 págs.), `documentos/2 Procesos y Maqueta…pdf`, `documentos/3 Videos y Guias Plataforma Gestion Hipotecaria MYV.pdf`, `documentos/maqueta/01..27-*.png`. Las versiones del 07-12 quedaron respaldadas fuera del repo (scratchpad de la sesión). Scripts: `maqueta.py` + `extra.py` + `extra2.py`, `docs_v4.py`, `render.py` (fuera del repo).
- **Commit(s):** — (sin cambios de código)

### 2026-12-07 — Costo: CLP 3.500.000 por todo el proyecto
- **Tipo:** decisión / docs
- **Qué se hizo:** corrección del usuario: el valor no es USD 3.500 por fase, sino **CLP 3.500.000 + IVA por el proyecto completo**, con monto porcentual por fase: F1 50 % (CLP 1.750.000), F2 30 % (CLP 1.050.000), F3 20 % (CLP 700.000). Pago por fase según su porcentaje contra entrega aprobada. Plazo (2–3 meses mínimo) y costos mensuales (USD 45 requerimientos + 4 UF soporte) sin cambios. Reemplaza la entrada "USD 3.500 por fase" anterior.
- **Archivos:** `documentos/1 Detalle Plataforma Gestion Hipotecaria MYV.pdf`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-07 — Versión breve de ambos documentos
- **Tipo:** docs
- **Qué se hizo:** a pedido del usuario se acortaron los dos PDF.
  - **Doc 1:** 15 → 4 páginas. Quedan 6 secciones: resumen, alcance y usuarios, proceso de una operación, funciones principales, fases/plazos/costo (con los cuadros "Requerimientos" y "Soporte") y puntos por validar. Se quitaron el índice, el detalle del Estado de Situación, la tabla de documentos por perfil, los parámetros de la calculadora, roles y permisos, mapa de vistas, notificaciones, vigencias, modelo de datos y requerimientos RF-01..19, y las horas estimadas.
  - **Doc 2:** 34 → 25 páginas. Los 9 procesos por carriles pasan a flujos de 4 pasos (2 páginas). Se acortó la tabla de vistas por usuario y cada pantalla lleva una leyenda de una línea. Se mantienen las 20 pantallas.
- **Archivos:** `documentos/1 Detalle…pdf`, `documentos/2 Procesos y Maqueta…pdf`. La versión larga queda solo en el script de respaldo fuera del repo.
- **Commit(s):** — (sin cambios de código)

### 2026-12-07 — Maqueta con identidad MYV y costo USD 3.500 por fase
- **Tipo:** docs / decisión
- **Qué se hizo:**
  - Las 20 pantallas de la maqueta ahora usan la identidad de myvgestion.cl: azul marino #192D50, azul #0B55A0 (colores globales del sitio), logo oficial M&V (isotipo blanco sobre fondos oscuros y a color en el portal), tipografías DM Sans (títulos) y Open Sans (texto), botones redondeados en mayúsculas y una línea azul bajo el título, como en el sitio. Se regeneró el PDF 2.
  - **Decisión del usuario:** costo **USD 3.500 + IVA por fase** (3 fases = USD 10.500 + IVA; las tareas transversales van incluidas) y plazo **mínimo de 2 a 3 meses** para el proyecto completo (F1 4–5 sem., F2 3–4 sem., F3 2–3 sem.). Se quitó la tarifa por hora en CLP. Las horas estimadas (240–320 h) y el costo mensual (≈ CLP 141.000) no cambian.
- **Archivos:** `documentos/1 Detalle…pdf`, `documentos/2 Procesos y Maqueta…pdf`, `documentos/maqueta/01..20-*.png`.
  - **Decisión del usuario (costo mensual):** soporte sube a **4 UF/mes** (≈ CLP 156.000); total mensual ≈ 4 UF + USD 25 de Supabase (≈ CLP 180.000). Servidor **VPS** USD 20/mes (2 vCPU y 4 GB RAM, Docker), agregado también como "Servidor de la aplicación" en la tabla de integraciones e infraestructura. Luego, a pedido del usuario, los costos mensuales quedaron en **dos cuadros**: "Requerimientos (infraestructura)" = VPS USD 20 + base de datos Supabase USD 25 + almacenamiento incluido → USD 45 (≈ CLP 43.000); y "Soporte" = 4 UF (≈ CLP 156.000). En el resumen el recuadro mensual dice "USD 45 + 4 UF".
- **Pendiente:** el Claude Doc y el PDF "Bosquejo…" siguen con las cifras antiguas.
- **Commit(s):** — (sin cambios de código)

### 2026-12-07 — Identidad OnData Solution en los PDF de la propuesta
- **Tipo:** docs
- **Qué se hizo:** los dos PDF (detalle y procesos/maqueta) usan la identidad de ondatasolution.com como proveedor: azul #1636B9, lima #B9CE14, azul noche #000E2B, tipografías Sora (títulos) y Nunito Sans (texto), isotipo + "OnData Solution" en portada. Portadas sin "Documento N de 2 · Versión · fecha · Bosquejo…"; quedan con etiqueta "Propuesta" y "Preparado para M&V Gestión Inteligente SpA · ondatasolution.com". Las pantallas de la maqueta siguen con la marca MYV (es la plataforma del cliente).
- **Archivos:** `documentos/1 Detalle Plataforma Gestion Hipotecaria MYV.pdf`, `documentos/2 Procesos y Maqueta Plataforma Gestion Hipotecaria MYV.pdf`.
- **Commit(s):** — (sin cambios de código)

### 2026-12-07 — Maqueta ampliada (primer ingreso y vistas por rol), horas a la mitad y costos con Supabase
- **Tipo:** docs / decisión
- **Qué se hizo:**
  - 7 pantallas nuevas (20 en total): correo de bienvenida (notificación de primer ingreso), primer ingreso del cliente (crear clave), Mi perfil del cliente, primer ingreso del equipo (Microsoft 365 + autorizar correo/calendario), inicio del gestor, panel del administrador, usuarios y roles.
  - Doc 2: proceso P9 "Primer ingreso y accesos" y tabla "Vistas por tipo de usuario" (cliente, asesor, gestor, operador, administrador).
  - **Decisión del usuario:** horas a la mitad → 240–320 h, 6–9 semanas (F1 110–145 h, F2 65–85 h, F3 30–50 h, transversal 35–40 h), CLP 3,6–8,0 M + IVA. Se agregó nota de supuestos/riesgo.
  - **Decisión del usuario:** costo mensual solo con base de datos y almacenamiento en Supabase (plan Pro ≈ USD 25, 100 GB incluidos) + soporte de 3 UF/mes desde la entrega. Sin dominio/certificado ni herramientas de IA. Total ≈ CLP 141.000/mes (precios Supabase referenciales).
- **Archivos:** `documentos/1 Detalle Plataforma Gestion Hipotecaria MYV.pdf` (15 págs.), `documentos/2 Procesos y Maqueta Plataforma Gestion Hipotecaria MYV.pdf` (34 págs.), `documentos/maqueta/01..20-*.png`.
- **Pendiente:** el Claude Doc y el PDF "Bosquejo Plataforma Gestion Hipotecaria MYV.pdf" (27 págs.) aún tienen las cifras antiguas (480–640 h).
- **Commit(s):** — (sin cambios de código)

### 2026-12-07 — Documentos separados: detalle + procesos y maqueta
- **Tipo:** docs
- **Qué se hizo:** a partir del bosquejo del 2026-12-06 se generaron dos PDF independientes:
  1. **Detalle** (14 págs., A4 vertical): resumen, alcance y actores, 11 etapas, Estado de Situación, checklist por perfil, calculadora, roles, vistas, notificaciones, vigencias, Microsoft 365, modelo de datos, RF-01 a RF-19, fases (480–640 h, 12–16 semanas), costo (CLP 7,2–16 M + IVA; operación 0,2–0,6 M/mes) y preguntas por validar.
  2. **Procesos y maqueta** (25 págs., A4 horizontal): flujo general, 8 procesos por carriles (P1 alta e invitación … P8 vigencias y alertas) y 13 pantallazos de alta fidelidad con datos ficticios (portal: ingreso, mis operaciones, Estado de Situación, documentos, agendar; backoffice: inicio, pipeline, ficha cliente, verificación, calculadora, correos, reportes, configuración).
- **Archivos:** `documentos/1 Detalle Plataforma Gestion Hipotecaria MYV.pdf`, `documentos/2 Procesos y Maqueta Plataforma Gestion Hipotecaria MYV.pdf`, `documentos/maqueta/*.png` (13 pantallas, 2880×1800).
- **Cómo se generó:** HTML/CSS propio renderizado con Edge headless (capturas y print-to-PDF); los scripts quedaron fuera del repo.
- **Commit(s):** — (sin cambios de código)

### 2026-12-06 — Bosquejo funcional de la nueva Plataforma de Gestión Hipotecaria
- **Tipo:** docs / decisión
- **Qué se hizo:** se analizaron `documentos/1 Estado de Situación MyV (Versión 1.2).xlsx` y
  `documentos/Requisitos para tramitar créditos hipotecarios (ver 1.5) 06-2024 vf.pdf` y se armó el bosquejo
  funcional para gerencia y cotización (proceso de 11 etapas con diagrama, Estado de Situación web, checklist
  documental por perfil, calculadora por entidad, roles, vistas, correos automáticos, vigencias, integraciones,
  modelo de datos, fases y estimación de 940–1.280 h).
- **Documento:** Claude Docs "Plataforma de Gestión Hipotecaria MYV — Bosquejo funcional"
  (https://claude.ai/artifact/1En2MnTc8mfb968TamfF7C).
- **Decisiones del usuario:** es una **plataforma nueva** (no extiende esta intranet); el único acceso externo es
  el cliente, que al registrarse ve el avance de todas sus operaciones; las comisiones no se registran por ahora;
  en compra externa el cliente ingresa la o las propiedades, en venta directa MYV las ingresa el asesor;
  la calculadora la usa el asesor tras verificar los datos e incluye bancos y mutuarias con parámetros
  editables por el administrador (valores exactos se levantan más adelante).
- **Ampliación:** Microsoft 365 (ingreso con cuenta corporativa, envío desde la casilla de cada asesor y registro
  de cada correo: fecha, asunto, contenido y respuestas); videollamada según la configuración de la empresa;
  requerimientos RF-01…RF-19; 8 wireframes (portal, Estado de Situación, pipeline, ficha/historial,
  verificación, calculadora, reportes, configuración).
- **Costo y plazo (ajustado):** desarrollo por una sola persona con apoyo de IA: 480–640 h, 12–16 semanas
  a jornada completa, CLP 7,2–16 M + IVA (tarifa CLP 15.000–25.000/h); operación CLP 0,2–0,6 M/mes.
  PDF exportado en `documentos/Bosquejo Plataforma Gestion Hipotecaria MYV.pdf` (27 págs.).
- **Commit(s):** — (sin cambios de código)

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
  - Ingreso de ejecutivos (nombre, email, clave); login acepta RUT o email. (`14ef81f`)
  - Portal del cliente muestra pasos con fechas de completado; seguimientos colapsables. (`ebc0eba`, `1420527`)
  - Al asignar proyecto a una unidad, estado y fecha se heredan del proyecto; "entrega inmediata" oculta la fecha
    y usa la fecha de creación. (`fb3a9ac`, `4bea925`, `8cf01d5`)
  - Confirmación con RUT del cliente para eliminar. (`b14cb52`)
  - Renombre "Proyectos" → **Unidades**; estados: Inicial / En proceso / Post Entrega / Entregado. (`fbe978b`)
  - Permisos de ejecutivo: ve todos los clientes y su detalle, sin editar/eliminar inmobiliarias ni proyectos. (`dc27530`, `64b2163`)
  - Módulo **Notificaciones predeterminadas** con editor de correo rico (Tiptap). (`4682bbf`, `6285602`)
  - Infra: migración inicial + verificación de tablas en `start.sh`; reparación de columnas faltantes. (`241c036`, `6f3850b`)

### 2026-06-22 — Recuperación de migraciones fallidas (P3009)
- **Tipo:** infra / incidente
- **Qué se hizo:** `start.sh` aplica el schema manualmente vía SQL y marca la migración como `--applied`
  en vez de reintentar el deploy. (`85d46d7`, `54adfd1`, `a3de50f`)

### 2026-06-21 — Jerarquía Inmobiliaria → Proyecto → Unidad
- **Tipo:** feature + infra
- **Qué se hizo:**
  - Modal de edición de cliente con clave visible. (`40e2980`)
  - Jerarquía Inmobiliaria → Proyecto → Unidad con pasos y notificaciones; historial de notificaciones por unidad. (`a29d453`, `3977c27`)
  - Estado de entrega en proyectos; inmobiliaria solo con nombre. (`40084d9`)
  - Infra: `prisma migrate deploy` automático al iniciar el contenedor; varios ajustes del runner Docker
    (engines, wasm, prisma global + symlink, quitar `prisma.config.ts` del runner); baseline automático P3005.
    (`cdc69a5` … `235461c`)

### 2026-06-20 — Inicio del proyecto y primer despliegue
- **Tipo:** feature + deploy
- **Qué se hizo:**
  - Proyecto base Next.js y aplicación inicial de la intranet. (`fd30198`, `ff636a3`)
  - Guía de despliegue EasyPanel y workflow GitHub Actions → ghcr.io. (`b335a87`, `280671a`)
  - App movida a `apps/web/`. (`9ec5ea3`)
  - Fixes de despliegue: schema prisma antes de `npm ci`, `seed.js` y `create-tables.js` para el contenedor,
    hash bcrypt precomputado en seed, RUT válido del super admin (11.111.111-1). (`fcc91e9` … `547c408`)
  - Auth: JWT con `jose` para Edge Runtime; cookie seteada directo en `NextResponse`;
    `middleware.ts` → `proxy.ts` con export `proxy` (convención Next 16). (`41c6b7b`, `274accf`, `bf2f79e`, `8836463`, `be7bb1e`)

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
- **Permisos:** nunca comparar `session.role` en rutas nuevas; usar `requireStaff("permiso")` de `src/lib/authz.ts` y `clientScope`/`canAccessClient` para limitar clientes. Un permiso nuevo se agrega en `PERMISSION_GROUPS` y en `DEFAULT_PERMISSIONS`.
- **Respuestas de la API:** nunca incluir `user: true` ni relaciones `User` completas; usar `select: SAFE_USER_SELECT` (`src/lib/safe-user.ts`) para no exponer el hash.
- **Pruebas locales sin Docker:** PGlite como servidor (`@electric-sql/pglite-socket`) acepta una sola conexión; levantar la app con `DATABASE_POOL_MAX=1` y no mezclar páginas SSR con llamadas API en paralelo (cada bundle abre su propio pool).
- **Sesiones:** `getSession()` valida el token y además consulta al usuario (activo, perfil vigente, `passwordChangedAt`). Toda ruta que cambie una clave debe guardar `passwordChangedAt`.
- **Tareas programadas:** se ejecutan desde `src/instrumentation.ts` (un solo contenedor); si se escala a varias réplicas, la reserva con `updateMany` evita correos duplicados.
- **Enums de Postgres:** `ALTER TYPE ... ADD VALUE` no se puede usar en la misma migración que lo agrega; los cambios de datos con el valor nuevo van en una migración aparte.

---

## 5. Pendientes / próximos pasos

- [ ] Política de privacidad: que el área legal de M&V revise `/privacidad` (razón social, canal de contacto para derechos, plazos de conservación).
- [ ] Fase 2 (hecho: tareas, recordatorios y pipeline). Sigue: agenda y resumen de reunión, entidades y ejecutivos bancarios, solicitud a entidades, aprobación, formalización (promesa, escritura, entrega), reportes, Teams y verificación con IA.
- [ ] Dominio: MYV debe crear el registro DNS de la plataforma (correo de solicitud preparado el 17-12) y luego agregar el dominio en EasyPanel.
- [ ] Decidir si `documentos/` y `.vscode/` se versionan o se ignoran.
- [ ] Fase 1 — código completo (14-12). Para cerrarla falta: formato de pre-reserva de MYV para ajustar el informe; grabar los videos V02, V03 y V04 (OnData) y la capacitación de 1 hora; configuración de Microsoft en el tenant de MYV; datos reales (bancos, correos, contenido) y aprobación de José.
- [ ] Cambiar la clave `admin123` del superadministrador en producción y entrar con cada perfil.
- [ ] Cargar en Configuración el link del video de bienvenida y el de agenda (Microsoft Bookings) para el correo de bienvenida; configurar el proveedor de correo.
- [ ] Fase 1: MYV debe cargar en Configuración los datos bancarios de la reserva y los correos del aviso de pre-reserva, y revisar el texto de las 4 plantillas nuevas en Notificaciones.
- [ ] Fase 1: MYV carga sus videos y guías en Biblioteca (hoy los 38 están "sin cargar") y revisa los requisitos de 1.ª y 2.ª fase.
- [ ] Fase 1: ingreso con Microsoft → registrar la app en Entra ID de MYV (redirect `https://<dominio>/api/auth/microsoft/callback`), pedir el consentimiento del administrador de TI y cargar `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET` en EasyPanel.
- [ ] Fase 1: asignar perfiles nuevos al equipo actual (hoy quedan como "Ejecutivo (perfil anterior)").
- [ ] Fase 1: validar con MYV los parámetros del evaluador (hoy 4,5 %, 30 años, 80 %, topes 25/30/33 %, global 50 %, edad límite 80, 0,7 UF de seguros como la planilla; el HTML usa 0,8 UF) y grabar los videos de capacitación por perfil (cargarlos en Biblioteca marcando los perfiles); agendar las sesiones de capacitación (consultan si es 1 hora por perfil).
- [ ] Sincronizar la carpeta `F:/Proyectos/intranet-myv` (el `origin` local de esta copia) con GitHub: está atrasada y tiene un cambio sin commit en `BITACORA.md`.
- [ ] Reemplazar el `README.md` genérico de create-next-app por uno propio del proyecto.
- [ ] Revisar si `jsonwebtoken` sigue siendo necesario (se migró a `jose`).
- [ ] Plataforma hipotecaria: validar con gerencia las preguntas abiertas del bosquejo (diferencias de pasos
  compra externa vs. interna, roles, vigencias, correo corporativo M365/Google, Zoom/Meet/Teams, volumen,
  migración de datos) y luego hacer los wireframes de las vistas clave.
- [ ] Plataforma hipotecaria: confirmar con MYV motivos de reunión, tipos de entrega y regalos, ejecutivos bancarios por entidad,
  textos de plantillas (solicitud y aprobación) y quién graba los 15 videos y 23 guías para el cliente. Confirmar los supuestos de WhatsApp (botón, sin API)
  y del costo mensual de IA.
- [ ] Plataforma: pedir a MYV el formato de pre-reserva (no venía adjunto) y lo listado en la sección 7 del PDF 4.
- [ ] Plataforma: PDF 4 → cambiar "+ IVA" por factura exenta; incorporar los comentarios del cliente del 13-12 (operador, Marketing, permisos configurables, pre-análisis por entidad, documentos que ve el cliente, capacitación por perfil, ingreso con Microsoft con consentimiento del administrador de TI). Falta el ejemplo de calculadora que adjuntó el cliente.
- [ ] Plataforma: registrar en la bitácora los términos de la garantía acordados con el cliente.
- [ ] Plataforma: actualizar los PDF 0–3 y el Bosquejo con el alcance, pagos y soporte nuevos (hoy los manda el PDF 4).

---

## 6. Despliegues

| Fecha | Versión / commit | Entorno | Resultado | Notas |
|---|---|---|---|---|
| 2026-12-17 | `930903b` | EasyPanel (prod) | Imagen publicada (GitHub Actions OK, 2m19s) | Diseño de la maqueta; 1 migración nueva. **El VPS seguía con `6285602` (junio): hacer Deploy en EasyPanel** |
| 2026-12-14 | `297a486` | EasyPanel (prod) | Imagen publicada (GitHub Actions OK, 2m33s) | Evaluador con reglas del HTML (topes, DICOM, edad, complemento, inversión, pie en cuotas); sin migraciones |
| 2026-12-14 | `2de89d3` | EasyPanel (prod) | Imagen publicada (GitHub Actions OK, 2m40s) | Plantillas de solicitud de documentos y reserva a la inmobiliaria; 1 migración nueva |
| 2026-12-13 | `200a668` | EasyPanel (prod) | Imagen publicada (GitHub Actions OK, 2m5s) | Evaluador de crédito y capacitación; 1 migración nueva. Confirmar en EasyPanel |
| 2026-12-13 | `b7c1656` | EasyPanel (prod) | Imagen publicada (GitHub Actions OK, 2m17s) | Fase 1 completa salvo evaluador y capacitación; 3 migraciones nuevas. Confirmar en EasyPanel que el contenedor se actualizó y que `start.sh` aplicó las migraciones |
| 2026-06-26 | `6285602` | EasyPanel (prod) | — | Último commit en `master`; confirmar estado |
