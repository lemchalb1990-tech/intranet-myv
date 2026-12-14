import { randomBytes } from "crypto";
import { prisma } from "./db";
import { diff, sanitize, type EstadoData } from "./estado-situacion";
import type { Prisma } from "@/generated/prisma/client";
import { SAFE_USER_SELECT } from "@/lib/safe-user";

/** Estado de Situación del cliente: uno por RUT. Si ya existe para el RUT, se reutiliza. */
export async function getOrCreateEstado(clientId: string) {
  const existing = await prisma.estadoSituacion.findUnique({ where: { clientId } });
  if (existing) return existing;

  const client = await prisma.client.findUnique({ where: { id: clientId }, include: { user: { select: SAFE_USER_SELECT } } });
  if (!client) throw new Error("Cliente no encontrado");
  const rut = client.user.rut ?? `sin-rut-${client.id}`;

  const byRut = await prisma.estadoSituacion.findUnique({ where: { rut } });
  if (byRut) {
    return prisma.estadoSituacion.update({ where: { id: byRut.id }, data: { clientId } });
  }

  const initial: EstadoData = {
    titular: {
      nombre: client.user.name.toUpperCase(),
      rut: client.user.rut ?? "",
      email: client.user.email,
      celular: client.phone ?? "",
    },
  };
  return prisma.estadoSituacion.create({
    data: { rut, clientId, data: initial as Prisma.InputJsonValue },
  });
}

export function newShareToken() {
  return randomBytes(24).toString("base64url");
}

/** Guarda una nueva versión y registra campo por campo lo que cambió. */
export async function saveEstado(
  estadoId: string,
  input: unknown,
  actor: { id?: string | null; name: string },
  opts: { markCompleted?: boolean } = {}
) {
  const current = await prisma.estadoSituacion.findUniqueOrThrow({ where: { id: estadoId } });
  const next = sanitize(input);
  const changes = diff((current.data ?? {}) as EstadoData, next);

  const [updated] = await prisma.$transaction([
    prisma.estadoSituacion.update({
      where: { id: estadoId },
      data: {
        data: next as Prisma.InputJsonValue,
        completedAt: opts.markCompleted ? new Date() : undefined,
      },
    }),
    prisma.estadoSituacionChange.createMany({
      data: changes.map((c) => ({
        estadoId,
        field: c.field,
        label: c.label,
        oldValue: c.oldValue,
        newValue: c.newValue,
        changedById: actor.id ?? null,
        changedByName: actor.name,
      })),
    }),
  ]);
  return { estado: updated, changes: changes.length };
}

export async function estadoWithHistory(estadoId: string) {
  return prisma.estadoSituacion.findUnique({
    where: { id: estadoId },
    include: { changes: { orderBy: { changedAt: "desc" }, take: 300 } },
  });
}
