import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { logAccess } from "@/lib/access-log";
import { sendCreditApprovedEmail } from "@/lib/email";
import { unidadLabel } from "@/lib/operacion";

type Ctx = { params: Promise<{ id: string }> };

async function cargar(id: string) {
  return prisma.solicitudCredito.findUnique({
    where: { id },
    include: {
      entidad: { select: { nombre: true } },
      unidad: { select: { id: true, name: true, unitNumber: true, type: true, client: { select: { id: true, phone: true, user: { select: { name: true, email: true } } } } } },
    },
  });
}

/** Avisos al cliente de esta aprobación: correos enviados y WhatsApp abiertos. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const s = await cargar(id);
  if (!s || !(await canAccessUnidad(guard.ctx, s.unidadId))) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
  const [correos, wa] = await Promise.all([
    prisma.emailLog.findMany({ where: { clientId: s.unidad.client.id, kind: "CREDIT_APPROVED" }, select: { sentAt: true, status: true, sentByName: true }, orderBy: { sentAt: "asc" } }),
    prisma.accessLog.findMany({ where: { action: "CREDIT_APPROVED_WHATSAPP", detail: { contains: id } }, select: { at: true, user: { select: { name: true } } }, orderBy: { at: "asc" } }),
  ]);
  return NextResponse.json([
    ...correos.map((c) => ({ canal: "correo", at: c.sentAt, quien: c.sentByName, estado: c.status })),
    ...wa.map((w) => ({ canal: "whatsapp", at: w.at, quien: w.user?.name ?? null, estado: "SENT" })),
  ].sort((a, b) => +new Date(a.at) - +new Date(b.at)));
}

/** canal=correo envía la tarjeta por correo; canal=whatsapp registra que se abrió el mensaje de WhatsApp. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("pipeline.move");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const s = await cargar(id);
  if (!s || !(await canAccessUnidad(guard.ctx, s.unidadId))) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
  if (s.estado !== "APROBADA") return NextResponse.json({ error: "Primero registra la aprobación" }, { status: 400 });
  const { canal } = await req.json().catch(() => ({}));
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  const cliente = s.unidad.client;

  if (canal === "whatsapp") {
    await logAccess("CREDIT_APPROVED_WHATSAPP", { userId: guard.ctx.session.userId, email: cliente.user.email, detail: `solicitud ${id}` });
    await prisma.solicitudCredito.update({ where: { id }, data: { avisoClienteAt: s.avisoClienteAt ?? new Date() } });
    return NextResponse.json({ ok: true });
  }
  try {
    await sendCreditApprovedEmail(
      cliente.user.email,
      { nombre: cliente.user.name, entidad: s.entidad.nombre, montoUF: s.aprobadoUF ?? s.montoUF, plazo: s.plazoAprobado ?? s.plazoAnios, propiedad: unidadLabel(s.unidad), condiciones: s.condiciones, asesor: me?.name ?? "Tu asesor" },
      { clientId: cliente.id, sentById: guard.ctx.session.userId, sentByName: me?.name }
    );
  } catch (e) {
    return NextResponse.json({ error: `No se pudo enviar: ${(e as Error).message}` }, { status: 502 });
  }
  await prisma.solicitudCredito.update({ where: { id }, data: { avisoClienteAt: new Date() } });
  return NextResponse.json({ ok: true });
}
