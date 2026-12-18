import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canAccessUnidad } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { logAccess } from "@/lib/access-log";
import { isStage, STAGE_LABEL } from "@/lib/pipeline";

/** Mover una operación a otra etapa. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireStaff("pipeline.move");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });

  const { etapa } = await req.json().catch(() => ({}));
  if (!isStage(etapa)) return NextResponse.json({ error: "Etapa inválida" }, { status: 400 });

  const actual = await prisma.unidad.findUnique({
    where: { id },
    select: { etapa: true, name: true, client: { select: { user: { select: { email: true } } } } },
  });
  if (!actual) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  if (actual.etapa === etapa) return NextResponse.json({ ok: true });

  const u = await prisma.unidad.update({
    where: { id },
    data: { etapa, etapaDesde: new Date() },
    select: { id: true, etapa: true, etapaDesde: true },
  });
  await logAccess("PIPELINE_MOVE", {
    userId: guard.ctx.session.userId,
    email: actual.client.user.email,
    detail: `${actual.name}: ${STAGE_LABEL[actual.etapa]} → ${STAGE_LABEL[etapa]}`,
  });
  return NextResponse.json(u);
}
