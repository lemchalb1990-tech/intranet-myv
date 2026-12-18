import { prisma } from "@/lib/db";
import { sendTemplateEmail } from "@/lib/email";

const fmt = (d: Date) =>
  d.toLocaleString("es-CL", {
    timeZone: "America/Santiago", weekday: "short", day: "2-digit", month: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });

/** ¿Ya llegó la hora de avisar? (vencimiento menos los minutos de anticipación) */
export function reminderDue(t: { dueAt: Date; remindMinutes: number | null }, now = new Date()) {
  if (t.remindMinutes === null) return false;
  return t.dueAt.getTime() - t.remindMinutes * 60000 <= now.getTime();
}

/**
 * Envía por correo los recordatorios que ya tocan. Cada tarea se "reserva" antes de
 * enviar (reminderSentAt), así dos procesos no mandan el mismo correo dos veces.
 */
export async function sendDueTaskReminders() {
  const now = new Date();
  const candidatas = await prisma.task.findMany({
    where: {
      status: { not: "HECHA" },
      notifyEmail: true,
      remindMinutes: { not: null },
      reminderSentAt: null,
      dueAt: { gte: new Date(now.getTime() - 24 * 3600000), lte: new Date(now.getTime() + 31 * 24 * 3600000) },
    },
    include: {
      assignedTo: { select: { name: true, email: true, isActive: true } },
      client: { select: { id: true, user: { select: { name: true } } } },
      unidad: { select: { name: true, unitNumber: true } },
    },
    take: 200,
  });

  let enviados = 0;
  for (const t of candidatas) {
    if (!reminderDue(t, now) || !t.assignedTo.isActive) continue;
    const claimed = await prisma.task.updateMany({ where: { id: t.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (!claimed.count) continue;
    const cliente = [t.client?.user.name, t.unidad && (t.unidad.unitNumber ? `${t.unidad.name} · ${t.unidad.unitNumber}` : t.unidad.name)]
      .filter(Boolean).join(" — ");
    try {
      await sendTemplateEmail(
        "RECORDATORIO_TAREA",
        t.assignedTo.email,
        {
          asignado: t.assignedTo.name.split(/\s+/)[0],
          tarea: t.title,
          cliente: cliente || "Sin cliente asociado",
          vence: fmt(t.dueAt),
          nota: t.note ?? "",
          link: `${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "")}/admin/tareas`,
        },
        { kind: "TASK_REMINDER", clientId: t.client?.id ?? null }
      );
      enviados++;
    } catch (e) {
      console.error("Recordatorio de tarea:", e);
    }
  }
  return enviados;
}
