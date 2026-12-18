import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { contentLink, generateRequirementDocuments } from "@/lib/requirements";
import { sendDocumentListEmail } from "@/lib/email";
import { SAFE_USER_SELECT } from "@/lib/safe-user";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Solicita los requisitos de una fase para la unidad, más documentos adicionales (extra: títulos).
 * Con notify=true avisa al cliente por correo. Con resend=true solo reenvía la lista de pendientes.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("documents.request");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const unidad = await prisma.unidad.findUnique({
    where: { id },
    include: { client: { include: { user: { select: SAFE_USER_SELECT } } } },
  });
  if (!unidad || !(await canAccessClient(guard.ctx, unidad.clientId))) {
    return NextResponse.json({ error: "Unidad no encontrada" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));
  const p = Number(body.phase) === 2 ? 2 : 1;
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  const meta = { clientId: unidad.clientId, sentById: guard.ctx.session.userId, sentByName: me?.name };

  if (body.resend) {
    const pendientes = await prisma.document.findMany({
      where: { projectId: id, status: { in: ["PENDING", "REJECTED"] } },
      include: { requirement: { include: { content: true } } },
      orderBy: { createdAt: "asc" },
    });
    if (pendientes.length === 0) return NextResponse.json({ error: "Esta unidad no tiene documentos pendientes" }, { status: 400 });
    try {
      await sendDocumentListEmail(
        unidad.client.user.email,
        unidad.client.user.name,
        "Te recordamos los documentos que aún nos faltan para avanzar con tu crédito:",
        pendientes.map((d) => ({ title: d.title, guideUrl: contentLink(d.requirement?.content) })),
        { ...meta, kind: "DOCUMENT_REQUEST" }
      );
      return NextResponse.json({ resent: pendientes.length, emailError: null });
    } catch (e) {
      return NextResponse.json({ resent: 0, emailError: (e as Error).message });
    }
  }

  const created: { title: string; requirement?: { content: Parameters<typeof contentLink>[0] } | null }[] =
    await generateRequirementDocuments({ unidadId: id, phase: p, requestedById: guard.ctx.session.userId });

  const extra: string[] = Array.isArray(body.extra)
    ? [...new Set((body.extra as unknown[]).map((t) => String(t ?? "").trim().slice(0, 200)).filter(Boolean))].slice(0, 20)
    : [];
  for (const title of extra) {
    created.push(
      await prisma.document.create({
        data: { title, clientId: unidad.clientId, projectId: id, requestedById: guard.ctx.session.userId, phase: p, status: "PENDING" },
        select: { title: true },
      })
    );
  }

  let emailError: string | null = null;
  if (body.notify && created.length > 0) {
    try {
      await sendDocumentListEmail(
        unidad.client.user.email,
        unidad.client.user.name,
        p === 1
          ? "Para la 1.ª fase de tu reserva necesitamos los siguientes documentos:"
          : "Para la 2.ª fase (gestión del crédito) necesitamos los siguientes documentos:",
        created.map((d) => ({ title: d.title, guideUrl: contentLink(d.requirement?.content) })),
        meta
      );
    } catch (e) {
      emailError = (e as Error).message;
    }
  }
  return NextResponse.json({ created: created.length, emailError });
}
