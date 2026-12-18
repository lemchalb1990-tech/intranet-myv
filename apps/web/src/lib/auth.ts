import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { signToken, verifyToken, JwtPayload } from "./jwt";

export { signToken, verifyToken };
export type { JwtPayload };

const COOKIE_NAME = "auth_token";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Sesión del usuario. Además de validar la firma del token, confirma en la base que
 * el usuario siga activo, usa su perfil vigente (no el del momento del ingreso) y
 * rechaza sesiones abiertas antes de su último cambio de clave.
 */
export async function getSession(): Promise<JwtPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload?.userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { role: true, isActive: true, passwordChangedAt: true },
  });
  if (!user || !user.isActive) return null;
  if (user.passwordChangedAt) {
    const issuedMs = (payload.iat ?? 0) * 1000;
    // 1 s de margen: el token nuevo se firma en el mismo segundo en que se guarda la clave.
    if (issuedMs + 1000 < user.passwordChangedAt.getTime()) return null;
  }
  return { ...payload, role: user.role };
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { client: true },
  });

  return user;
}

export const COOKIE_NAME_EXPORT = COOKIE_NAME;
