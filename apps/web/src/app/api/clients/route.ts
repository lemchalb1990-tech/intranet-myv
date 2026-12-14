import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { normalizeRut, validateRut, getDefaultPassword, formatRut } from "@/lib/rut";
import { sendWelcomeEmail } from "@/lib/email";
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
    const defaultPassword = getDefaultPassword(normalized);
    const hashed = await hashPassword(defaultPassword);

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
      await sendWelcomeEmail(email, name, formatRut(normalized), defaultPassword, {
        clientId: user.client?.id,
        sentById: guard.ctx.session.userId,
      });
    } catch (emailErr) {
      console.error("Email error:", emailErr);
    }

    const { password: _omit, ...safeUser } = user;
    void _omit;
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
