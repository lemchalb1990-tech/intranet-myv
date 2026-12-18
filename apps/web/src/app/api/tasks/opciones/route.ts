import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { ROLE_LABELS, type AnyRole } from "@/lib/permissions";

/** Datos para el formulario de tareas: clientes con sus unidades y a quién se puede asignar. */
export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;

  const [clients, users] = await Promise.all([
    prisma.client.findMany({
      where: ctx.clientScope,
      select: {
        id: true,
        user: { select: { name: true } },
        projects: { select: { id: true, name: true, unitNumber: true, type: true } },
      },
      orderBy: { user: { name: "asc" } },
      take: 1000,
    }),
    ctx.can("tasks.view_all")
      ? prisma.user.findMany({
          where: { isActive: true, role: { not: "CLIENT" } },
          select: { id: true, name: true, role: true },
          orderBy: { name: "asc" },
        })
      : prisma.user.findMany({ where: { id: ctx.session.userId }, select: { id: true, name: true, role: true } }),
  ]);

  return NextResponse.json({
    me: ctx.session.userId,
    verEquipo: ctx.can("tasks.view_all"),
    clients: clients.map((c) => ({ id: c.id, name: c.user.name, unidades: c.projects })),
    users: users.map((u) => ({ id: u.id, name: u.name, perfil: ROLE_LABELS[u.role as AnyRole] ?? u.role })),
  });
}
