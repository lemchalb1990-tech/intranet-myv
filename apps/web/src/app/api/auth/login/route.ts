import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { comparePassword, signToken } from "@/lib/auth";
import { normalizeRut, validateRut } from "@/lib/rut";
import { logAccess } from "@/lib/access-log";

export async function POST(req: NextRequest) {
  try {
    const { identifier, password } = await req.json();

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Identificador y contraseña son requeridos" },
        { status: 400 }
      );
    }

    // Límite de intentos: frena a quien prueba claves al azar (por cuenta y por IP, 15 minutos).
    const h = req.headers;
    const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim();
    const desde = new Date(Date.now() - 15 * 60 * 1000);
    const ident = String(identifier).trim().toLowerCase().slice(0, 200);
    const [porCuenta, porIp] = await Promise.all([
      prisma.accessLog.count({ where: { action: "LOGIN_FAILED", at: { gte: desde }, email: { equals: ident, mode: "insensitive" } } }),
      ip ? prisma.accessLog.count({ where: { action: "LOGIN_FAILED", at: { gte: desde }, ip } }) : Promise.resolve(0),
    ]);
    if (porCuenta >= 8 || porIp >= 30) {
      return NextResponse.json(
        { error: "Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo." },
        { status: 429 }
      );
    }

    const isEmail = identifier.includes("@");
    let user = null;

    if (isEmail) {
      user = await prisma.user.findUnique({ where: { email: identifier.trim().toLowerCase() } });
    } else {
      if (!validateRut(identifier)) {
        return NextResponse.json({ error: "RUT inválido" }, { status: 400 });
      }
      const normalized = normalizeRut(identifier);
      user = await prisma.user.findUnique({ where: { rut: normalized } });
    }

    if (!user || !user.isActive) {
      await logAccess("LOGIN_FAILED", { userId: user?.id ?? null, email: ident, detail: user ? "usuario inactivo" : "no existe" });
      return NextResponse.json({ error: "Credenciales incorrectas" }, { status: 401 });
    }

    const valid = await comparePassword(password, user.password);
    if (!valid) {
      await logAccess("LOGIN_FAILED", { userId: user.id, email: ident, detail: "contraseña incorrecta" });
      return NextResponse.json({ error: "Credenciales incorrectas" }, { status: 401 });
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await logAccess("LOGIN", { userId: user.id, email: user.email, detail: "correo o RUT y contraseña" });

    const token = await signToken({ userId: user.id, role: user.role, rut: user.rut ?? "" });

    const response = NextResponse.json({ role: user.role, name: user.name });

    response.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Error del servidor" }, { status: 500 });
  }
}
