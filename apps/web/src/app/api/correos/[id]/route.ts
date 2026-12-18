import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** Un correo con su contenido, respetando el alcance del usuario. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const { id } = await params;
  const m = await prisma.emailLog.findFirst({
    where: { id, ...(ctx.can("clients.view_all") ? {} : { OR: [{ client: ctx.clientScope }, { sentById: ctx.session.userId }] }) },
    include: { client: { select: { id: true, user: { select: { name: true } } } } },
  });
  if (!m) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  return NextResponse.json(m);
}
