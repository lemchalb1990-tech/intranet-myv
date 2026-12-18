import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { currentClient } from "@/lib/portal-client";
import { logAccess } from "@/lib/access-log";

/** Ley 19.628: el cliente descarga los datos personales que la plataforma guarda de él. */
export async function GET() {
  const c = await currentClient();
  if (!c) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const [unidades, documentos, estado, correos] = await Promise.all([
    prisma.unidad.findMany({ where: { clientId: c.id }, select: { name: true, type: true, unitNumber: true, deliveryDate: true, etapa: true, createdAt: true } }),
    prisma.document.findMany({ where: { clientId: c.id }, select: { title: true, status: true, fileName: true, createdAt: true, uploadedAt: true, reviewNote: true } }),
    prisma.estadoSituacion.findUnique({ where: { clientId: c.id }, select: { data: true, updatedAt: true, completedAt: true } }),
    prisma.emailLog.findMany({ where: { clientId: c.id }, select: { to: true, subject: true, sentAt: true }, orderBy: { sentAt: "desc" } }),
  ]);
  await logAccess("DATA_EXPORT", { userId: c.user.id, email: c.user.email, detail: "descargó sus datos" });
  const body = {
    generado: new Date().toISOString(),
    titular: { nombre: c.user.name, rut: c.user.rut, correo: c.user.email, celular: c.phone, direccion: c.address, clienteDesde: c.createdAt, consentimiento: c.user.consentAt, versionConsentimiento: c.user.consentVersion },
    asesor: c.executive ? { nombre: c.executive.name, correo: c.executive.email } : null,
    unidades,
    documentos,
    estadoDeSituacion: estado,
    correos,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="mis-datos-myv.json"`, "Cache-Control": "no-store" },
  });
}
