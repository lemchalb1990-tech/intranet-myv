import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canAccessUnidad } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; stepId: string }> }
) {
  const guard = await requireStaff("units.manage");
  if (!guard.ok) return guard.response;

  const { id, stepId } = await params;
  const step = await prisma.unitStep.findFirst({ where: { id: stepId, unidadId: id }, select: { id: true } });
  if (!step || !(await canAccessUnidad(guard.ctx, id))) {
    return NextResponse.json({ error: "Paso no encontrado" }, { status: 404 });
  }
  const { name, description, notifyEnabled, notifyTemplate, order } = await req.json();

  const updated = await prisma.unitStep.update({
    where: { id: stepId },
    data: {
      name: name ?? undefined,
      description: description !== undefined ? description : undefined,
      notifyEnabled: notifyEnabled !== undefined ? notifyEnabled : undefined,
      notifyTemplate: notifyTemplate !== undefined ? notifyTemplate : undefined,
      order: order !== undefined ? order : undefined,
    },
    include: {
      completedBy: { select: { name: true } },
      documents: { select: { id: true, title: true, status: true, fileUrl: true, fileName: true } },
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; stepId: string }> }
) {
  const guard = await requireStaff("units.manage");
  if (!guard.ok) return guard.response;

  const { id, stepId } = await params;
  const step = await prisma.unitStep.findFirst({ where: { id: stepId, unidadId: id }, select: { id: true } });
  if (!step || !(await canAccessUnidad(guard.ctx, id))) {
    return NextResponse.json({ error: "Paso no encontrado" }, { status: 404 });
  }
  await prisma.unitStep.delete({ where: { id: stepId } });
  return NextResponse.json({ ok: true });
}
