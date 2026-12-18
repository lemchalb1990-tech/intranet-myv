import { headers } from "next/headers";
import { prisma } from "./db";

/**
 * IP del visitante. El proxy del servidor (Traefik en EasyPanel) agrega la IP real al FINAL de
 * X-Forwarded-For y la pone en X-Real-Ip; el primer valor lo puede inventar el visitante.
 */
export function clientIp(h: Headers): string | null {
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const parts = (h.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return parts.at(-1) ?? null;
}

/** Registra un acceso o acción sensible (ley de datos personales). Nunca lanza error. */
export async function logAccess(
  action: string,
  opts: { userId?: string | null; email?: string | null; detail?: string | null } = {}
) {
  try {
    const h = await headers();
    const ip = clientIp(h);
    await prisma.accessLog.create({
      data: {
        action,
        userId: opts.userId ?? null,
        email: opts.email ?? null,
        detail: opts.detail?.slice(0, 500) ?? null,
        ip,
        userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
      },
    });
  } catch (e) {
    console.error("AccessLog error:", e);
  }
}
