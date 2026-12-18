import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/jwt";

const PUBLIC_PATHS = [
  "/login",
  "/api/auth/login",
  "/api/auth/microsoft",
  "/api/public/",
  // Estado de Situación: link público (/estado-situacion) y link personal (/estado-situacion/<código>)
  "/estado-situacion",
  // Link de activación del cliente (correo de bienvenida)
  "/activar/",
  // Política de privacidad y cookies
  "/privacidad",
  // Logo e imágenes de la marca (se ven en el login, antes de ingresar)
  "/brand/",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/uploads/")) {
    return NextResponse.next();
  }

  const token = request.cookies.get("auth_token")?.value;
  const payload = token ? await verifyToken(token) : null;

  if (!payload) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Todo perfil distinto de Cliente es del equipo; los permisos finos se
  // revisan en cada página y ruta API (ver src/lib/authz.ts).
  const isClient = payload.role === "CLIENT";
  const isAdmin = !isClient;

  if (pathname.startsWith("/admin") && !isAdmin) {
    return NextResponse.redirect(new URL("/portal", request.url));
  }

  if (pathname.startsWith("/portal") && !isClient) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  if (pathname === "/") {
    if (isAdmin) return NextResponse.redirect(new URL("/admin", request.url));
    if (isClient) return NextResponse.redirect(new URL("/portal", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
