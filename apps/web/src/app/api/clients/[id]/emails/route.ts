import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";

type Ctx = { params: Promise<{ id: string }> };

/** Historial de correos del cliente (incluye los avisos de pasos anteriores a la fase 1). */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const [logs, legacy] = await Promise.all([
    prisma.emailLog.findMany({ where: { clientId: id }, orderBy: { sentAt: "desc" }, take: 300 }),
    prisma.notificationLog.findMany({
      where: { unidad: { clientId: id } },
      orderBy: { sentAt: "desc" },
      take: 300,
    }),
  ]);
  // Los avisos de pasos nuevos ya quedan en EmailLog; se agregan solo los antiguos que no estén.
  const keys = new Set(logs.map((l) => `${l.subject}|${l.sentAt.toISOString().slice(0, 16)}`));
  const merged = [
    ...logs.map((l) => ({
      id: l.id, to: l.to, subject: l.subject, body: l.body, kind: l.kind, status: l.status,
      error: l.error, sentByName: l.sentByName, sentAt: l.sentAt,
    })),
    ...legacy
      .filter((n) => !keys.has(`${n.subject}|${n.sentAt.toISOString().slice(0, 16)}`))
      .map((n) => ({
        id: n.id, to: n.clientEmail, subject: n.subject, body: n.body.replace(/\n/g, "<br/>"), kind: "STEP",
        status: "SENT", error: null, sentByName: n.sentByName, sentAt: n.sentAt,
      })),
  ].sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime());
  return NextResponse.json(merged);
}
