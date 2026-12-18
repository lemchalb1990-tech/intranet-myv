import { NextResponse } from "next/server";
import { getStaffContext } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { reminderDue } from "@/lib/task-reminders";

/** Para la campana: tareas propias abiertas que vencieron o cuyo recordatorio ya corre. */
export async function GET() {
  const ctx = await getStaffContext();
  if (!ctx) return NextResponse.json({ alertas: 0 }, { status: 401 });
  const now = new Date();
  const abiertas = await prisma.task.findMany({
    where: {
      assignedToId: ctx.session.userId,
      status: { not: "HECHA" },
      notifyPlatform: true,
      dueAt: { lte: new Date(now.getTime() + 31 * 24 * 3600000) },
    },
    select: { dueAt: true, remindMinutes: true },
  });
  const alertas = abiertas.filter((t) => t.dueAt <= now || reminderDue(t, now)).length;
  return NextResponse.json({ alertas });
}
