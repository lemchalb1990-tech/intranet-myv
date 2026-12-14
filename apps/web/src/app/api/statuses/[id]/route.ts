import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const body = await req.json();
  const { name, color, order } = body;

  const updated = await prisma.projectStatus.update({
    where: { id },
    data: {
      name: name ?? undefined,
      color: color ?? undefined,
      order: order ?? undefined,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;

  const projectCount = await prisma.unidad.count({ where: { statusId: id } });
  if (projectCount > 0) {
    return NextResponse.json(
      { error: "No se puede eliminar un estado con proyectos asignados" },
      { status: 409 }
    );
  }

  await prisma.projectStatus.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
