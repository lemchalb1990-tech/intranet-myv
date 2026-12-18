// Link público del Estado de Situación (/estado-situacion): cualquier persona lo inicia con su RUT.
// Por seguridad nunca muestra datos ya guardados: si el RUT ya tiene un Estado de Situación,
// se le pide usar su portal o el link personal que le envió su asesor.
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { logAccess, clientIp } from "@/lib/access-log";
import { newShareToken } from "@/lib/estado-situacion-server";
import { formatRut, normalizeRut, validateRut } from "@/lib/rut";
import { isValidEmail } from "@/lib/team-rules";
import type { Prisma } from "@/generated/prisma/client";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const rutIn = typeof b.rut === "string" ? b.rut : "";
  const nombre = typeof b.nombre === "string" ? b.nombre.trim().slice(0, 120) : "";
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 160) : "";

  if (!validateRut(rutIn)) return NextResponse.json({ error: "RUT inválido. Revisa el dígito verificador." }, { status: 400 });
  if (!nombre) return NextResponse.json({ error: "Escribe tu nombre completo" }, { status: 400 });
  if (!isValidEmail(email)) return NextResponse.json({ error: "Correo inválido" }, { status: 400 });
  if (b.consent !== true) return NextResponse.json({ error: "Debes aceptar el uso de tus datos para continuar" }, { status: 400 });

  // Límite por IP: 10 inicios por hora.
  const h = await headers();
  const ip = clientIp(h);
  if (ip) {
    const recientes = await prisma.accessLog.count({
      where: { action: "ESTADO_PUBLIC_START", ip, at: { gte: new Date(Date.now() - 3600000) } },
    });
    if (recientes >= 10) {
      return NextResponse.json({ error: "Demasiados intentos. Prueba de nuevo en una hora." }, { status: 429 });
    }
  }

  const rut = normalizeRut(rutIn);
  const existente = await prisma.estadoSituacion.findUnique({ where: { rut }, select: { id: true } });
  if (existente) {
    await logAccess("ESTADO_PUBLIC_DUPLICATE", { email, detail: `RUT ${formatRut(rut)}` });
    return NextResponse.json(
      {
        error:
          "Ya tenemos un Estado de Situación para este RUT. Para revisarlo o actualizarlo, ingresa a tu portal o usa el link personal que te envió tu asesor.",
        existe: true,
      },
      { status: 409 }
    );
  }

  // Si el RUT es de un cliente (y aún no tiene Estado de Situación), se asocia a él.
  const cliente = await prisma.client.findFirst({
    where: { user: { rut }, estadoSituacion: null },
    select: { id: true, phone: true },
  });

  const token = newShareToken();
  const data = { titular: { nombre: nombre.toUpperCase(), rut: formatRut(rut), email, ...(cliente?.phone ? { celular: cliente.phone } : {}) } };
  try {
    await prisma.estadoSituacion.create({
      data: { rut, clientId: cliente?.id ?? null, shareToken: token, data: data as Prisma.InputJsonValue },
    });
  } catch {
    return NextResponse.json({ error: "Ya tenemos un Estado de Situación para este RUT." , existe: true }, { status: 409 });
  }
  await logAccess("ESTADO_PUBLIC_START", { email, detail: `RUT ${formatRut(rut)}${cliente ? " (cliente existente)" : ""}` });
  return NextResponse.json({ url: `/estado-situacion/${token}` }, { status: 201 });
}
