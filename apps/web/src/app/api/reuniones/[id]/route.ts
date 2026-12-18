import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { assignableUserIds, canAccessTask } from "@/lib/tasks";
import { logAccess } from "@/lib/access-log";
import { sendMeetingSummaryEmail } from "@/lib/email";
import { PREFIJO_TAREA, cuandoLargo, santiago } from "@/lib/reuniones";

type Ctx = { params: Promise<{ id: string }> };
const CLIENTE = "CLIENTE";

/** Reunión (tarea "Reunión con …") con su cliente, unidad y el resumen si ya se registró. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessTask(guard.ctx, id))) return NextResponse.json({ error: "Reunión no encontrada" }, { status: 404 });
  const t = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true, title: true, note: true, dueAt: true, status: true, completedAt: true,
      assignedTo: { select: { id: true, name: true } },
      createdBy: { select: { role: true } },
      client: { select: { id: true, user: { select: { name: true, email: true } } } },
      unidad: { select: { id: true, name: true, unitNumber: true } },
    },
  });
  if (!t || !t.title.startsWith(PREFIJO_TAREA)) return NextResponse.json({ error: "Reunión no encontrada" }, { status: 404 });
  return NextResponse.json({
    ...t,
    motivo: t.title.split(": ").slice(1).join(": ") || "Reunión",
    cuando: cuandoLargo(t.dueAt),
    desdePortal: t.createdBy?.role === "CLIENT",
  });
}

/**
 * Guarda el resumen: cierra la reunión, crea las tareas acordadas (con recordatorio) y,
 * si se pide, envía el resumen al cliente con sus compromisos.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const { id } = await params;
  if (!(await canAccessTask(ctx, id))) return NextResponse.json({ error: "Reunión no encontrada" }, { status: 404 });
  const t = await prisma.task.findUnique({
    where: { id },
    select: { id: true, title: true, note: true, status: true, dueAt: true, clientId: true, unidadId: true, assignedToId: true, client: { select: { user: { select: { name: true, email: true } } } } },
  });
  if (!t || !t.title.startsWith(PREFIJO_TAREA)) return NextResponse.json({ error: "Reunión no encontrada" }, { status: 404 });
  if (t.status === "HECHA" && t.note?.includes("Resumen: ")) {
    return NextResponse.json({ error: "Esta reunión ya tiene su resumen registrado" }, { status: 409 });
  }

  const b = await req.json().catch(() => ({}));
  const resumen = typeof b.resumen === "string" ? b.resumen.trim().slice(0, 4000) : "";
  const observaciones = typeof b.observaciones === "string" ? b.observaciones.trim().slice(0, 2000) : "";
  if (!resumen) return NextResponse.json({ error: "Escribe el resumen de resultados" }, { status: 400 });

  const permitidos = await assignableUserIds(ctx);
  const filas = (Array.isArray(b.tareas) ? b.tareas : [])
    .map((r: Record<string, unknown>) => ({
      titulo: String(r.titulo ?? "").trim().slice(0, 200),
      responsable: String(r.responsable ?? ""),
      vence: typeof r.vence === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.vence) ? r.vence : null,
    }))
    .filter((r: { titulo: string; vence: string | null }) => r.titulo && r.vence)
    .slice(0, 20) as { titulo: string; responsable: string; vence: string }[];
  for (const f of filas) {
    if (f.responsable !== CLIENTE && !permitidos.has(f.responsable)) {
      return NextResponse.json({ error: `No puedes asignar la tarea "${f.titulo}" a ese responsable` }, { status: 403 });
    }
  }

  const me = await prisma.user.findUnique({ where: { id: ctx.session.userId }, select: { name: true } });
  const nota = [t.note, `Resumen: ${resumen}`, observaciones ? `Observaciones: ${observaciones}` : ""].filter(Boolean).join("\n\n").slice(0, 8000);
  const crear = b.crearTareas !== false;
  const venceA = (ymd: string) => santiago(ymd, "10:00");

  await prisma.$transaction([
    prisma.task.update({ where: { id }, data: { note: nota, status: "HECHA", completedAt: new Date() } }),
    ...(crear
      ? filas.map((f) =>
          prisma.task.create({
            data: {
              title: f.responsable === CLIENTE ? `Seguimiento: ${t.client?.user.name ?? "cliente"} debe ${f.titulo.charAt(0).toLowerCase()}${f.titulo.slice(1)}` : f.titulo,
              note: `Acordado en la reunión del ${cuandoLargo(t.dueAt)}.`,
              clientId: t.clientId,
              unidadId: t.unidadId,
              assignedToId: f.responsable === CLIENTE ? t.assignedToId : f.responsable,
              createdById: ctx.session.userId,
              dueAt: venceA(f.vence),
              remindMinutes: 24 * 60,
            },
          })
        )
      : []),
  ]);

  let emailError: string | null = null;
  if (b.enviarCliente && t.client) {
    try {
      const fmt = (ymd: string) => `${ymd.slice(8)}-${ymd.slice(5, 7)}-${ymd.slice(0, 4)}`;
      await sendMeetingSummaryEmail(
        t.client.user.email,
        {
          nombre: t.client.user.name,
          cuando: cuandoLargo(t.dueAt),
          motivo: t.title.split(": ").slice(1).join(": ") || "reunión",
          resumen,
          compromisos: filas.filter((f) => f.responsable === CLIENTE).map((f) => ({ titulo: f.titulo, vence: fmt(f.vence) })),
          asesor: me?.name ?? "Tu asesor",
        },
        { clientId: t.clientId, sentById: ctx.session.userId, sentByName: me?.name }
      );
    } catch (e) {
      emailError = (e as Error).message;
    }
  }
  await logAccess("MEETING_SUMMARY", { userId: ctx.session.userId, email: t.client?.user.email ?? null, detail: `${filas.length} tarea(s) acordada(s)` });
  return NextResponse.json({ ok: true, tareas: crear ? filas.length : 0, emailError });
}
