import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";

/**
 * Contenidos de capacitación del perfil del usuario. Un administrador ve todos y puede
 * elegir el perfil con ?role=.
 */
export async function GET(req: Request) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const myRole = guard.ctx.session.role;
  const isAdmin = myRole === "SUPER_ADMIN" || myRole === "ADMIN";
  const asked = new URL(req.url).searchParams.get("role");
  const role = isAdmin && asked && (STAFF_ROLES as readonly string[]).includes(asked) ? (asked as StaffRole) : null;

  const where = role
    ? { trainingRoles: { has: role as Role } }
    : isAdmin
    ? { NOT: { trainingRoles: { isEmpty: true } } }
    : { trainingRoles: { has: (myRole === "EXECUTIVE" ? "SALES_ADVISOR" : myRole) as Role } };

  const items = await prisma.contentItem.findMany({
    where: { ...where, isActive: true },
    select: { id: true, code: true, title: true, type: true, description: true, url: true, fileUrl: true, fileName: true, trainingRoles: true, updatedAt: true },
    orderBy: [{ code: "asc" }, { title: "asc" }],
  });
  return NextResponse.json({ role: role ?? myRole, isAdmin, items });
}
