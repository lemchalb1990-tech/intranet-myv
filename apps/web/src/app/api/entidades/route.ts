import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { ejecutivosData, entidadData } from "@/lib/entidades-input";
import type { Prisma } from "@/generated/prisma/client";

/** Bancos y mutuarias con sus ejecutivos. ?activas=1 solo las activas. */
export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const activas = req.nextUrl.searchParams.get("activas") === "1";
  const rows = await prisma.entidadFinanciera.findMany({
    where: activas ? { activa: true } : {},
    include: { ejecutivos: { where: activas ? { activo: true } : {}, orderBy: { nombre: "asc" } } },
    orderBy: [{ orden: "asc" }, { nombre: "asc" }],
  });
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const b = await req.json().catch(() => ({}));
  const data = entidadData(b);
  if (!data.nombre) return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
  const ejecutivos = ejecutivosData(b.ejecutivos);
  if (typeof ejecutivos === "string") return NextResponse.json({ error: ejecutivos }, { status: 400 });
  if (await prisma.entidadFinanciera.count({ where: { nombre: data.nombre as string } })) {
    return NextResponse.json({ error: "Ya existe una entidad con ese nombre" }, { status: 409 });
  }
  const e = await prisma.entidadFinanciera.create({
    data: { ...(data as Prisma.EntidadFinancieraCreateInput), nombre: data.nombre as string, ejecutivos: { create: ejecutivos.map(({ id: _id, ...x }) => x) } },
    include: { ejecutivos: true },
  });
  return NextResponse.json(e, { status: 201 });
}
