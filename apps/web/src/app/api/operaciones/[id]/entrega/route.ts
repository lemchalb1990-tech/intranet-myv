import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { logAccess } from "@/lib/access-log";
import { sendDeliveryEmail } from "@/lib/email";
import { unidadLabel } from "@/lib/operacion";
import { santiago, cuandoLargo } from "@/lib/reuniones";
import type { Prisma } from "@/generated/prisma/client";

type Ctx = { params: Promise<{ id: string }> };
const TIPOS = ["INMEDIATA", "FUTURA", "BLANCO"];
const REGALO = ["LISTO", "POR_COMPRAR", "NO"];

/**
 * Guarda los datos de la entrega y, según los avisos marcados: correo al cliente con fecha, hora y lugar,
 * recordatorio al asesor un día antes y tarea "Coordinar regalo".
 */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("pipeline.move");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const u = await prisma.unidad.findUnique({
    where: { id },
    select: { id: true, name: true, unitNumber: true, type: true, entrega: true, clientId: true, client: { select: { executiveId: true, user: { select: { name: true, email: true } } } } },
  });
  if (!u) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const fecha = typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : null;
  const hora = typeof b.hora === "string" && /^\d{2}:\d{2}$/.test(b.hora) ? b.hora : null;
  const lugar = String(b.lugar ?? "").trim().slice(0, 200);
  const prev = (u.entrega ?? {}) as Record<string, unknown>;
  const entrega = {
    ...prev,
    tipo: TIPOS.includes(b.tipo) ? b.tipo : "INMEDIATA",
    fecha, hora, lugar,
    quien: String(b.quien ?? "").trim().slice(0, 200) || null,
    comentario: String(b.comentario ?? "").trim().slice(0, 2000) || null,
    regalos: (Array.isArray(b.regalos) ? b.regalos : []).slice(0, 20).map((r: Record<string, unknown>) => ({
      nombre: String(r.nombre ?? "").trim().slice(0, 120), estado: REGALO.includes(String(r.estado)) ? r.estado : "NO",
    })).filter((r: { nombre: string }) => r.nombre),
  };
  const avisos = { correo: !!b.avisoCorreo, recordatorio: !!b.avisoRecordatorio, regalo: !!b.tareaRegalo };
  if ((avisos.correo || avisos.recordatorio) && (!fecha || !hora || !lugar)) {
    return NextResponse.json({ error: "Para avisar, completa fecha, hora y lugar" }, { status: 400 });
  }
  const at = fecha && hora ? santiago(fecha, hora) : null;
  const responsable = u.client.executiveId ?? guard.ctx.session.userId;
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  const label = unidadLabel(u);
  const hechos: string[] = [];

  if (avisos.correo && at) {
    try {
      await sendDeliveryEmail(u.client.user.email, { nombre: u.client.user.name, propiedad: label, cuando: cuandoLargo(at).replace(/ a \d{2}:\d{2}$/, ""), lugar, quien: entrega.quien, asesor: me?.name ?? "Tu asesor" }, { clientId: u.clientId, sentById: guard.ctx.session.userId, sentByName: me?.name });
      hechos.push("correo al cliente");
      (entrega as Record<string, unknown>).avisadoAt = new Date().toISOString();
    } catch (e) {
      return NextResponse.json({ error: `No se pudo enviar el correo: ${(e as Error).message}` }, { status: 502 });
    }
  }
  if (avisos.recordatorio && at) {
    await prisma.task.create({ data: { title: `Entrega de ${label} a ${u.client.user.name}`, note: `${lugar}${entrega.quien ? ` · ${entrega.quien}` : ""}`, clientId: u.clientId, unidadId: id, assignedToId: responsable, createdById: guard.ctx.session.userId, dueAt: at, remindMinutes: 24 * 60 } });
    hechos.push("recordatorio 1 día antes");
  }
  const porComprar = entrega.regalos.filter((r: { estado: string }) => r.estado === "POR_COMPRAR");
  if (avisos.regalo && porComprar.length) {
    const vence = at ? new Date(at.getTime() - 2 * 86400000) : new Date(Date.now() + 2 * 86400000);
    await prisma.task.create({ data: { title: `Coordinar regalo de entrega · ${u.client.user.name}`, note: porComprar.map((r: { nombre: string }) => r.nombre).join(", "), clientId: u.clientId, unidadId: id, assignedToId: responsable, createdById: guard.ctx.session.userId, dueAt: vence, remindMinutes: 24 * 60 } });
    hechos.push("tarea de regalo");
  }
  await prisma.unidad.update({ where: { id }, data: { entrega: entrega as unknown as Prisma.InputJsonValue } });
  await logAccess("DELIVERY_SAVED", { userId: guard.ctx.session.userId, email: u.client.user.email, detail: `${label}${hechos.length ? `: ${hechos.join(", ")}` : ""}` });
  return NextResponse.json({ ok: true, entrega, hechos });
}
