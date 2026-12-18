import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { logAccess } from "@/lib/access-log";
import { STAGE_LABEL, STAGES } from "@/lib/pipeline";
import { unidadLabel } from "@/lib/operacion";

type Ctx = { params: Promise<{ id: string }> };
const ESTADOS = ["ENVIADA", "RESPONDIDA", "APROBADA", "RECHAZADA"];
const n = (v: unknown, hi: number) => {
  if (v === null || v === "" || v === undefined) return null;
  const x = Number(v);
  return Number.isFinite(x) ? Math.min(hi, Math.max(0, x)) : null;
};

export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const s = await prisma.solicitudCredito.findUnique({
    where: { id },
    include: {
      entidad: true,
      ejecutivo: { select: { nombre: true } },
      unidad: { select: { id: true, name: true, unitNumber: true, type: true, etapa: true, client: { select: { id: true, phone: true, user: { select: { name: true, email: true } } } } } },
    },
  });
  if (!s || !(await canAccessUnidad(guard.ctx, s.unidadId))) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
  const { unidad, ...rest } = s;
  return NextResponse.json({
    ...rest,
    unidad: { id: unidad.id, label: unidadLabel(unidad), etapa: unidad.etapa },
    cliente: { id: unidad.client.id, name: unidad.client.user.name, email: unidad.client.user.email, phone: unidad.client.phone },
    puedeMover: guard.ctx.can("pipeline.move"),
  });
}

/**
 * Registra la respuesta de la entidad: estado, comentario y, si la aprueba, monto, tasa, plazo,
 * dividendo y condiciones. Con pasarAPromesa=true la operación avanza a Promesa.
 */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("pipeline.move");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const s = await prisma.solicitudCredito.findUnique({ where: { id }, include: { entidad: { select: { nombre: true } }, unidad: { select: { name: true, etapa: true, client: { select: { user: { select: { email: true } } } } } } } });
  if (!s || !(await canAccessUnidad(guard.ctx, s.unidadId))) return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const estado = ESTADOS.includes(b.estado) ? (b.estado as string) : s.estado;
  const data: Record<string, unknown> = { estado };
  if ("respuesta" in b) data.respuesta = b.respuesta ? String(b.respuesta).slice(0, 1000) : null;
  if (estado === "APROBADA") {
    data.aprobadoUF = n(b.aprobadoUF, 1e6) ?? s.aprobadoUF ?? s.montoUF;
    data.tasaAprobada = n(b.tasaAprobada, 0.3) ?? s.tasaAprobada;
    data.plazoAprobado = n(b.plazoAprobado, 40) ?? s.plazoAprobado ?? s.plazoAnios;
    data.dividendoUF = n(b.dividendoUF, 1e5) ?? s.dividendoUF;
    if ("condiciones" in b) data.condiciones = b.condiciones ? String(b.condiciones).slice(0, 1000) : null;
    if (!s.aprobadaAt) data.aprobadaAt = new Date();
  }
  const upd = await prisma.solicitudCredito.update({ where: { id }, data });
  const orden = (k: string) => STAGES.findIndex((x) => x.key === k);
  if (estado === "APROBADA" && b.pasarAPromesa && orden(s.unidad.etapa) < orden("PROMESA")) {
    await prisma.unidad.update({ where: { id: s.unidadId }, data: { etapa: "PROMESA", etapaDesde: new Date() } });
    await logAccess("PIPELINE_MOVE", { userId: guard.ctx.session.userId, email: s.unidad.client.user.email, detail: `${s.unidad.name}: ${STAGE_LABEL[s.unidad.etapa]} → ${STAGE_LABEL.PROMESA} (crédito aprobado por ${s.entidad.nombre})` });
  }
  if (estado !== s.estado) await logAccess("CREDIT_REQUEST_UPDATED", { userId: guard.ctx.session.userId, email: s.unidad.client.user.email, detail: `${s.entidad.nombre}: ${estado}` });
  return NextResponse.json(upd);
}
