import nodemailer from "nodemailer";
import { Resend } from "resend";
import { prisma } from "./db";

export interface EmailMeta {
  /** Cliente al que se asocia el correo en su historial. */
  clientId?: string | null;
  /** Tipo de correo: WELCOME, DOCUMENT_REQUEST, PRE_RESERVA, PROCEDIMIENTO_RESERVA... */
  kind?: string;
  sentById?: string | null;
  sentByName?: string | null;
  /** Cuerpo a guardar en el historial si difiere del enviado (p. ej. sin la contraseña). */
  logBody?: string;
  /** Copia visible. */
  cc?: string | null;
  /** Archivos adjuntos (ya leídos). */
  attachments?: { filename: string; content: Buffer }[];
}

async function getEmailConfig() {
  return prisma.settings.findFirst();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Envía un correo y lo registra en EmailLog (historial del cliente).
 * Si no hay proveedor configurado, queda registrado como NOT_CONFIGURED.
 * Los errores de envío se registran y se vuelven a lanzar.
 */
export async function sendEmail(to: string, subject: string, html: string, meta: EmailMeta = {}) {
  const config = await getEmailConfig();
  let status = "SENT";
  let error: string | null = null;

  try {
    if (config?.emailProvider === "resend" && config.resendApiKey) {
      const resend = new Resend(config.resendApiKey);
      const res = await resend.emails.send({
        from: config.resendFrom ?? "no-reply@intranet.cl",
        to,
        subject,
        html,
        ...(meta.cc ? { cc: meta.cc } : {}),
        ...(meta.attachments?.length ? { attachments: meta.attachments.map((a) => ({ filename: a.filename, content: a.content })) } : {}),
      });
      if (res.error) throw new Error(res.error.message);
    } else if (config?.smtpHost && config.smtpUser && config.smtpPassword) {
      const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort ?? 587,
        secure: config.smtpSecure,
        auth: { user: config.smtpUser, pass: config.smtpPassword },
      });
      await transporter.sendMail({
        from: config.smtpFrom ?? config.smtpUser,
        to,
        subject,
        html,
        ...(meta.cc ? { cc: meta.cc } : {}),
        ...(meta.attachments?.length ? { attachments: meta.attachments } : {}),
      });
    } else {
      status = "NOT_CONFIGURED";
    }
  } catch (e) {
    status = "FAILED";
    error = (e as Error).message?.slice(0, 500) ?? "Error";
  }

  try {
    await prisma.emailLog.create({
      data: {
        clientId: meta.clientId ?? null,
        to,
        subject,
        body: meta.logBody ?? html,
        kind: meta.kind ?? "OTHER",
        status,
        error,
        sentById: meta.sentById ?? null,
        sentByName: meta.sentByName ?? null,
      },
    });
  } catch (logErr) {
    console.error("EmailLog error:", logErr);
  }

  if (status === "FAILED") throw new Error(error ?? "No se pudo enviar el correo");
  return status;
}

