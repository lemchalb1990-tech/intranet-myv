import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOrCreateEstado, saveEstado } from "@/lib/estado-situacion-server";
import { SAFE_USER_SELECT } from "@/lib/safe-user";

async function myClient() {
  const session = await getSession();
  if (!session || session.role !== "CLIENT") return null;
  return prisma.client.findUnique({ where: { userId: session.userId }, include: { user: { select: SAFE_USER_SELECT } } });
}

async function recentChanges(estadoId: string) {
  return prisma.estadoSituacionChange.findMany({
    where: { estadoId },
    orderBy: { changedAt: "desc" },
    take: 40,
    select: { id: true, label: true, oldValue: true, newValue: true, changedByName: true, changedAt: true },
  });
}

export async function GET() {
  const client = await myClient();
  if (!client) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const estado = await getOrCreateEstado(client.id);
  return NextResponse.json({ data: estado.data, updatedAt: estado.updatedAt, completedAt: estado.completedAt, changes: await recentChanges(estado.id) });
}

export async function PUT(req: NextRequest) {
  const client = await myClient();
  if (!client) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const estado = await getOrCreateEstado(client.id);
  const body = await req.json();
  const { estado: saved, changes } = await saveEstado(
    estado.id,
    body.data,
    { id: client.userId, name: `${client.user.name} (cliente)` },
    { markCompleted: !!body.complete }
  );
  return NextResponse.json({ data: saved.data, updatedAt: saved.updatedAt, completedAt: saved.completedAt, savedChanges: changes, changes: await recentChanges(estado.id) });
}
