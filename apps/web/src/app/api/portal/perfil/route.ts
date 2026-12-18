import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { currentClient, DEFAULT_PREFS, type NotifyPrefs } from "@/lib/portal-client";
import { isValidEmail } from "@/lib/team-rules";
import { logAccess } from "@/lib/access-log";
import { ROLE_LABELS, type AnyRole } from "@/lib/permissions";

/** Mi perfil del cliente: datos de contacto, avisos, equipo y consentimiento. */
export async function GET() {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return NextResponse.json({
    name: c.user.name,
    rut: c.user.rut,
    email: c.user.email,
    phone: c.phone,
    address: c.address,
    clienteDesde: c.createdAt,
    lastLoginAt: c.user.lastLoginAt,
    consentAt: c.user.consentAt,
    passwordChangedAt: c.user.passwordChangedAt,
    prefs: { ...DEFAULT_PREFS, ...((c.user.notifyPrefs as Partial<NotifyPrefs> | null) ?? {}) },
    equipo: c.executive ? [{ name: c.executive.name, email: c.executive.email, rol: ROLE_LABELS[c.executive.role as AnyRole] ?? "Asesor" }] : [],
  });
}

/** El cliente cambia su correo, celular, dirección y avisos. Nombre y RUT los cambia su asesor. */
export async function PATCH(req: NextRequest) {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const userData: { email?: string; notifyPrefs?: NotifyPrefs } = {};
  const clientData: { phone?: string | null; address?: string | null } = {};
  const cambios: string[] = [];

  if (typeof b.email === "string" && b.email.trim().toLowerCase() !== c.user.email) {
    const email = b.email.trim().toLowerCase();
    if (!isValidEmail(email)) return NextResponse.json({ error: "Correo inválido" }, { status: 400 });
    if (await prisma.user.count({ where: { email, NOT: { id: c.user.id } } })) {
      return NextResponse.json({ error: "Ese correo ya está en uso" }, { status: 409 });
    }
    userData.email = email;
    cambios.push("correo");
  }
  if (typeof b.phone === "string" && b.phone.trim() !== (c.phone ?? "")) {
    clientData.phone = b.phone.trim().slice(0, 30) || null;
    cambios.push("celular");
  }
  if (typeof b.address === "string" && b.address.trim() !== (c.address ?? "")) {
    clientData.address = b.address.trim().slice(0, 200) || null;
    cambios.push("dirección");
  }
  if (b.prefs && typeof b.prefs === "object") {
    const p = b.prefs as Record<string, unknown>;
    userData.notifyPrefs = {
      avance: p.avance !== false,
      documentos: p.documentos !== false,
      reuniones: p.reuniones !== false,
      novedades: p.novedades === true,
    };
    cambios.push("avisos");
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: c.user.id }, data: userData }),
    prisma.client.update({ where: { id: c.id }, data: clientData }),
  ]);
  if (cambios.length) await logAccess("PROFILE_UPDATED", { userId: c.user.id, email: userData.email ?? c.user.email, detail: cambios.join(", ") });
  return NextResponse.json({ ok: true });
}
