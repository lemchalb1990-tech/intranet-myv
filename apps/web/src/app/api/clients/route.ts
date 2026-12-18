import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { normalizeRut, validateRut } from "@/lib/rut";
import { randomBytes } from "crypto";
import { sendClientWelcome } from "@/lib/welcome";
import { isBuyerProfile } from "@/lib/reservas";

export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { clientScope } = guard.ctx;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") ?? "";
  const executiveId = searchParams.get("executiveId");

  const where: Record<string, unknown> = { ...clientScope };

  if (executiveId && !clientScope.executiveId) {
    where.executiveId = executiveId;
  }

  const clients = await prisma.client.findMany({
    where: {
      ...where,
      user: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { rut: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
    },
    include: {
      user: { select: { id: true, name: true, email: true, rut: true, isActive: true } },
      executive: { select: { id: true, name: true } },
      projects: { include: { status: true } },
      _count: { select: { documents: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(clients);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("clients.create");
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { name, rut, email, phone, executiveId, buyerProfile } = body;

    if (!name || !rut || !email) {
      return NextResponse.json(
        { error: "Nombre, RUT y email son requeridos" },
        { status: 400 }
      );
    }

    if (!validateRut(rut)) {
      return NextResponse.json({ error: "RUT inválido" }, { status: 400 });
    }

    const normalized = normalizeRut(rut);
    // El cliente crea su clave con el link de activación; mientras tanto queda una clave aleatoria
    // que nadie conoce (antes eran los últimos 6 dígitos del RUT, fáciles de adivinar).
    const hashed = await hashPassword(randomBytes(24).toString("base64url"));

    const user = await prisma.user.create({
      data: {
        rut: normalized,
        name,
        email,
        password: hashed,
        role: "CLIENT",
        client: {
          create: {
            phone: phone ?? null,
            buyerProfile: isBuyerProfile(buyerProfile) ? buyerProfile : null,
            executiveId: guard.ctx.can("clients.view_all")
              ? executiveId ?? null
              : guard.ctx.session.userId,
          },
        },
      },
      include: { client: true },
    });

    try {
      if (user.client) await sendClientWelcome(user.client.id, guard.ctx.session.userId);
    } catch (emailErr) {
      console.error("Email error:", emailErr);
    }

    const { password: _omit, activationTokenHash: _token, ...safeUser } = user;
    void _omit;
    void _token;
    return NextResponse.json(safeUser, { status: 201 });
  } catch (error: unknown) {
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json(
        { error: "Ya existe un cliente con ese RUT o email" },
        { status: 409 }
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 });
  }
}
