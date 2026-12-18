import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canAccessClient, canAccessUnidad } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { TASK_INCLUDE, taskScope, assignableUserIds } from "@/lib/tasks";
import type { Prisma } from "@/generated/prisma/client";

/** Lista de tareas. Filtros: ?vista=mias|equipo, ?estado=, ?clientId=, ?unidadId= */
export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const sp = new URL(req.url).searchParams;

  const where: Prisma.TaskWhereInput = { AND: [taskScope(ctx)] };
  const and = where.AND as Prisma.TaskWhereInput[];
  if (sp.get("vista") === "mias") and.push({ assignedToId: ctx.session.userId });
  const estado = sp.get("estado");
  if (estado === "abiertas") and.push({ status: { not: "HECHA" } });
  else if (estado === "PENDIENTE" || estado === "EN_CURSO" || estado === "HECHA") and.push({ status: estado });
  if (sp.get("clientId")) and.push({ clientId: sp.get("clientId")! });
  if (sp.get("unidadId")) and.push({ unidadId: sp.get("unidadId")! });

  const tasks = await prisma.task.findMany({
    where,
    include: TASK_INCLUDE,
    orderBy: [{ status: "asc" }, { dueAt: "asc" }],
    take: 300,
  });
  return NextResponse.json(tasks);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const b = await req.json().catch(() => ({}));

  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title) return NextResponse.json({ error: "Escribe la tarea" }, { status: 400 });
  const dueAt = new Date(b.dueAt);
  if (isNaN(dueAt.getTime())) return NextResponse.json({ error: "Fecha y hora inválidas" }, { status: 400 });

  const assignedToId = typeof b.assignedToId === "string" && b.assignedToId ? b.assignedToId : ctx.session.userId;
  if (!(await assignableUserIds(ctx)).has(assignedToId)) {
    return NextResponse.json({ error: "No puedes asignar tareas a ese usuario" }, { status: 403 });
  }

  let clientId: string | null = typeof b.clientId === "string" && b.clientId ? b.clientId : null;
  const unidadId: string | null = typeof b.unidadId === "string" && b.unidadId ? b.unidadId : null;
  if (unidadId) {
    if (!(await canAccessUnidad(ctx, unidadId))) return NextResponse.json({ error: "Unidad no encontrada" }, { status: 404 });
    const u = await prisma.unidad.findUnique({ where: { id: unidadId }, select: { clientId: true } });
    clientId = u?.clientId ?? clientId;
  }
  if (clientId && !(await prisma.client.count({ where: { id: clientId } }))) clientId = null;
  if (clientId && !(await canAccessClient(ctx, clientId))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  const remind = b.remindMinutes === null || b.remindMinutes === undefined || b.remindMinutes === "" ? null : Number(b.remindMinutes);
  if (remind !== null && (!Number.isInteger(remind) || remind < 0 || remind > 60 * 24 * 30)) {
    return NextResponse.json({ error: "Recordatorio inválido" }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      title: title.slice(0, 200),
      note: typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 2000) : null,
      clientId,
      unidadId,
      assignedToId,
      createdById: ctx.session.userId,
      dueAt,
      remindMinutes: remind,
      notifyEmail: b.notifyEmail !== false,
      notifyPlatform: b.notifyPlatform !== false,
    },
    include: TASK_INCLUDE,
  });
  return NextResponse.json(task, { status: 201 });
}
