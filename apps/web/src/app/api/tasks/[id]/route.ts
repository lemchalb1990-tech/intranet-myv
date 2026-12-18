import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { TASK_INCLUDE, canAccessTask, assignableUserIds } from "@/lib/tasks";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const { id } = await params;
  if (!(await canAccessTask(ctx, id))) return NextResponse.json({ error: "Tarea no encontrada" }, { status: 404 });

  const b = await req.json().catch(() => ({}));
  const data: Record<string, unknown> = {};

  if (typeof b.title === "string") {
    if (!b.title.trim()) return NextResponse.json({ error: "Escribe la tarea" }, { status: 400 });
    data.title = b.title.trim().slice(0, 200);
  }
  if (b.note !== undefined) data.note = typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 2000) : null;
  if (b.dueAt !== undefined) {
    const d = new Date(b.dueAt);
    if (isNaN(d.getTime())) return NextResponse.json({ error: "Fecha y hora inválidas" }, { status: 400 });
    data.dueAt = d;
    data.reminderSentAt = null; // nueva fecha → nuevo recordatorio
  }
  if (b.remindMinutes !== undefined) {
    const r = b.remindMinutes === null || b.remindMinutes === "" ? null : Number(b.remindMinutes);
    if (r !== null && (!Number.isInteger(r) || r < 0 || r > 60 * 24 * 30)) {
      return NextResponse.json({ error: "Recordatorio inválido" }, { status: 400 });
    }
    data.remindMinutes = r;
    data.reminderSentAt = null;
  }
  if (typeof b.notifyEmail === "boolean") data.notifyEmail = b.notifyEmail;
  if (typeof b.notifyPlatform === "boolean") data.notifyPlatform = b.notifyPlatform;
  if (typeof b.assignedToId === "string") {
    if (!(await assignableUserIds(ctx)).has(b.assignedToId)) {
      return NextResponse.json({ error: "No puedes asignar tareas a ese usuario" }, { status: 403 });
    }
    data.assignedToId = b.assignedToId;
    data.reminderSentAt = null;
  }
  if (b.status !== undefined) {
    if (!["PENDIENTE", "EN_CURSO", "HECHA"].includes(b.status)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }
    data.status = b.status;
    data.completedAt = b.status === "HECHA" ? new Date() : null;
  }

  const task = await prisma.task.update({ where: { id }, data, include: TASK_INCLUDE });
  return NextResponse.json(task);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessTask(guard.ctx, id))) return NextResponse.json({ error: "Tarea no encontrada" }, { status: 404 });
  await prisma.task.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
