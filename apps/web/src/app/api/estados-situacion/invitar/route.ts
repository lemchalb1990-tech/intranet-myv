import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { logAccess } from "@/lib/access-log";
import { sendEstadoInvitationEmail } from "@/lib/email";
import { isValidEmail } from "@/lib/team-rules";

/** Envía por correo la invitación pública al Estado de Situación. */
export async function POST(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  if (!ctx.can("clients.create") && !ctx.can("clients.edit")) {
    return NextResponse.json({ error: "No tienes permiso para esta acción" }, { status: 403 });
  }
  const b = await req.json().catch(() => ({}));
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) return NextResponse.json({ error: "Correo inválido" }, { status: 400 });
  const nombre = typeof b.nombre === "string" ? b.nombre.trim().slice(0, 120) : "";
  const me = await prisma.user.findUnique({ where: { id: ctx.session.userId }, select: { name: true } });
  try {
    await sendEstadoInvitationEmail(email, { nombre, asesor: me?.name ?? null }, { sentById: ctx.session.userId });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo enviar el correo" }, { status: 502 });
  }
  const log = await prisma.emailLog.findFirst({ where: { to: email, kind: "ESTADO_INVITACION" }, orderBy: { sentAt: "desc" }, select: { status: true } }).catch(() => null);
  await logAccess("ESTADO_INVITACION", { userId: ctx.session.userId, email, detail: nombre || null });
  return NextResponse.json({ ok: true, status: log?.status ?? "SENT" });
}
