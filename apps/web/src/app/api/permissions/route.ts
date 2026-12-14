import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getRolePermissions, requireStaff } from "@/lib/authz";
import { DEFAULT_PERMISSIONS, STAFF_ROLES, isPermission, type StaffRole } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

/** Matriz de permisos de todos los perfiles del equipo. */
export async function GET() {
  const guard = await requireStaff("permissions.manage");
  if (!guard.ok) return guard.response;

  const configs = await prisma.roleConfig.findMany();
  const matrix = await Promise.all(
    STAFF_ROLES.map(async (role) => ({
      role,
      customized: configs.some((c) => c.role === role),
      permissions: [...(await getRolePermissions(role))],
    }))
  );
  return NextResponse.json(matrix);
}

/** Guarda los permisos de un perfil, o vuelve a los de por defecto con { reset: true }. */
export async function PUT(req: NextRequest) {
  const guard = await requireStaff("permissions.manage");
  if (!guard.ok) return guard.response;
  const { session } = guard.ctx;

  const body = await req.json();
  const role = body.role as StaffRole;
  if (!STAFF_ROLES.includes(role)) {
    return NextResponse.json({ error: "Perfil inválido" }, { status: 400 });
  }

  if (body.reset) {
    await prisma.roleConfig.deleteMany({ where: { role: role as Role } });
    return NextResponse.json({ role, customized: false, permissions: DEFAULT_PERMISSIONS[role] });
  }

  if (!Array.isArray(body.permissions)) {
    return NextResponse.json({ error: "Permisos inválidos" }, { status: 400 });
  }
  const permissions = [...new Set((body.permissions as string[]).filter(isPermission))];

  // Evita que alguien se quite a sí mismo la administración de permisos.
  if (role === session.role && !permissions.includes("permissions.manage")) {
    return NextResponse.json(
      { error: "No puedes quitarle a tu propio perfil el permiso de administrar perfiles" },
      { status: 400 }
    );
  }

  const saved = await prisma.roleConfig.upsert({
    where: { role: role as Role },
    create: { role: role as Role, permissions, updatedById: session.userId },
    update: { permissions, updatedById: session.userId },
  });
  return NextResponse.json({ role, customized: true, permissions: saved.permissions });
}
