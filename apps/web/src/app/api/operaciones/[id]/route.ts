import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { cargarOperacion } from "@/lib/operacion";
import { ufDelDia } from "@/lib/uf";

type Ctx = { params: Promise<{ id: string }> };

/** Operación con cliente, perfil financiero, documentos, solicitudes, entidades activas y UF del día. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const [op, uf, entidades] = await Promise.all([
    cargarOperacion(id),
    ufDelDia(),
    prisma.entidadFinanciera.findMany({
      where: { activa: true },
      include: { ejecutivos: { where: { activo: true }, orderBy: { nombre: "asc" } } },
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
    }),
  ]);
  if (!op) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const { documentos, ...rest } = op;
  return NextResponse.json({
    ...rest,
    documentos: { total: documentos.total, aprobados: documentos.aprobados, nombres: documentos.nombres },
    uf,
    entidades,
    puede: { mover: guard.ctx.can("pipeline.move"), calcular: guard.ctx.can("calculator.use") },
  });
}
