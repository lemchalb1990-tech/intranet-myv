import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

/** Operaciones (unidades) para el tablero. Filtros: ?asesor=userId, ?entrega=INMEDIATA|FUTURA */
export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const sp = new URL(req.url).searchParams;

  const client: Prisma.ClientWhereInput = { ...ctx.clientScope };
  if (sp.get("asesor")) client.executiveId = sp.get("asesor")!;
  const where: Prisma.UnidadWhereInput = { client };
  const entrega = sp.get("entrega");
  if (entrega === "INMEDIATA" || entrega === "FUTURA") where.deliveryType = entrega;
  if (sp.get("cerradas") !== "1") where.etapa = { not: "CERRADA" };

  const unidades = await prisma.unidad.findMany({
    where,
    select: {
      id: true, name: true, unitNumber: true, type: true, deliveryType: true,
      etapa: true, etapaDesde: true,
      proyecto: { select: { name: true, inmobiliaria: { select: { name: true } } } },
      client: { select: { id: true, user: { select: { name: true } }, executive: { select: { id: true, name: true } } } },
      _count: { select: { tasks: { where: { status: { not: "HECHA" } } } } },
    },
    orderBy: { etapaDesde: "asc" },
    take: 500,
  });
  return NextResponse.json({ unidades, puedeMover: ctx.can("pipeline.move") });
}
