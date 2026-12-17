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
      });
      if (res.error) throw new Error(res.error.message);
    } else if (config?.smtpHost && config.smtpUser && config.smtpPassword) {
      const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort ?? 587,
        secure: config.smtpSecure,
        auth: { user: config.smtpUser, pass: config.smtpPassword },
      });
      await transporter.sendMail({ from: config.smtpFrom ?? config.smtpUser, to, subject, html });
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
    <div class="footer">Este es un mensaje automático, por favor no responda este correo.</div>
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
  await sendEmail(to, subject, baseTemplate(platform, body), { kind: key, ...meta });
  return true;
}

export async function sendWelcomeEmail(
  to: string,
  name: string,
  rut: string,
  password: string,
  meta: EmailMeta = {}
) {
  const platform = await platformName();
  const url = appUrl();
  const content = (pwd: string) => `<p>Hola <strong>${escapeHtml(name)}</strong>,</p>
      <p>Tu cuenta en <strong>${escapeHtml(platform)}</strong> ha sido creada. Puedes acceder con las siguientes credenciales:</p>
      <p><strong>RUT:</strong> ${escapeHtml(rut)}<br/><strong>Contraseña:</strong> ${pwd}</p>
      <p>Accede al portal: <a href="${url}/login">${url}/login</a></p>
      <p>Te recomendamos guardar estas credenciales en un lugar seguro.</p>`;

  await sendEmail(to, `Bienvenido a ${platform}`, baseTemplate(platform, content(escapeHtml(password))), {
    kind: "WELCOME",
    ...meta,
    logBody: baseTemplate(platform, content("•••••• (oculta)")),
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
