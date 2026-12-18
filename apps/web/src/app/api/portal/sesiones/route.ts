import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { currentClient } from "@/lib/portal-client";
import { logAccess } from "@/lib/access-log";
import { signToken } from "@/lib/auth";

/** "Cerrar todas": invalida las sesiones abiertas en otros equipos y renueva la actual. */
export async function POST() {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const u = await prisma.user.update({ where: { id: c.user.id }, data: { passwordChangedAt: new Date() }, select: { role: true, rut: true } });
  await logAccess("SESSIONS_CLOSED", { userId: c.user.id, email: c.user.email, detail: "desde Mi perfil" });
  const token = await signToken({ userId: c.user.id, role: u.role, rut: u.rut ?? "" });
  const res = NextResponse.json({ ok: true });
  res.cookies.set("auth_token", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
  return res;
}
