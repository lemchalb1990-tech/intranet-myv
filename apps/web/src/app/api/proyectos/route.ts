import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const inmobiliariaId = searchParams.get("inmobiliariaId");

  const proyectos = await prisma.proyecto.findMany({
    where: inmobiliariaId ? { inmobiliariaId } : undefined,
    include: {
      inmobiliaria: { select: { id: true, name: true } },
      _count: { select: { unidades: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(proyectos);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("catalog.manage");
  if (!guard.ok) return guard.response;

  const body = await req.json();
  const { inmobiliariaId, name, type, address, deliveryStatus, deliveryDate, description, defaultStatusId, comuna, deliveryType } = body;

  if (!inmobiliariaId || !name) {
    return NextResponse.json({ error: "Inmobiliaria y nombre son requeridos" }, { status: 400 });
  }

  const resolvedDeliveryDate =
    deliveryStatus === "ENTREGA_INMEDIATA"
      ? new Date()
      : deliveryDate
      ? new Date(deliveryDate)
      : null;

  const proyecto = await prisma.proyecto.create({
    data: {
      inmobiliariaId,
      name,
      type: type ?? "Departamento",
      address: address ?? null,
      comuna: comuna || null,
      deliveryType: deliveryType === "INMEDIATA" || deliveryType === "FUTURA" ? deliveryType : deliveryStatus === "ENTREGA_INMEDIATA" ? "INMEDIATA" : deliveryStatus ? "FUTURA" : null,
      deliveryStatus: deliveryStatus ?? null,
      deliveryDate: resolvedDeliveryDate,
      description: description ?? null,
      defaultStatusId: defaultStatusId ?? null,
    },
    include: { inmobiliaria: { select: { id: true, name: true } } },
  });

  return NextResponse.json(proyecto, { status: 201 });
}
