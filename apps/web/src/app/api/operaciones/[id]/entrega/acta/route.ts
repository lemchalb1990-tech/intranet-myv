import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { saveFile } from "@/lib/storage";
import { logAccess } from "@/lib/access-log";
import { STAGE_LABEL } from "@/lib/pipeline";
import type { Prisma } from "@/generated/prisma/client";

type Ctx = { params: Promise<{ id: string }> };
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX = 15 * 1024 * 1024;

/**
 * Sube el acta de entrega firmada: queda en los documentos del cliente, la operación se cierra
 * (post entrega) y se programa una tarea de seguimiento a 30 días.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("pipeline.move");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const u = await prisma.unidad.findUnique({ where: { id }, select: { name: true, etapa: true, entrega: true, clientId: true, client: { select: { executiveId: true, user: { select: { name: true, email: true } } } } } });
  if (!u) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const fd = await req.formData();
  const file = fd.get("file") as File | null;
  if (!file || file.size === 0) return NextResponse.json({ error: "Adjunta el acta" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "Solo PDF o imágenes" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "El archivo supera 15 MB" }, { status: 400 });

  const saved = await saveFile(Buffer.from(await file.arrayBuffer()), file.name);
  const doc = await prisma.document.create({
    data: {
      title: "Acta de entrega firmada", clientId: u.clientId, projectId: id, kind: "SHARED", category: "ACTA_ENTREGA",
      requestedById: guard.ctx.session.userId, fileName: saved.fileName, fileUrl: saved.fileUrl, fileType: file.type,
      fileSize: saved.fileSize, status: "APPROVED", uploadedAt: new Date(),
    },
    select: { id: true, fileUrl: true, fileName: true },
  });
  const entrega = { ...((u.entrega ?? {}) as Record<string, unknown>), actaDocumentId: doc.id, actaUrl: doc.fileUrl, actaNombre: doc.fileName, actaAt: new Date().toISOString() };
  await prisma.unidad.update({ where: { id }, data: { entrega: entrega as Prisma.InputJsonValue, ...(u.etapa !== "CERRADA" ? { etapa: "CERRADA", etapaDesde: new Date() } : {}) } });
  await prisma.task.create({
    data: {
      title: `Seguimiento post entrega · ${u.client.user.name}`, note: "¿Cómo está la propiedad? Revisar observaciones de posventa con la inmobiliaria.",
      clientId: u.clientId, unidadId: id, assignedToId: u.client.executiveId ?? guard.ctx.session.userId, createdById: guard.ctx.session.userId,
      dueAt: new Date(Date.now() + 30 * 86400000), remindMinutes: 24 * 60,
    },
  });
  if (u.etapa !== "CERRADA") await logAccess("PIPELINE_MOVE", { userId: guard.ctx.session.userId, email: u.client.user.email, detail: `${u.name}: ${STAGE_LABEL[u.etapa]} → ${STAGE_LABEL.CERRADA} (acta de entrega)` });
  return NextResponse.json({ ok: true, entrega });
}
