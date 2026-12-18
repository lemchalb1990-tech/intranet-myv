import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { normalizeRut } from "@/lib/rut";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Todos los Estados de Situación (de clientes y los recibidos por el link público).
 * Sin "clients.view_all" solo se ven los de los clientes asignados.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();

  const and: Prisma.EstadoSituacionWhereInput[] = [];
  if (!ctx.can("clients.view_all")) and.push({ client: ctx.clientScope });
  if (q) {
    const r = normalizeRut(q);
    and.push({
      OR: [
        ...(r.length >= 3 ? [{ rut: { contains: r } }] : []),
        { client: { user: { name: { contains: q, mode: "insensitive" as const } } } },
        { data: { path: ["titular", "nombre"], string_contains: q.toUpperCase() } },
      ],
    });
  }

  const estados = await prisma.estadoSituacion.findMany({
    where: { AND: and },
    select: {
      id: true, rut: true, data: true, completedAt: true, createdAt: true, updatedAt: true,
      client: { select: { id: true, user: { select: { name: true } }, executive: { select: { name: true } } } },
      _count: { select: { changes: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 300,
  });

  return NextResponse.json(
    estados
      .filter((e) => !e.rut.startsWith("sin-rut-") || e.client)
      .map((e) => {
        const t = (e.data as { titular?: { nombre?: string; email?: string } } | null)?.titular;
        return {
          id: e.id,
          rut: e.rut,
          nombre: e.client?.user.name ?? t?.nombre ?? "—",
          email: t?.email ?? null,
          cliente: e.client ? { id: e.client.id, ejecutivo: e.client.executive?.name ?? null } : null,
          completedAt: e.completedAt,
          createdAt: e.createdAt,
          updatedAt: e.updatedAt,
          cambios: e._count.changes,
        };
      })
  );
}
