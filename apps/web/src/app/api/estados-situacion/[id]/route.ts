import { NextRequest, NextResponse } from "next/server";
import { requireStaff, type StaffContext } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { logAccess } from "@/lib/access-log";
import { estadoWithHistory, saveEstado } from "@/lib/estado-situacion-server";

type Ctx = { params: Promise<{ id: string }> };

async function canSee(ctx: StaffContext, id: string) {
  const e = await prisma.estadoSituacion.findUnique({ where: { id }, select: { clientId: true } });
  if (!e) return false;
  if (ctx.can("clients.view_all")) return true;
  if (!e.clientId) return false;
  return !!(await prisma.client.findFirst({ where: { id: e.clientId, ...ctx.clientScope }, select: { id: true } }));
}

function link(token: string | null) {
  return token ? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/estado-situacion/${token}` : null;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canSee(guard.ctx, id))) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const full = await estadoWithHistory(id);
  if (!full) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  await logAccess("VIEW_ESTADO_SITUACION", { userId: guard.ctx.session.userId, detail: `estado ${id}` });
  const { shareToken, ...rest } = full;
  return NextResponse.json({ ...rest, shareUrl: link(shareToken) });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("clients.edit");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canSee(guard.ctx, id))) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  const body = await req.json().catch(() => ({}));
  await saveEstado(id, body.data, { id: guard.ctx.session.userId, name: me?.name ?? "Equipo" });
  const full = await estadoWithHistory(id);
  const { shareToken, ...rest } = full!;
  return NextResponse.json({ ...rest, shareUrl: link(shareToken) });
}
