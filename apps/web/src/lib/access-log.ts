import { headers } from "next/headers";
import { prisma } from "./db";

/** Registra un acceso o acción sensible (ley de datos personales). Nunca lanza error. */
export async function logAccess(
  action: string,
  opts: { userId?: string | null; email?: string | null; detail?: string | null } = {}
) {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim() || null;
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
