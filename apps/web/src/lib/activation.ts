import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
export { passwordChecks, isStrongPassword } from "@/lib/password-rules";

/** El link de activación del cliente vence a las 72 horas (maqueta, pantalla 02). */
export const ACTIVATION_HOURS = 72;

export function hashActivationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function activationUrl(token: string) {
  return `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/activar/${token}`;
}

/**
 * Crea un link nuevo para el usuario (el anterior deja de servir).
 * En la base solo queda el hash: el link completo existe únicamente en el correo enviado.
 */
export async function createActivationLink(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ACTIVATION_HOURS * 3600 * 1000);
  await prisma.user.update({
    where: { id: userId },
    data: { activationTokenHash: hashActivationToken(token), activationExpiresAt: expiresAt },
  });
  return { url: activationUrl(token), expiresAt };
}

/** Usuario dueño de un link vigente, o null si no existe o venció. */
export async function findUserByActivationToken(token: string) {
  if (!token || token.length < 20 || token.length > 100) return null;
  const user = await prisma.user.findUnique({
    where: { activationTokenHash: hashActivationToken(token) },
    select: { id: true, name: true, rut: true, email: true, role: true, isActive: true, activationExpiresAt: true },
  });
  if (!user || !user.isActive || !user.activationExpiresAt || user.activationExpiresAt < new Date()) return null;
  return user;
}
