import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Bandeja de correos enviados por la plataforma (maqueta 23).
 * Quien ve todos los clientes ve todos los correos; el resto, los de sus clientes y los que envió.
 * Filtros: ?q= (destinatario, asunto o cliente), ?estado=SENT|FAILED|NOT_CONFIGURED, ?origen=<kind>.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const sp = req.nextUrl.searchParams;
  const and: Prisma.EmailLogWhereInput[] = [];
  if (!ctx.can("clients.view_all")) and.push({ OR: [{ client: ctx.clientScope }, { sentById: ctx.session.userId }] });
  const q = sp.get("q")?.trim();
  if (q) and.push({ OR: [{ to: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }, { client: { user: { name: { contains: q, mode: "insensitive" } } } }] });
  const estado = sp.get("estado");
  if (estado) and.push({ status: estado });
  const origen = sp.get("origen");
  if (origen) and.push({ kind: origen });
  const rows = await prisma.emailLog.findMany({
    where: { AND: and },
    orderBy: { sentAt: "desc" },
    take: 300,
    select: { id: true, to: true, subject: true, kind: true, status: true, sentAt: true, sentByName: true, client: { select: { id: true, user: { select: { name: true, email: true } } } } },
  });
  return NextResponse.json(rows);
}
