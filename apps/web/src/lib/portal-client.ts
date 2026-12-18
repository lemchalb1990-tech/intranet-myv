import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** Cliente de la sesión actual (solo perfil CLIENT). */
export async function currentClient() {
  const session = await getSession();
  if (!session || session.role !== "CLIENT") return null;
  const client = await prisma.client.findUnique({
    where: { userId: session.userId },
    include: {
      user: { select: { id: true, name: true, rut: true, email: true, lastLoginAt: true, consentAt: true, consentVersion: true, passwordChangedAt: true, notifyPrefs: true, createdAt: true } },
      executive: { select: { name: true, email: true, role: true } },
    },
  });
  return client;
}

export const DEFAULT_PREFS = { avance: true, documentos: true, reuniones: true, novedades: false };
export type NotifyPrefs = typeof DEFAULT_PREFS;
