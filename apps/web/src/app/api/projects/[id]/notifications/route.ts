import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canAccessUnidad } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) {
    return NextResponse.json({ error: "Unidad no encontrada" }, { status: 404 });
  }

  const logs = await prisma.notificationLog.findMany({
    where: { unidadId: id },
    orderBy: { sentAt: "desc" },
  });

  return NextResponse.json(logs);
}
