import { NextRequest, NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { logAccess } from "@/lib/access-log";
import { isStrongPassword } from "@/lib/password-rules";
import { canAssignRole, isLastActiveSuperAdmin, isValidEmail } from "@/lib/team-rules";
import type { Role } from "@/generated/prisma/enums";

/** Solo se editan usuarios del equipo; al superadministrador solo lo edita otro superadministrador. */
async function findEditable(id: string, requesterRole: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, email: true, name: true, isActive: true },
  });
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

  const body = await req.json().catch(() => ({}));
  const { name, email, isActive, role, password } = body as Record<string, unknown>;
  const roleChanges = role !== undefined && role !== target.role;

  if (roleChanges && !canAssignRole(session.role, role)) {
    return NextResponse.json({ error: "Perfil inválido o sin permiso para asignarlo" }, { status: 400 });
  }
  if (id === session.userId && (isActive === false || roleChanges)) {
    return NextResponse.json({ error: "No puedes desactivarte ni cambiar tu propio perfil" }, { status: 400 });
  }
  if (target.role === "SUPER_ADMIN" && (roleChanges || isActive === false) && (await isLastActiveSuperAdmin(id))) {
    return NextResponse.json({ error: "Debe quedar al menos un superadministrador activo" }, { status: 400 });
  }
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return NextResponse.json({ error: "El nombre no puede quedar vacío" }, { status: 400 });
  }
  if (email !== undefined && !isValidEmail(email)) {
    return NextResponse.json({ error: "Correo inválido" }, { status: 400 });
  }
  if (password !== undefined && (typeof password !== "string" || !isStrongPassword(password))) {
    return NextResponse.json(
      { error: "La clave debe tener al menos 10 caracteres, una mayúscula y un número" },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: typeof name === "string" ? name.trim() : undefined,
        email: typeof email === "string" ? email.trim().toLowerCase() : undefined,
        isActive: typeof isActive === "boolean" ? isActive : undefined,
        role: roleChanges ? (role as Role) : undefined,
        ...(typeof password === "string"
          ? { password: await hashPassword(password), passwordChangedAt: new Date() }
          : {}),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    const cambios = [
      typeof name === "string" && name.trim() !== target.name && "nombre",
      typeof email === "string" && email.trim().toLowerCase() !== target.email && `correo (${target.email} → ${updated.email})`,
      roleChanges && `perfil (${target.role} → ${updated.role})`,
      typeof isActive === "boolean" && isActive !== target.isActive && (isActive ? "activado" : "desactivado"),
      typeof password === "string" && "clave",
    ].filter(Boolean);
    if (cambios.length) {
      await logAccess("USER_UPDATED", { userId: session.userId, email: updated.email, detail: cambios.join(", ") });
    }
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
  if (target.role === "SUPER_ADMIN" && (await isLastActiveSuperAdmin(id))) {
    return NextResponse.json({ error: "Debe quedar al menos un superadministrador activo" }, { status: 400 });
  }

  try {
    await prisma.user.delete({ where: { id } });
  } catch {
    return NextResponse.json(
      { error: "El usuario tiene registros asociados; desactívalo en lugar de eliminarlo" },
      { status: 409 }
    );
  }
  await logAccess("USER_DELETED", { userId: session.userId, email: target.email, detail: target.name });
  return NextResponse.json({ ok: true });
}
