import { NextResponse } from "next/server";
import { getStaffContext } from "@/lib/authz";

/** Permisos del usuario conectado (para mostrar u ocultar acciones en la interfaz). */
export async function GET() {
  const ctx = await getStaffContext();
  if (!ctx) return NextResponse.json({ role: "CLIENT", permissions: [] });
  return NextResponse.json({ role: ctx.session.role, permissions: [...ctx.permissions] });
}
