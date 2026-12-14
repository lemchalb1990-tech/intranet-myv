import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { signToken } from "@/lib/auth";
import { logAccess } from "@/lib/access-log";
import { msConfig, verifyIdToken, MS_COOKIE } from "@/lib/microsoft";

function fail(reason: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const res = NextResponse.redirect(`${base}/login?error=${encodeURIComponent(reason)}`);
  res.cookies.set(MS_COOKIE, "", { maxAge: 0, path: "/api/auth/microsoft" });
  return res;
}

/** Retorno de Microsoft: valida el token y abre sesión si el correo es de un usuario activo del equipo. */
export async function GET(req: NextRequest) {
  const cfg = msConfig();
  if (!cfg) return fail("microsoft_no_configurado");

  const params = req.nextUrl.searchParams;
  if (params.get("error")) return fail(params.get("error_description")?.slice(0, 120) ?? "microsoft_error");

  let stored: { state: string; nonce: string; verifier: string };
  try {
    stored = JSON.parse(req.cookies.get(MS_COOKIE)?.value ?? "");
  } catch {
    return fail("sesion_expirada");
  }
  const code = params.get("code");
  if (!code || params.get("state") !== stored.state) return fail("estado_invalido");

  let identity: { oid: string; email: string };
  try {
    const tokenRes = await fetch(`${cfg.authority}/oauth2/v2.0/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: cfg.redirectUri,
        code_verifier: stored.verifier,
        scope: "openid profile email",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok || !tokens.id_token) throw new Error(tokens.error_description ?? "sin id_token");
    identity = await verifyIdToken(tokens.id_token, stored.nonce);
  } catch (e) {
    console.error("Microsoft login:", e);
    return fail("no_se_pudo_validar");
  }

  const user =
    (await prisma.user.findUnique({ where: { microsoftOid: identity.oid } })) ??
    (identity.email
      ? await prisma.user.findFirst({ where: { email: { equals: identity.email, mode: "insensitive" } } })
      : null);

  if (!user || !user.isActive || user.role === "CLIENT") {
    await logAccess("LOGIN_FAILED", { email: identity.email, detail: "Microsoft: sin usuario del equipo" });
    return fail("usuario_no_registrado");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { microsoftOid: user.microsoftOid ?? identity.oid, lastLoginAt: new Date() },
  });
  await logAccess("LOGIN", { userId: user.id, email: user.email, detail: "Microsoft 365" });

  const token = await signToken({ userId: user.id, role: user.role, rut: user.rut ?? "" });
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const res = NextResponse.redirect(`${base}/admin`);
  res.cookies.set("auth_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
  res.cookies.set(MS_COOKIE, "", { maxAge: 0, path: "/api/auth/microsoft" });
  return res;
}
