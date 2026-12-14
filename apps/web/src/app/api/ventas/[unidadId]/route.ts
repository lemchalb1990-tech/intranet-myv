import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { ventaData } from "@/lib/reservas";
import type { Prisma } from "@/generated/prisma/client";

type Ctx = { params: Promise<{ unidadId: string }> };

/** Crea o edita la relación de ventas de una unidad. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("reservations.manage");
  if (!guard.ok) return guard.response;
  const { unidadId } = await params;
  const unidad = await prisma.unidad.findUnique({ where: { id: unidadId }, select: { clientId: true } });
  if (!unidad || !(await canAccessClient(guard.ctx, unidad.clientId))) {
    return NextResponse.json({ error: "Unidad no encontrada" }, { status: 404 });
  }
  const data = ventaData(await req.json());
  const venta = await prisma.venta.upsert({
    where: { unidadId },
    create: { ...(data as Prisma.VentaUncheckedCreateInput), unidadId },
    update: data,
  });
  return NextResponse.json(venta);
}
