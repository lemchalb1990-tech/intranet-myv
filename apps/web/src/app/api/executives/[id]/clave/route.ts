import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { logAccess } from "@/lib/access-log";
import { createActivationLink } from "@/lib/activation";
import { sendNewPasswordEmail } from "@/lib/email";

/**
 * Resetear la clave de un usuario del equipo: se genera un link personal (72 h) para
 * que él mismo cree una nueva. Nadie más llega a conocer la clave.
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireStaff("users.manage");
  if (!guard.ok) return guard.response;
  const { session } = guard.ctx;
  const { id } = await params;

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, name: true, email: true } });
  if (!user || user.role === "CLIENT" || (user.role === "SUPER_ADMIN" && session.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  const { url, expiresAt } = await createActivationLink(user.id);
  let emailStatus: "sent" | "failed" = "sent";
  try {
    await sendNewPasswordEmail(user.email, { name: user.name, url, expiresAt }, { sentById: session.userId });
  } catch (e) {
    console.error(e);
    emailStatus = "failed";
  }
  await logAccess("PASSWORD_RESET_LINK", { userId: session.userId, email: user.email, detail: `para ${user.name}` });
  return NextResponse.json({ url, expiresAt, emailStatus });
}
