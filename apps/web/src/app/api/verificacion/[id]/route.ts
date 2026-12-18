import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { logAccess } from "@/lib/access-log";
import { contentLink } from "@/lib/requirements";
import { sendDocumentListEmail } from "@/lib/email";
import { STAGE_LABEL, STAGES } from "@/lib/pipeline";
import { resumen, type EstadoData } from "@/lib/estado-situacion";

type Ctx = { params: Promise<{ id: string }> };

/** Verificación final de documentos de una operación (unidad): documentos, datos declarados y etapa. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("documents.review");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });

  const u = await prisma.unidad.findUnique({
    where: { id },
    select: {
      id: true, name: true, unitNumber: true, etapa: true, etapaDesde: true, createdAt: true,
      client: {
        select: {
          id: true,
          user: { select: { name: true, rut: true } },
          executive: { select: { name: true } },
          estadoSituacion: { select: { data: true } },
        },
      },
      documents: {
        where: { kind: "REQUESTED" },
        orderBy: [{ phase: "asc" }, { createdAt: "asc" }],
        select: {
          id: true, title: true, status: true, fileName: true, fileUrl: true, fileType: true, phase: true,
          requestNote: true, reviewNote: true, uploadedAt: true, reviewedAt: true,
          reviewedBy: { select: { name: true } },
          requirement: { select: { content: { select: { id: true, url: true, fileUrl: true, title: true } } } },
        },
      },
    },
  });
  if (!u) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });

  const data = (u.client.estadoSituacion?.data ?? {}) as EstadoData;
  const r = resumen(data);
  const stage = STAGES.find((s) => s.key === u.etapa);
  return NextResponse.json({
    unidad: { id: u.id, name: u.name, unitNumber: u.unitNumber, etapa: u.etapa, etapaLabel: STAGE_LABEL[u.etapa], etapaDesde: u.etapaDesde ?? u.createdAt, slaDays: stage?.slaDays ?? 0 },
    cliente: { id: u.client.id, name: u.client.user.name, rut: u.client.user.rut, gestor: u.client.executive?.name ?? null },
    declarado: {
      empleador: data.titular?.empleador || null,
      rentaTitular: r.ingresoTitular,
      rentaCodeudor: data.tieneCodeudor ? r.ingresoCodeudor : null,
      bonos: Number(String(data.ingresos?.titular?.bonos ?? "").replace(/\D/g, "")) || 0,
      cargaMensual: r.cargaMensual,
    },
    documentos: u.documents.map((d) => ({ ...d, guia: contentLink(d.requirement?.content) ?? null, requirement: undefined })),
  });
}

/**
 * action=aprobar: todos los documentos aprobados → la operación pasa a Precalificación.
 * action=devolver: correo al cliente con los documentos observados o pendientes y la operación vuelve a Llenado.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("documents.review");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const { action } = await req.json().catch(() => ({}));

  const u = await prisma.unidad.findUnique({
    where: { id },
    select: {
      name: true, etapa: true, clientId: true,
      client: { select: { user: { select: { name: true, email: true } } } },
      documents: { where: { kind: "REQUESTED" }, select: { title: true, status: true, requirement: { select: { content: true } } } },
    },
  });
  if (!u) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  const orden = (k: string) => STAGES.findIndex((s) => s.key === k);

  if (action === "aprobar") {
    if (u.documents.length === 0) return NextResponse.json({ error: "La operación no tiene documentos solicitados" }, { status: 400 });
    const faltan = u.documents.filter((d) => d.status !== "APPROVED");
    if (faltan.length) return NextResponse.json({ error: `Faltan ${faltan.length} documento(s) por aprobar` }, { status: 400 });
    const destino = orden(u.etapa) < orden("PRECALIFICACION") ? "PRECALIFICACION" : u.etapa;
    if (destino !== u.etapa) {
      await prisma.unidad.update({ where: { id }, data: { etapa: destino, etapaDesde: new Date() } });
      await logAccess("PIPELINE_MOVE", { userId: guard.ctx.session.userId, email: u.client.user.email, detail: `${u.name}: ${STAGE_LABEL[u.etapa]} → ${STAGE_LABEL[destino]}` });
    }
    await logAccess("VERIFICATION_APPROVED", { userId: guard.ctx.session.userId, email: u.client.user.email, detail: u.name });
    return NextResponse.json({ ok: true, etapa: destino });
  }

  if (action === "devolver") {
    const pend = u.documents.filter((d) => d.status === "REJECTED" || d.status === "PENDING");
    if (pend.length === 0) return NextResponse.json({ error: "No hay documentos observados ni pendientes para devolver" }, { status: 400 });
    let emailError: string | null = null;
    try {
      await sendDocumentListEmail(
        u.client.user.email,
        u.client.user.name,
        "Revisamos tus documentos y necesitamos que corrijas o subas los siguientes para seguir con tu crédito:",
        pend.map((d) => ({ title: d.title, guideUrl: contentLink(d.requirement?.content) })),
        { clientId: u.clientId, sentById: guard.ctx.session.userId, sentByName: me?.name, kind: "DOCUMENT_REVIEW" }
      );
    } catch (e) {
      emailError = (e as Error).message;
    }
    if (u.etapa === "VERIFICACION") {
      await prisma.unidad.update({ where: { id }, data: { etapa: "LLENADO", etapaDesde: new Date() } });
      await logAccess("PIPELINE_MOVE", { userId: guard.ctx.session.userId, email: u.client.user.email, detail: `${u.name}: ${STAGE_LABEL.VERIFICACION} → ${STAGE_LABEL.LLENADO} (devuelta al cliente)` });
    }
    return NextResponse.json({ ok: true, devueltos: pend.length, emailError });
  }

  return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
}
