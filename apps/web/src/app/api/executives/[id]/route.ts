import { NextRequest, NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

/** Solo se editan usuarios del equipo; al superadministrador solo lo edita otro superadministrador. */
async function findEditable(id: string, requesterRole: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
  if (!user || user.role === "CLIENT") return null;
  if (user.role === "SUPER_ADMIN" && requesterRole !== "SUPER_ADMIN") return null;
  return user;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("users.manage");
  if (!guard.ok) return guard.response;
  const { session } = guard.ctx;

  const { id } = await params;
  const target = await findEditable(id, session.role);
  if (!target) return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });

  const body = await req.json();
  const { name, email, isActive, role, password } = body;

  if (role !== undefined) {
    if (target.role === "SUPER_ADMIN" || !STAFF_ROLES.includes(role as StaffRole)) {
      return NextResponse.json({ error: "Perfil inválido" }, { status: 400 });
    }
  }
  if (id === session.userId && (isActive === false || role !== undefined)) {
    return NextResponse.json(
      { error: "No puedes desactivarte ni cambiar tu propio perfil" },
      { status: 400 }
    );
  }
  if (password !== undefined && (typeof password !== "string" || password.length < 6)) {
    return NextResponse.json(
      { error: "La contraseña debe tener al menos 6 caracteres" },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: name ?? undefined,
        email: email ? String(email).trim().toLowerCase() : undefined,
        isActive: isActive ?? undefined,
        role: role ? (role as Role) : undefined,
        password: password ? await hashPassword(password) : undefined,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    return NextResponse.json(updated);
  } catch (error: unknown) {
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json({ error: "Ya existe un usuario con ese email" }, { status: 409 });
    }
    console.error(error);
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("users.manage");
  if (!guard.ok) return guard.response;
  const { session } = guard.ctx;

  const { id } = await params;
  if (id === session.userId) {
    return NextResponse.json({ error: "No puedes eliminar tu propio usuario" }, { status: 400 });
  }
  const target = await findEditable(id, session.role);
  if (!target) return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });

  try {
    await prisma.user.delete({ where: { id } });
  } catch {
    return NextResponse.json(
      { error: "El usuario tiene registros asociados; desactívalo en lugar de eliminarlo" },
      { status: 409 }
    );
  }
  return NextResponse.json({ ok: true });
}
