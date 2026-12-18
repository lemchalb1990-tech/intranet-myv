import { SignJWT, jwtVerify } from "jose";

export interface JwtPayload {
  userId: string;
  role: string;
  rut: string;
}

function getSecret() {
  const secret = process.env.JWT_SECRET;
  // Sin secreto las sesiones se podrían falsificar: mejor fallar que firmar con una clave vacía.
  if (!secret) throw new Error("Falta la variable JWT_SECRET");
  return new TextEncoder().encode(secret);
}

export async function signToken(payload: JwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as JwtPayload;
  } catch {
    return null;
  }
}
