import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("catalog.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const { name, type, address, deliveryStatus, deliveryDate, description, defaultStatusId, comuna, deliveryType } = await req.json();

  const updated = await prisma.proyecto.update({
    where: { id },
    data: {
      name: name ?? undefined,
      type: type ?? undefined,
      address: address !== undefined ? address : undefined,
      comuna: comuna !== undefined ? comuna || null : undefined,
      deliveryType:
        deliveryType !== undefined
          ? deliveryType === "INMEDIATA" || deliveryType === "FUTURA" ? deliveryType : null
          : deliveryStatus !== undefined
          ? deliveryStatus === "ENTREGA_INMEDIATA" ? "INMEDIATA" : deliveryStatus ? "FUTURA" : null
          : undefined,
      deliveryStatus: deliveryStatus !== undefined ? (deliveryStatus || null) : undefined,
      deliveryDate:
        deliveryStatus === "ENTREGA_INMEDIATA"
          ? new Date()
          : deliveryDate !== undefined
          ? deliveryDate
            ? new Date(deliveryDate)
            : null
          : undefined,
      description: description !== undefined ? description : undefined,
      defaultStatusId: defaultStatusId !== undefined ? (defaultStatusId || null) : undefined,
    },
    include: { inmobiliaria: { select: { id: true, name: true } } },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("catalog.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  await prisma.proyecto.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