export function baseTemplate(platformName: string, content: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>
    body { font-family: 'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f4f6fa; margin: 0; padding: 0; }
    .container { max-width: 560px; margin: 40px auto; background: #fff; border-radius: 14px; border: 1px solid #e3e8f0; overflow: hidden; }
    .header { background: #192d50; padding: 24px 32px; border-bottom: 3px solid #0b55a0; }
    .header h1 { color: #fff; margin: 0; font-size: 18px; font-weight: 600; }
    .body { padding: 32px; color: #1f2a3d; font-size: 15px; line-height: 1.6; }
    .footer { padding: 16px 32px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>${escapeHtml(platformName)}</h1></div>
    <div class="body">${content}</div>
    <div class="footer">Este es un mensaje automático, por favor no responda este correo. Tus datos se tratan según nuestra <a href="${appUrl()}/privacidad" style="color:#94a3b8">política de privacidad</a> (Ley 19.628).</div>
  </div>
</body>
</html>`;
}

async function platformName() {
  const config = await getEmailConfig();
  return config?.platformName ?? "M&V Gestión Inteligente";
}

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? "";
}

/**
 * Reemplaza {{variable}} por su valor (escapado). Variables sin valor quedan vacías.
 * `html` son variables que ya vienen como HTML armado por el sistema (por ejemplo la lista
 * de documentos con su guía) y se insertan sin escapar.
 */
export function renderVars(
  text: string,
  vars: Record<string, string | null | undefined>,
  html: Record<string, string> = {}
): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, k: string) => {
    const key = k.toLowerCase();
    return key in html ? html[key] : escapeHtml(vars[key] ?? "");
  });
}

/**
 * Envía una plantilla del sistema (EmailTemplate.key). El cuerpo de la plantilla es HTML
 * del editor de correos; las variables se reemplazan escapadas.
 * Devuelve false si la plantilla no existe.
 */
/** Arma asunto y cuerpo de una plantilla del sistema; null si no existe. */
export async function renderTemplate(
  key: string,
  vars: Record<string, string | null | undefined>,
  html: Record<string, string> = {}
): Promise<{ subject: string; body: string } | null> {
  const tpl = await prisma.emailTemplate.findUnique({ where: { key } });
  if (!tpl) return null;
  const platform = await platformName();
  const allVars = { plataforma: platform, url: appUrl(), ...vars };
  const token = (k: string) => `\u0000${k}\u0000`;
  let body = renderVars(tpl.body, allVars, Object.fromEntries(Object.keys(html).map((k) => [k, token(k)])));
  for (const [k, v] of Object.entries(html)) body = body.split(token(k)).join(v);
  const subject = renderVars(tpl.subject, allVars).replace(/&amp;/g, "&");
  return { subject, body };
}

export async function sendTemplateEmail(
  key: string,
  to: string,
  vars: Record<string, string | null | undefined>,
  meta: EmailMeta = {},
  html: Record<string, string> = {}
): Promise<boolean> {
  const tpl = await prisma.emailTemplate.findUnique({ where: { key } });
  if (!tpl) return false;
  const platform = await platformName();
  const allVars = { plataforma: platform, url: appUrl(), ...vars };
  // Los datos bancarios pueden traer saltos de línea: se insertan como texto con <br/>.
  // Se convierten antes de insertar las variables HTML, que no deben tocarse.
  const token = (k: string) => `\u0000${k}\u0000`;
  let body = renderVars(tpl.body, allVars, Object.fromEntries(Object.keys(html).map((k) => [k, token(k)]))).replace(/\n/g, "<br/>");
  for (const [k, v] of Object.entries(html)) body = body.split(token(k)).join(v);
  const subject = renderVars(tpl.subject, allVars).replace(/&amp;/g, "&");
  await sendEmail(to, subject, baseTemplate(platform, body), { kind: key, ...meta, logBody: meta.logBody ? baseTemplate(platform, meta.logBody) : undefined });
  return true;
}

export interface WelcomeEmailData {
  name: string;
  rut: string;
  activationUrl: string;
  expiresAt: Date;
  /** "Depto 1204 · Edificio Mirador, Ñuñoa", si ya tiene una unidad asignada. */
  unidad?: string | null;
  asesor?: string | null;
}

/** Correo de bienvenida con video, agenda y link personal de activación (maqueta, pantalla 02). */
export async function sendWelcomeEmail(to: string, data: WelcomeEmailData, meta: EmailMeta = {}) {
  const platform = await platformName();
  const settings = await prisma.settings.findFirst({ select: { welcomeVideoUrl: true, agendaUrl: true } });
  const first = data.name.trim().split(/\s+/)[0] ?? data.name;
  const vence = data.expiresAt.toLocaleString("es-CL", {
    timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const btn = (href: string, label: string) =>
    `<p style="text-align:center;margin:24px 0 8px"><a href="${escapeHtml(href)}" style="display:inline-block;background:#0b55a0;color:#fff;text-decoration:none;font-weight:600;letter-spacing:.02em;text-transform:uppercase;padding:13px 30px;border-radius:999px">${label}</a></p>`;
  const video = settings?.welcomeVideoUrl
    ? `<a href="${escapeHtml(settings.welcomeVideoUrl)}" style="display:block;text-decoration:none;color:#fff;background:#192d50;background:linear-gradient(160deg,#192d50,#0b55a0);border-radius:12px;padding:56px 22px 18px;margin:18px 0">
        <span style="display:block;width:52px;height:52px;line-height:52px;margin:0 auto 26px;border-radius:50%;background:#fff;color:#0b55a0;text-align:center;font-size:20px">&#9654;</span>
        <strong style="display:block;font-size:15px">Así funciona tu crédito hipotecario con MYV</strong>
        <span style="font-size:12px;color:#c9d6ea">Video de bienvenida</span></a>`
    : "";
  const agenda = settings?.agendaUrl;
  const btnHtml = (href: string, label: string) => btn(href, label);
  const accion = agenda
    ? `<p>El primer paso es una reunión con tu <strong>gestor de crédito</strong> para revisar tu caso. Elige el día y la hora que te acomoden:</p>
      ${btnHtml(agenda, "Agendar mi reunión")}
      <p style="background:#f6f8fb;border-radius:8px;padding:12px 14px;font-size:13px;color:#5b6478">¿Ya agendaste? <a href="${escapeHtml(data.activationUrl)}" style="color:#0b55a0;font-weight:600">Activa tu cuenta aquí</a> con tu RUT <strong>${escapeHtml(data.rut)}</strong>. Link personal, vence el ${vence}.</p>`
    : `<p>Activa tu cuenta para ver el avance de tu operación, completar tu Estado de Situación y subir tus documentos:</p>
      ${btnHtml(data.activationUrl, "Activar mi cuenta")}
      <p style="background:#f6f8fb;border-radius:8px;padding:12px 14px;font-size:13px;color:#5b6478">Tu RUT es <strong>${escapeHtml(data.rut)}</strong>. Es un link personal: no lo compartas. Vence el ${vence}; si vence, pide uno nuevo a tu asesor.</p>`;
  const hide = (h: string) => h.split(escapeHtml(data.activationUrl)).join("#link-personal-oculto");
  const tplVars = { nombre: first, rut: data.rut, unidad: data.unidad ?? "", asesor: data.asesor ?? "", vence, link: data.activationUrl };
  const tplHtml = {
    detalle_unidad: data.unidad ? ` para el <strong>${escapeHtml(data.unidad)}</strong>` : "",
    bloque_video: video,
    bloque_accion: accion,
    asesor_firma: data.asesor ? `<p style="font-size:13px;color:#5b6478;margin-top:-8px">Tu asesor: ${escapeHtml(data.asesor)}</p>` : "",
  };
  const viaTpl = await renderTemplate("BIENVENIDA_CLIENTE", tplVars, tplHtml);
  if (viaTpl) {
    // En el registro de correos no queda el link: quien lo tenga puede crear la clave.
    return sendEmail(to, viaTpl.subject, baseTemplate(platform, viaTpl.body), {
      kind: "WELCOME", ...meta,
      logBody: baseTemplate(platform, hide(viaTpl.body).split(data.activationUrl).join("#link-personal-oculto")),
    });
  }
  const content = `<p style="font-size:19px;font-weight:600;color:#192d50;margin:0 0 12px">Hola ${escapeHtml(first)}, te damos la bienvenida</p>
      <p>Registramos tu solicitud de <strong>gestión de crédito hipotecario</strong>${data.unidad ? ` para el <strong>${escapeHtml(data.unidad)}</strong>` : ""}.${video ? " Mira este video corto: te explica cómo será tu proceso y qué necesitamos de ti." : ""}</p>
      ${video}
      ${
        agenda
          ? `<p>El primer paso es una reunión con tu <strong>gestor de crédito</strong> para revisar tu caso. Elige el día y la hora que te acomoden:</p>
      ${btn(agenda, "Agendar mi reunión")}
      <p style="background:#f6f8fb;border-radius:8px;padding:12px 14px;font-size:13px;color:#5b6478">¿Ya agendaste? <a href="${escapeHtml(data.activationUrl)}" style="color:#0b55a0;font-weight:600">Activa tu cuenta aquí</a> con tu RUT <strong>${escapeHtml(data.rut)}</strong>. Link personal, vence el ${vence}.</p>`
          : `<p>Activa tu cuenta para ver el avance de tu operación, completar tu Estado de Situación y subir tus documentos:</p>
      ${btn(data.activationUrl, "Activar mi cuenta")}
      <p style="background:#f6f8fb;border-radius:8px;padding:12px 14px;font-size:13px;color:#5b6478">Tu RUT es <strong>${escapeHtml(data.rut)}</strong>. Es un link personal: no lo compartas. Vence el ${vence}; si vence, pide uno nuevo a tu asesor.</p>`
      }
      <p style="margin-top:22px">Saludos,<br/><strong>Equipo ${escapeHtml(platform)}</strong>${data.asesor ? `<br/><span style="font-size:13px;color:#5b6478">Tu asesor: ${escapeHtml(data.asesor)}</span>` : ""}</p>`;
  // En el registro de correos no queda el link: quien lo tenga puede crear la clave.
  const logContent = content.split(escapeHtml(data.activationUrl)).join("#link-personal-oculto");
  return sendEmail(to, `Bienvenida a ${platform}: activa tu cuenta`, baseTemplate(platform, content), {
    kind: "WELCOME",
    ...meta,
    logBody: baseTemplate(platform, logContent),
  });
}

export async function sendDocumentRequestEmail(
  to: string,
  name: string,
  documentTitle: string,
  note?: string,
  meta: EmailMeta = {}
) {
  const lista = `<ul><li><strong>${escapeHtml(documentTitle)}</strong>${note ? ` — ${escapeHtml(note)}` : ""}</li></ul>`;
  const viaTemplate = await sendTemplateEmail(
    "SOLICITUD_DOCUMENTOS",
    to,
    { nombre: name, mensaje: "Te solicitamos el siguiente documento:" },
    { kind: "DOCUMENT_REQUEST", ...meta },
    { lista_documentos: lista }
  );
  if (viaTemplate) return;

  const platform = await platformName();
  const url = appUrl();

  await sendEmail(
    to,
    `Nuevo documento solicitado — ${platform}`,
    baseTemplate(
      platform,
      `<p>Hola <strong>${escapeHtml(name)}</strong>,</p>
      <p>Se te ha solicitado el siguiente documento:</p>
      <p><strong>${escapeHtml(documentTitle)}</strong></p>
      ${note ? `<p>Observación: ${escapeHtml(note)}</p>` : ""}
      <p>Ingresa al portal para subir el documento: <a href="${url}/portal/documentos">${url}/portal/documentos</a></p>`
    ),
    { kind: "DOCUMENT_REQUEST", ...meta }
  );
}

/** Solicitud de varios documentos en un solo correo (requisitos de fase 1 o 2). */
export async function sendDocumentListEmail(
  to: string,
  name: string,
  intro: string,
  documents: { title: string; guideUrl?: string | null }[],
  meta: EmailMeta = {}
) {
  const lista = `<ul>${documents
    .map((d) => `<li>${escapeHtml(d.title)}${d.guideUrl ? ` — <a href="${escapeHtml(d.guideUrl)}">ver guía</a>` : ""}</li>`)
    .join("")}</ul>`;
  const viaTemplate = await sendTemplateEmail(
    "SOLICITUD_DOCUMENTOS",
    to,
    { nombre: name, mensaje: intro },
    { kind: "DOCUMENT_REQUEST", ...meta },
    { lista_documentos: lista }
  );
  if (viaTemplate) return;

  const platform = await platformName();
  const url = appUrl();
  const items = documents
    .map(
      (d) =>
        `<li>${escapeHtml(d.title)}${d.guideUrl ? ` — <a href="${escapeHtml(d.guideUrl)}">ver guía</a>` : ""}</li>`
    )
    .join("");
  await sendEmail(
    to,
    `Documentos solicitados — ${platform}`,
    baseTemplate(
      platform,
      `<p>Hola <strong>${escapeHtml(name)}</strong>,</p>
      <p>${escapeHtml(intro)}</p>
      <ul>${items}</ul>
      <p>Súbelos desde el portal: <a href="${url}/portal/documentos">${url}/portal/documentos</a></p>`
    ),
    { kind: "DOCUMENT_REQUEST", ...meta }
  );
}

export async function sendDocumentReviewEmail(
  to: string,
  name: string,
  documentTitle: string,
  approved: boolean,
  reviewNote?: string,
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const status = approved ? "aprobado" : "observado";
  const viaTpl = await renderTemplate(approved ? "DOCUMENTO_APROBADO" : "DOCUMENTO_OBSERVADO", {
    nombre: name.trim().split(/\s+/)[0] ?? name,
    documento: documentTitle,
    observacion: reviewNote || "Revisa el documento y vuelve a subirlo.",
    link: `${appUrl()}/portal/documentos`,
  });
  if (viaTpl) {
    await sendEmail(to, viaTpl.subject, baseTemplate(platform, viaTpl.body), { kind: "DOCUMENT_REVIEW", ...meta });
    return;
  }

  await sendEmail(
    to,
    `Documento ${status} — ${platform}`,
    baseTemplate(
      platform,
      `<p>Hola <strong>${escapeHtml(name)}</strong>,</p>
      <p>Tu documento <strong>${escapeHtml(documentTitle)}</strong> ha sido <strong>${status}</strong>.</p>
      ${reviewNote ? `<p>Comentario: ${escapeHtml(reviewNote)}</p>` : ""}
      <p>Ingresa al portal para más detalles: <a href="${appUrl()}/portal/documentos">${appUrl()}/portal/documentos</a></p>`
    ),
    { kind: "DOCUMENT_REVIEW", ...meta }
  );
}

export async function sendStepNotificationEmail(
  to: string,
  subject: string,
  body: string,
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  await sendEmail(to, subject, baseTemplate(platform, `<p>${body.replace(/\n/g, "<br/>")}</p>`), {
    kind: "STEP",
    ...meta,
  });
}

export async function sendStatusChangeEmail(
  to: string,
  name: string,
  projectName: string,
  newStatus: string,
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const viaTpl = await renderTemplate("CAMBIO_ESTADO_UNIDAD", {
    nombre: name.trim().split(/\s+/)[0] ?? name,
    unidad: projectName,
    estado: newStatus,
    link: `${appUrl()}/portal`,
  });
  if (viaTpl) {
    await sendEmail(to, viaTpl.subject, baseTemplate(platform, viaTpl.body), { kind: "STATUS_CHANGE", ...meta });
    return;
  }

  await sendEmail(
    to,
    `Actualización de proyecto — ${platform}`,
    baseTemplate(
      platform,
      `<p>Hola <strong>${escapeHtml(name)}</strong>,</p>
      <p>El estado de tu proyecto <strong>${escapeHtml(projectName)}</strong> ha sido actualizado a: <strong>${escapeHtml(newStatus)}</strong>.</p>
      <p>Ingresa al portal para ver los detalles: <a href="${appUrl()}/portal">${appUrl()}/portal</a></p>`
    ),
    { kind: "STATUS_CHANGE", ...meta }
  );
}

/** Link para crear una nueva clave (cliente que ya había activado su cuenta). */
export async function sendNewPasswordEmail(
  to: string,
  data: { name: string; url: string; expiresAt: Date },
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const vence = data.expiresAt.toLocaleString("es-CL", {
    timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const vars = { nombre: data.name.trim().split(/\s+/)[0] ?? data.name, link: data.url, vence };
  const tpl = (await renderTemplate("NUEVA_CLAVE", vars)) ?? {
    subject: `Crea tu nueva clave — ${platform}`,
    body: `<p>Hola <strong>${escapeHtml(vars.nombre)}</strong>,</p><p>Crea tu nueva clave con este link personal (vence el ${vence}):</p><p><a href="${escapeHtml(data.url)}">${escapeHtml(data.url)}</a></p>`,
  };
  const hidden = tpl.body.split(escapeHtml(data.url)).join("#link-personal-oculto").split(data.url).join("#link-personal-oculto");
  return sendEmail(to, tpl.subject, baseTemplate(platform, tpl.body), {
    kind: "NEW_PASSWORD",
    ...meta,
    logBody: baseTemplate(platform, hidden),
  });
}

/** Invitación pública al Estado de Situación: se envía a cualquier persona (aún no es cliente). */
export async function sendEstadoInvitationEmail(
  to: string,
  data: { nombre?: string | null; asesor?: string | null },
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const url = `${appUrl()}/estado-situacion`;
  const saludo = data.nombre?.trim() ? `Hola <strong>${escapeHtml(data.nombre.trim().split(/\s+/)[0])}</strong>,` : "Hola,";
  const body = `<p style="font-size:17px;color:#192d50;margin:0 0 12px">${saludo}</p>
<p>Para evaluar tu crédito hipotecario necesitamos tu <strong>Estado de Situación</strong>. Puedes completarlo en línea, por partes y sin crear una cuenta: solo ingresa tu RUT.</p>
<p style="text-align:center;margin:24px 0 8px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b55a0;color:#ffffff;text-decoration:none;font-weight:600;letter-spacing:.02em;text-transform:uppercase;padding:13px 30px;border-radius:999px">Completar mi Estado de Situación</a></p>
<p style="font-size:13px;color:#5b6478">Al comenzar recibirás tu link personal para volver cuando quieras.</p>
${data.asesor ? `<p style="margin-top:22px">Saludos,<br/><strong>${escapeHtml(data.asesor)}</strong><br/>${escapeHtml(platform)}</p>` : `<p style="margin-top:22px">Saludos,<br/><strong>Equipo ${escapeHtml(platform)}</strong></p>`}`;
  await sendEmail(to, `Completa tu Estado de Situación — ${platform}`, baseTemplate(platform, body), { kind: "ESTADO_INVITACION", ...meta });
}

/** Aviso al asesor: un cliente pidió una reunión desde el portal. */
export async function sendMeetingRequestEmail(
  to: string,
  data: { asesor: string; cliente: string; motivo: string; cuando: string; unidad?: string | null; clientId: string },
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const url = `${appUrl()}/admin/clientes/${data.clientId}`;
  const body = `<p style="font-size:17px;color:#192d50;margin:0 0 12px">Hola <strong>${escapeHtml(data.asesor.split(/\s+/)[0])}</strong>,</p>
<p><strong>${escapeHtml(data.cliente)}</strong> solicitó una reunión desde su portal.</p>
<table style="border-collapse:collapse;margin:14px 0;font-size:14px">
<tr><td style="padding:4px 14px 4px 0;color:#5b6478">Motivo</td><td style="padding:4px 0"><strong>${escapeHtml(data.motivo)}</strong></td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#5b6478">Fecha y hora</td><td style="padding:4px 0"><strong>${escapeHtml(data.cuando)}</strong> (30 min)</td></tr>
${data.unidad ? `<tr><td style="padding:4px 14px 4px 0;color:#5b6478">Propiedad</td><td style="padding:4px 0">${escapeHtml(data.unidad)}</td></tr>` : ""}
</table>
<p>Quedó como tarea en tu lista, con recordatorio una hora antes. Envíale al cliente el link de la videollamada.</p>
<p style="text-align:center;margin:24px 0 8px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b55a0;color:#ffffff;text-decoration:none;font-weight:600;letter-spacing:.02em;text-transform:uppercase;padding:13px 30px;border-radius:999px">Ver ficha del cliente</a></p>`;
  await sendEmail(to, `Reunión solicitada por ${data.cliente} — ${platform}`, baseTemplate(platform, body), { kind: "MEETING_REQUEST", ...meta });
}

/** Resumen de la reunión para el cliente, con sus compromisos. */
export async function sendMeetingSummaryEmail(
  to: string,
  data: { nombre: string; cuando: string; motivo: string; resumen: string; compromisos: { titulo: string; vence: string }[]; asesor: string },
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const parrafos = data.resumen.split(/\n+/).filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
  const lista = data.compromisos.length
    ? `<p style="margin-top:18px"><strong>Tus compromisos:</strong></p><ul>${data.compromisos.map((c) => `<li>${escapeHtml(c.titulo)} — antes del ${escapeHtml(c.vence)}</li>`).join("")}</ul>`
    : "";
  const body = `<p style="font-size:17px;color:#192d50;margin:0 0 12px">Hola <strong>${escapeHtml(data.nombre.split(/\s+/)[0])}</strong>,</p>
<p>Este es el resumen de nuestra reunión del ${escapeHtml(data.cuando)} (${escapeHtml(data.motivo)}):</p>
<div style="background:#f4f6fa;border-radius:10px;padding:14px 18px;margin:12px 0">${parrafos}</div>
${lista}
<p style="text-align:center;margin:24px 0 8px"><a href="${escapeHtml(appUrl())}/portal" style="display:inline-block;background:#0b55a0;color:#ffffff;text-decoration:none;font-weight:600;letter-spacing:.02em;text-transform:uppercase;padding:13px 30px;border-radius:999px">Ir a mi portal</a></p>
<p style="margin-top:22px">Saludos,<br/><strong>${escapeHtml(data.asesor)}</strong><br/>${escapeHtml(platform)}</p>`;
  await sendEmail(to, `Resumen de nuestra reunión — ${platform}`, baseTemplate(platform, body), { kind: "MEETING_SUMMARY", ...meta });
}

/** Tarjeta "Tu crédito fue aprobado" (HTML, igual a la vista previa del backoffice). */
export function tarjetaAprobacion(d: { nombre: string; entidad: string; montoUF: number; plazo: number; propiedad: string; plataforma: string }) {
  const uf = `UF ${d.montoUF.toLocaleString("es-CL", { maximumFractionDigits: 0 })}`;
  return `<div style="background:linear-gradient(135deg,#192d50,#0b55a0);border-radius:18px;padding:30px 30px 26px;color:#ffffff;max-width:420px;margin:0 auto">
<p style="margin:0 0 6px;font-size:15px;opacity:.85">¡Felicitaciones, ${escapeHtml(d.nombre.split(/\s+/)[0])}!</p>
<p style="margin:0 0 20px;font-size:26px;line-height:1.15;font-weight:700">Tu crédito hipotecario fue aprobado</p>
<table style="width:100%;border-collapse:collapse;color:#ffffff;font-size:13px">
<tr><td style="padding:4px 0;opacity:.7">Entidad</td><td style="padding:4px 0;opacity:.7">Monto</td></tr>
<tr><td style="padding:0 0 10px;font-size:16px;font-weight:700">${escapeHtml(d.entidad)}</td><td style="padding:0 0 10px;font-size:16px;font-weight:700">${uf}</td></tr>
<tr><td style="padding:4px 0;opacity:.7">Plazo</td><td style="padding:4px 0;opacity:.7">Propiedad</td></tr>
<tr><td style="font-size:16px;font-weight:700">${d.plazo} años</td><td style="font-size:16px;font-weight:700">${escapeHtml(d.propiedad)}</td></tr>
</table>
<p style="margin:22px 0 0;font-size:12px;opacity:.75">${escapeHtml(d.plataforma)}</p>
</div>`;
}

export async function sendCreditApprovedEmail(
  to: string,
  d: { nombre: string; entidad: string; montoUF: number; plazo: number; propiedad: string; condiciones?: string | null; asesor: string },
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const body = `${tarjetaAprobacion({ ...d, plataforma: platform })}
<p style="margin-top:22px">Te llamaremos para coordinar los próximos pasos y la firma.${d.condiciones ? ` Condiciones de la aprobación: ${escapeHtml(d.condiciones)}.` : ""}</p>
<p style="margin-top:22px">Saludos,<br/><strong>${escapeHtml(d.asesor)}</strong><br/>${escapeHtml(platform)}</p>`;
  await sendEmail(to, `¡Tu crédito hipotecario fue aprobado! — ${platform}`, baseTemplate(platform, body), { kind: "CREDIT_APPROVED", ...meta });
}

/** Aviso al cliente con la fecha, hora y lugar de la entrega de su propiedad. */
export async function sendDeliveryEmail(
  to: string,
  d: { nombre: string; propiedad: string; cuando: string; lugar: string; quien?: string | null; asesor: string },
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const body = `<p style="font-size:17px;color:#192d50;margin:0 0 12px">Hola <strong>${escapeHtml(d.nombre.split(/\s+/)[0])}</strong>,</p>
<p>¡Llegó el momento! Coordinamos la entrega de tu <strong>${escapeHtml(d.propiedad)}</strong>:</p>
<table style="border-collapse:collapse;margin:14px 0;font-size:14px">
<tr><td style="padding:4px 14px 4px 0;color:#5b6478">Fecha y hora</td><td style="padding:4px 0"><strong>${escapeHtml(d.cuando)}</strong></td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#5b6478">Lugar</td><td style="padding:4px 0"><strong>${escapeHtml(d.lugar)}</strong></td></tr>
${d.quien ? `<tr><td style="padding:4px 14px 4px 0;color:#5b6478">Te recibe</td><td style="padding:4px 0">${escapeHtml(d.quien)}</td></tr>` : ""}
</table>
<p>Lleva tu cédula de identidad. Si necesitas cambiar el horario, respóndenos este correo.</p>
<p style="margin-top:22px">Saludos,<br/><strong>${escapeHtml(d.asesor)}</strong><br/>${escapeHtml(platform)}</p>`;
  await sendEmail(to, `Entrega de tu propiedad — ${platform}`, baseTemplate(platform, body), { kind: "DELIVERY", ...meta });
}
