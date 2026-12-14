import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const inmobiliarias = await prisma.inmobiliaria.findMany({
    include: {
      proyectos: {
        orderBy: { name: "asc" },
        include: { _count: { select: { unidades: true } } },
      },
      _count: { select: { proyectos: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(inmobiliarias);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("catalog.manage");
  if (!guard.ok) return guard.response;

  const body = await req.json();
  const { name, reservaEmail } = body;

  if (!name) {
    return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });
  }

  const inmobiliaria = await prisma.inmobiliaria.create({
    data: { name, reservaEmail: reservaEmail ? String(reservaEmail).trim().toLowerCase() : null },
  });

  return NextResponse.json(inmobiliaria, { status: 201 });
}
