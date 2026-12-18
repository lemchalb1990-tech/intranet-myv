import { NextRequest, NextResponse } from "next/server";
import { requireStaff, canAccessClient } from "@/lib/authz";
import { sendClientWelcome } from "@/lib/welcome";
import { logAccess } from "@/lib/access-log";

/** Envía (o reenvía) el correo de bienvenida con un link de activación nuevo. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireStaff("clients.edit");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  try {
    const { url, expiresAt, emailStatus } = await sendClientWelcome(id, guard.ctx.session.userId);
    await logAccess("ACTIVATION_LINK", { userId: guard.ctx.session.userId, detail: `link de activación enviado al cliente ${id}` });
    return NextResponse.json({ url, expiresAt, emailStatus });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo generar el link" }, { status: 500 });
  }
}
