import { prisma } from "@/lib/db";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";

/** Perfiles que puede asignar quien hace la solicitud: solo un superadministrador nombra a otro. */
export function canAssignRole(requesterRole: string, role: unknown): boolean {
  if (role === "SUPER_ADMIN") return requesterRole === "SUPER_ADMIN";
  return typeof role === "string" && STAFF_ROLES.includes(role as StaffRole);
}

/** ¿Es el último superadministrador activo? (no se puede quitar ni desactivar) */
export async function isLastActiveSuperAdmin(userId: string) {
  const others = await prisma.user.count({
    where: { role: "SUPER_ADMIN", isActive: true, id: { not: userId } },
  });
  return others === 0;
}

export function isValidEmail(v: unknown): v is string {
  return typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}
