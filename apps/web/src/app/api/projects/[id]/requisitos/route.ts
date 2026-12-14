import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { contentLink, generateRequirementDocuments } from "@/lib/requirements";
import { sendDocumentListEmail } from "@/lib/email";
import { SAFE_USER_SELECT } from "@/lib/safe-user";

type Ctx = { params: Promise<{ id: string }> };

/** Solicita los requisitos de una fase para la unidad; con notify=true avisa al cliente por correo. */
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
  const { phase, notify } = await req.json();
  const p = Number(phase) === 2 ? 2 : 1;
  const created = await generateRequirementDocuments({ unidadId: id, phase: p, requestedById: guard.ctx.session.userId });

  let emailError: string | null = null;
  if (notify && created.length > 0) {
    const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
    try {
      await sendDocumentListEmail(
        unidad.client.user.email,
        unidad.client.user.name,
        p === 1
          ? "Para la 1.ª fase de tu reserva necesitamos los siguientes documentos:"
          : "Para la 2.ª fase (gestión del crédito) necesitamos los siguientes documentos:",
        created.map((d) => ({ title: d.title, guideUrl: contentLink(d.requirement?.content) })),
        { clientId: unidad.clientId, sentById: guard.ctx.session.userId, sentByName: me?.name }
      );
    } catch (e) {
      emailError = (e as Error).message;
    }
  }
  return NextResponse.json({ created: created.length, emailError });
}
