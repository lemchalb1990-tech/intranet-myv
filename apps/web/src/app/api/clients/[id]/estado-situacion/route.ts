import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { estadoWithHistory, getOrCreateEstado, newShareToken, saveEstado } from "@/lib/estado-situacion-server";
import { sendTemplateEmail } from "@/lib/email";
import { logAccess } from "@/lib/access-log";
import { SAFE_USER_SELECT } from "@/lib/safe-user";

type Ctx = { params: Promise<{ id: string }> };

function shareUrl(token: string | null) {
  return token ? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/estado-situacion/${token}` : null;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const estado = await getOrCreateEstado(id);
  const full = await estadoWithHistory(estado.id);
  await logAccess("VIEW_ESTADO_SITUACION", { userId: guard.ctx.session.userId, detail: `cliente ${id}` });
  return NextResponse.json({ ...full, shareUrl: shareUrl(estado.shareToken) });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("clients.edit");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  const estado = await getOrCreateEstado(id);
  const body = await req.json();
  const { changes } = await saveEstado(estado.id, body.data, { id: guard.ctx.session.userId, name: me?.name ?? "Equipo" });
  const full = await estadoWithHistory(estado.id);
  return NextResponse.json({ ...full, shareUrl: shareUrl(estado.shareToken), savedChanges: changes });
}

/** { action: "share" } genera el link; { action: "sendLink" } además lo envía por correo al cliente. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("clients.edit");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const { action } = await req.json();
  let estado = await getOrCreateEstado(id);
  if (!estado.shareToken) {
    estado = await prisma.estadoSituacion.update({ where: { id: estado.id }, data: { shareToken: newShareToken() } });
  }
  const url = shareUrl(estado.shareToken)!;

  if (action === "sendLink") {
    const client = await prisma.client.findUniqueOrThrow({
      where: { id },
      include: { user: { select: SAFE_USER_SELECT }, executive: { select: { name: true } } },
    });
    const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
    try {
      const sent = await sendTemplateEmail(
        "LINK_ESTADO_SITUACION",
        client.user.email,
        { nombre: client.user.name, link: url, asesor: client.executive?.name ?? me?.name ?? "" },
        { clientId: id, sentById: guard.ctx.session.userId, sentByName: me?.name }
      );
      if (!sent) return NextResponse.json({ error: "Falta la plantilla LINK_ESTADO_SITUACION" }, { status: 500 });
    } catch (e) {
      return NextResponse.json({ error: `No se pudo enviar el correo: ${(e as Error).message}` }, { status: 502 });
    }
  }
  return NextResponse.json({ shareUrl: url });
}
