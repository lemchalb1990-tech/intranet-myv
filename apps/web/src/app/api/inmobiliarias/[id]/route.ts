import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const inmobiliaria = await prisma.inmobiliaria.findUnique({
    where: { id },
    include: {
      proyectos: {
        include: { _count: { select: { unidades: true } } },
        orderBy: { name: "asc" },
      },
    },
  });

  if (!inmobiliaria) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  return NextResponse.json(inmobiliaria);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("catalog.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const { name, reservaEmail } = await req.json();

  const updated = await prisma.inmobiliaria.update({
    where: { id },
    data: {
      name: name ?? undefined,
      reservaEmail: reservaEmail !== undefined ? (reservaEmail ? String(reservaEmail).trim().toLowerCase() : null) : undefined,
    },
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
  await prisma.inmobiliaria.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
