// Link compartible del Estado de Situación: permite completarlo sin iniciar sesión.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { saveEstado } from "@/lib/estado-situacion-server";
import { logAccess } from "@/lib/access-log";

type Ctx = { params: Promise<{ token: string }> };

async function byToken(token: string) {
  if (!token || token.length < 20) return null;
  return prisma.estadoSituacion.findUnique({
    where: { shareToken: token },
    include: { client: { include: { user: { select: { name: true } } } } },
  });
}

async function recentChanges(estadoId: string) {
  return prisma.estadoSituacionChange.findMany({
    where: { estadoId },
    orderBy: { changedAt: "desc" },
    take: 40,
    select: { id: true, label: true, oldValue: true, newValue: true, changedByName: true, changedAt: true },
  });
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { token } = await params;
  const estado = await byToken(token);
  if (!estado) return NextResponse.json({ error: "Link inválido o vencido" }, { status: 404 });
  await logAccess("OPEN_ESTADO_SITUACION_LINK", { detail: `estado ${estado.id}` });
  return NextResponse.json({
    data: estado.data,
    clientName: estado.client?.user.name ?? null,
    updatedAt: estado.updatedAt,
    completedAt: estado.completedAt,
    changes: await recentChanges(estado.id),
  });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { token } = await params;
  const estado = await byToken(token);
  if (!estado) return NextResponse.json({ error: "Link inválido o vencido" }, { status: 404 });
  const body = await req.json();
  if (!body.consent) {
    return NextResponse.json({ error: "Debes aceptar el uso de tus datos para continuar" }, { status: 400 });
  }
  const titular = (estado.data as { titular?: { nombre?: string } } | null)?.titular;
  const name = estado.client?.user.name ?? titular?.nombre ?? "Cliente";
  const { estado: saved, changes } = await saveEstado(
    estado.id,
    body.data,
    { id: null, name: `${name} (link)` },
    { markCompleted: !!body.complete }
  );
  await logAccess("SAVE_ESTADO_SITUACION_LINK", { detail: `estado ${estado.id}, ${changes} cambios` });
  return NextResponse.json({ data: saved.data, updatedAt: saved.updatedAt, completedAt: saved.completedAt, savedChanges: changes, changes: await recentChanges(estado.id) });
}
