import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { currentClient } from "@/lib/portal-client";
import { logAccess } from "@/lib/access-log";
import { sendMeetingRequestEmail } from "@/lib/email";
import { DURACION_MIN, HORAS, MOTIVOS, PREFIJO_TAREA, cuandoLargo, esFeriado, lunes, santiago, sumarDias, ymd } from "@/lib/reuniones";

const HORA_MS = 3600000;

/** Semana de horarios del asesor (?semana=AAAA-MM-DD), las propiedades del cliente y sus reuniones próximas. */
export async function GET(req: NextRequest) {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const now = new Date();
  const pedida = req.nextUrl.searchParams.get("semana");
  const inicio = lunes(pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : ymd(now));
  const dias = [0, 1, 2, 3, 4].map((i) => sumarDias(inicio, i));
  const desde = santiago(dias[0], "00:00");
  const hasta = santiago(sumarDias(inicio, 5), "00:00");

  const [ocupadas, unidades, mias] = await Promise.all([
    c.executiveId
      ? prisma.task.findMany({ where: { assignedToId: c.executiveId, status: { not: "HECHA" }, dueAt: { gte: desde, lt: hasta } }, select: { dueAt: true } })
      : Promise.resolve([]),
    prisma.unidad.findMany({ where: { clientId: c.id }, select: { id: true, name: true, unitNumber: true }, orderBy: { createdAt: "asc" } }),
    prisma.task.findMany({
      where: { clientId: c.id, title: { startsWith: PREFIJO_TAREA }, status: { not: "HECHA" }, dueAt: { gte: now } },
      select: { id: true, title: true, dueAt: true },
      orderBy: { dueAt: "asc" },
      take: 5,
    }),
  ]);

  const semana = dias.map((fecha) => ({
    fecha,
    feriado: esFeriado(fecha),
    slots: HORAS.map((hora) => {
      const t = santiago(fecha, hora).getTime();
      const ocupado = ocupadas.some((o) => Math.abs(o.dueAt.getTime() - t) < HORA_MS);
      return { hora, estado: t < now.getTime() + HORA_MS || esFeriado(fecha) ? "pasado" : ocupado || !c.executiveId ? "ocupado" : "libre" };
    }),
  }));

  return NextResponse.json({
    semana: inicio,
    hoy: ymd(now),
    asesor: c.executive?.name ?? null,
    dias: semana,
    unidades: unidades.map((u) => ({ id: u.id, label: [u.unitNumber, u.name].filter(Boolean).join(" · ") })),
    motivos: MOTIVOS,
    proximas: mias.map((m) => ({ id: m.id, motivo: m.title.split(": ").slice(1).join(": ") || m.title, cuando: cuandoLargo(m.dueAt) })),
  });
}

/** Solicita una reunión: queda como tarea del asesor (con recordatorio 1 h antes) y le llega un correo. */
export async function POST(req: NextRequest) {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!c.executiveId || !c.executive) return NextResponse.json({ error: "Aún no tienes un asesor asignado. Escríbenos y te contactamos." }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const fecha = typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : null;
  const hora = (HORAS as readonly string[]).includes(b.hora) ? (b.hora as string) : null;
  const motivo = (MOTIVOS as readonly string[]).includes(b.motivo) ? (b.motivo as string) : null;
  if (!fecha || !hora || !motivo) return NextResponse.json({ error: "Elige un horario y un motivo" }, { status: 400 });

  const at = santiago(fecha, hora);
  const dow = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  if (dow === 0 || dow === 6 || esFeriado(fecha) || at.getTime() < Date.now() + HORA_MS) {
    return NextResponse.json({ error: "Ese horario ya no está disponible" }, { status: 400 });
  }
  const choque = await prisma.task.count({
    where: { assignedToId: c.executiveId, status: { not: "HECHA" }, dueAt: { gt: new Date(at.getTime() - HORA_MS), lt: new Date(at.getTime() + HORA_MS) } },
  });
  if (choque) return NextResponse.json({ error: "Ese horario se acaba de ocupar. Elige otro." }, { status: 409 });

  const unidad = typeof b.unidadId === "string" ? await prisma.unidad.findFirst({ where: { id: b.unidadId, clientId: c.id }, select: { id: true, name: true, unitNumber: true } }) : null;
  const unidadLabel = unidad ? [unidad.unitNumber, unidad.name].filter(Boolean).join(" · ") : null;
  const nota = (typeof b.nota === "string" ? b.nota.trim().slice(0, 500) : "") || null;

  const task = await prisma.task.create({
    data: {
      title: `${PREFIJO_TAREA} ${c.user.name}: ${motivo}`,
      note: [`Solicitada por el cliente desde el portal (${DURACION_MIN} min).`, unidadLabel ? `Propiedad: ${unidadLabel}.` : "", nota ?? ""].filter(Boolean).join(" "),
      clientId: c.id,
      unidadId: unidad?.id ?? null,
      assignedToId: c.executiveId,
      createdById: c.user.id,
      dueAt: at,
      remindMinutes: 60,
    },
    select: { id: true },
  });
  const cuando = cuandoLargo(at);
  await logAccess("MEETING_REQUESTED", { userId: c.user.id, email: c.user.email, detail: `${motivo} · ${cuando}` });
  await sendMeetingRequestEmail(c.executive.email, { asesor: c.executive.name, cliente: c.user.name, motivo, cuando, unidad: unidadLabel, clientId: c.id }, { clientId: c.id }).catch(() => {});
  return NextResponse.json({ ok: true, id: task.id, cuando });
}
