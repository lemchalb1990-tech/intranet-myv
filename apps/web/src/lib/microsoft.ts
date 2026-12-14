// Ingreso con Microsoft 365 (Entra ID) por OpenID Connect: código de autorización + PKCE.
// Requiere MS_TENANT_ID, MS_CLIENT_ID y MS_CLIENT_SECRET. La app se registra en el tenant de MYV
// con la URL de retorno {NEXT_PUBLIC_APP_URL}/api/auth/microsoft/callback y los permisos
// delegados openid, profile y email (el administrador de TI de MYV debe dar el consentimiento).
import { createHash, randomBytes } from "crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

export function msConfig() {
  const tenant = process.env.MS_TENANT_ID;
  const clientId = process.env.MS_CLIENT_ID;
  const clientSecret = process.env.MS_CLIENT_SECRET;
  if (!tenant || !clientId || !clientSecret) return null;
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  return {
    tenant,
    clientId,
    clientSecret,
    redirectUri: `${base}/api/auth/microsoft/callback`,
    authority: `https://login.microsoftonline.com/${tenant}`,
  };
}

export const MS_COOKIE = "ms_oauth";

export function newAuthRequest() {
  const state = randomBytes(16).toString("base64url");
  const nonce = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { state, nonce, verifier, challenge };
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

export async function verifyIdToken(idToken: string, nonce: string) {
  const cfg = msConfig();
  if (!cfg) throw new Error("Microsoft no está configurado");
  jwks ??= createRemoteJWKSet(new URL(`${cfg.authority}/discovery/v2.0/keys`));
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: `${cfg.authority}/v2.0`,
    audience: cfg.clientId,
  });
  if (payload.nonce !== nonce) throw new Error("nonce inválido");
  const email = String(payload.email ?? payload.preferred_username ?? "").toLowerCase();
  const oid = String(payload.oid ?? "");
  if (!oid) throw new Error("Token sin identificador de usuario");
  return { oid, email, name: String(payload.name ?? "") };
}
