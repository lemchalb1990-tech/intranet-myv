import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { comparePassword, hashPassword, signToken } from "@/lib/auth";
import { currentClient } from "@/lib/portal-client";
import { isStrongPassword } from "@/lib/password-rules";
import { logAccess } from "@/lib/access-log";

/** Cambio de clave del cliente: pide la actual; cierra las demás sesiones y deja abierta esta. */
export async function POST(req: NextRequest) {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const actual = typeof b.actual === "string" ? b.actual : "";
  const nueva = typeof b.nueva === "string" ? b.nueva : "";
  const user = await prisma.user.findUnique({ where: { id: c.user.id }, select: { password: true, role: true, rut: true } });
  if (!user || !(await comparePassword(actual, user.password))) {
    return NextResponse.json({ error: "La clave actual no es correcta" }, { status: 400 });
  }
  if (!isStrongPassword(nueva)) {
    return NextResponse.json({ error: "La clave nueva debe tener al menos 10 caracteres, una mayúscula y un número" }, { status: 400 });
  }
  await prisma.user.update({ where: { id: c.user.id }, data: { password: await hashPassword(nueva), passwordChangedAt: new Date() } });
  await logAccess("PASSWORD_CHANGED", { userId: c.user.id, email: c.user.email, detail: "desde Mi perfil" });
  return renewSession(c.user.id, user.role, user.rut ?? "");
}

async function renewSession(userId: string, role: string, rut: string) {
  const token = await signToken({ userId, role, rut });
  const res = NextResponse.json({ ok: true });
  res.cookies.set("auth_token", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
  return res;
}
