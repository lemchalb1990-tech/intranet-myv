// Usuarios del equipo (todos los perfiles menos Cliente).
// La ruta conserva el nombre "executives" por compatibilidad.
import { NextRequest, NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  _count: { select: { assignedClients: true } },
} as const;

export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const role = new URL(req.url).searchParams.get("role");
  const hideSuper = guard.ctx.session.role !== "SUPER_ADMIN";

  const users = await prisma.user.findMany({
    where: {
      role: role
        ? (role as Role)
        : { notIn: hideSuper ? ["CLIENT", "SUPER_ADMIN"] : ["CLIENT"] },
    },
    select: userSelect,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(users);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("users.manage");
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const { name, email, password } = body;
    const role: string = body.role ?? "OPERATOR";

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Nombre, email y contraseña son requeridos" },
        { status: 400 }
      );
    }

    if (!STAFF_ROLES.includes(role as StaffRole)) {
      return NextResponse.json({ error: "Perfil inválido" }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres" },
        { status: 400 }
      );
    }

    const hashed = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email: email.trim().toLowerCase(),
        password: hashed,
        role: role as Role,
      },
      select: userSelect,
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error: unknown) {
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json(
        { error: "Ya existe un usuario con ese email" },
        { status: 409 }
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 });
  }
}
