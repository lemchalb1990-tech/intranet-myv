import { prisma } from "@/lib/db";
import type { StaffContext } from "@/lib/authz";
import type { Prisma } from "@/generated/prisma/client";

export const TASK_INCLUDE = {
  assignedTo: { select: { id: true, name: true, role: true } },
  createdBy: { select: { id: true, name: true } },
  client: { select: { id: true, user: { select: { name: true } } } },
  unidad: { select: { id: true, name: true, unitNumber: true, type: true, proyecto: { select: { name: true } } } },
} satisfies Prisma.TaskInclude;

/**
 * Tareas que puede ver el usuario: todas con "tasks.view_all"; si no, las suyas
 * (asignadas o creadas por él) y las de los clientes que tiene asignados.
 */
export function taskScope(ctx: StaffContext): Prisma.TaskWhereInput {
  if (ctx.can("tasks.view_all")) return {};
  const me = ctx.session.userId;
  return {
    OR: [{ assignedToId: me }, { createdById: me }, { client: { executiveId: me } }],
  };
}

/** ¿Puede ver/editar esta tarea? */
export async function canAccessTask(ctx: StaffContext, id: string) {
  const t = await prisma.task.findFirst({ where: { id, ...taskScope(ctx) }, select: { id: true } });
  return !!t;
}

/** Usuarios del equipo a los que se puede asignar (activos y no clientes). */
export async function assignableUserIds(ctx: StaffContext): Promise<Set<string>> {
  if (!ctx.can("tasks.view_all")) return new Set([ctx.session.userId]);
  const users = await prisma.user.findMany({
    where: { isActive: true, role: { not: "CLIENT" } },
    select: { id: true },
  });
  return new Set(users.map((u) => u.id));
}
