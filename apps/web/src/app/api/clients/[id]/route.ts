import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canAccessClient } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { validateRut, normalizeRut } from "@/lib/rut";
import { isBuyerProfile } from "@/lib/reservas";
import { SAFE_USER_SELECT } from "@/lib/safe-user";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true, name: true, email: true, rut: true, isActive: true,
          activatedAt: true, activationExpiresAt: true, lastLoginAt: true,
        },
      },
      executive: { select: { id: true, name: true } },
      projects: {
        include: {
          status: true,
          proyecto: { include: { inmobiliaria: true } },
          reserva: { select: { id: true, status: true } },
        },
      },
      documents: {
        include: {
          requestedBy: { select: { name: true } },
          reviewedBy: { select: { name: true } },
          project: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!client) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  return NextResponse.json(client);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("clients.edit");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const body = await req.json();
  const { name, email, phone, executiveId, isActive, rut, buyerProfile } = body;

  try {
    const client = await prisma.client.findUnique({ where: { id }, include: { user: { select: SAFE_USER_SELECT } } });
    if (!client) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    if (rut && !validateRut(rut)) {
      return NextResponse.json({ error: "RUT inválido" }, { status: 400 });
    }

    const updated = await prisma.client.update({
      where: { id },
      data: {
        phone: phone ?? undefined,
        buyerProfile:
          buyerProfile === undefined ? undefined : isBuyerProfile(buyerProfile) ? buyerProfile : null,
        executiveId: guard.ctx.can("clients.view_all") ? executiveId ?? undefined : undefined,
        user: {
          update: {
            name: name ?? undefined,
            email: email ?? undefined,
            rut: rut ? normalizeRut(rut) : undefined,
            isActive: isActive ?? undefined,
          },
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true, rut: true, isActive: true } },
        executive: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error: unknown) {
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json(
        { error: "Ya existe un usuario con ese RUT o email" },
        { status: 409 }
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("clients.delete");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  await prisma.client.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
