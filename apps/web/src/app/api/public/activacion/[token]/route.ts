import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, signToken } from "@/lib/auth";
import { findUserByActivationToken, isStrongPassword } from "@/lib/activation";
import { formatRut } from "@/lib/rut";
import { logAccess } from "@/lib/access-log";
import { CONSENT_VERSION } from "@/lib/estado-situacion";

/** Datos que muestra la pantalla de activación (paso 1: confirma tus datos). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await findUserByActivationToken(token);
  if (!user) {
    return NextResponse.json({ error: "El link no es válido o venció. Pide uno nuevo a tu asesor." }, { status: 410 });
  }
  return NextResponse.json({
    name: user.name,
    rut: user.rut ? formatRut(user.rut) : "",
    email: user.email,
    expiresAt: user.activationExpiresAt,
    consentVersion: CONSENT_VERSION,
  });
}

/** Paso 2 y 3: crea la clave, guarda la preferencia de avisos y el consentimiento; deja la sesión iniciada. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await findUserByActivationToken(token);
  if (!user) {
    return NextResponse.json({ error: "El link no es válido o venció. Pide uno nuevo a tu asesor." }, { status: 410 });
  }
  const body = await req.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  if (!isStrongPassword(password)) {
    return NextResponse.json({ error: "La clave debe tener al menos 10 caracteres, una mayúscula y un número." }, { status: 400 });
  }
  if (body.consent !== true) {
    return NextResponse.json({ error: "Debes aceptar el uso de tus datos para continuar." }, { status: 400 });
  }
  const notifyPreference = body.notify === "IMPORTANT" ? "IMPORTANT" : "ALL";
  const now = new Date();

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashPassword(password),
      passwordChangedAt: now,
      activationTokenHash: null,
      activationExpiresAt: null,
      activatedAt: now,
      lastLoginAt: now,
      notifyPreference,
      consentAt: now,
      consentVersion: CONSENT_VERSION,
    },
  });
  await logAccess("ACTIVATION", { userId: user.id, email: user.email, detail: "cuenta activada con el link de bienvenida" });
  await logAccess("CONSENT", { userId: user.id, detail: `versión ${CONSENT_VERSION}` });

  const jwt = await signToken({ userId: user.id, role: user.role, rut: user.rut ?? "" });
  const res = NextResponse.json({ ok: true, next: user.role === "CLIENT" ? "/portal/estado-situacion" : "/admin" });
  res.cookies.set("auth_token", jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
  return res;
}
