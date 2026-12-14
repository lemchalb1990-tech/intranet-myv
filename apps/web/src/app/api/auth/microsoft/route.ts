import { NextResponse } from "next/server";
import { msConfig, newAuthRequest, MS_COOKIE } from "@/lib/microsoft";

/** Inicia el ingreso con Microsoft 365. */
export async function GET() {
  const cfg = msConfig();
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  if (!cfg) return NextResponse.redirect(`${base}/login?error=microsoft_no_configurado`);

  const { state, nonce, verifier, challenge } = newAuthRequest();
  const url = new URL(`${cfg.authority}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: cfg.clientId,
    response_type: "code",
    redirect_uri: cfg.redirectUri,
    response_mode: "query",
    scope: "openid profile email",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  const res = NextResponse.redirect(url.toString());
  res.cookies.set(MS_COOKIE, JSON.stringify({ state, nonce, verifier }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/api/auth/microsoft",
  });
  return res;
}
