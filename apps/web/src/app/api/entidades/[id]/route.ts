import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { ejecutivosData, entidadData } from "@/lib/entidades-input";
import { logAccess } from "@/lib/access-log";
import type { Prisma } from "@/generated/prisma/client";

type Ctx = { params: Promise<{ id: string }> };

/** Edita reglas y, si vienen, reemplaza la lista de ejecutivos. Cada cambio queda en el registro. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const actual = await prisma.entidadFinanciera.findUnique({ where: { id }, include: { ejecutivos: true } });
  if (!actual) return NextResponse.json({ error: "Entidad no encontrada" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const data = entidadData(b);
  if ("nombre" in data && !data.nombre) return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
  if (data.nombre && data.nombre !== actual.nombre && (await prisma.entidadFinanciera.count({ where: { nombre: data.nombre as string } }))) {
    return NextResponse.json({ error: "Ya existe una entidad con ese nombre" }, { status: 409 });
  }
  const ops: Prisma.PrismaPromise<unknown>[] = [prisma.entidadFinanciera.update({ where: { id }, data: data as Prisma.EntidadFinancieraUpdateInput })];
  if ("ejecutivos" in b) {
    const ej = ejecutivosData(b.ejecutivos);
    if (typeof ej === "string") return NextResponse.json({ error: ej }, { status: 400 });
    const mantener = new Set(ej.filter((x) => x.id && actual.ejecutivos.some((a) => a.id === x.id)).map((x) => x.id!));
    ops.push(prisma.ejecutivoBancario.deleteMany({ where: { entidadId: id, id: { notIn: [...mantener] } } }));
    for (const x of ej) {
      const { id: ejId, ...rest } = x;
      ops.push(ejId && mantener.has(ejId) ? prisma.ejecutivoBancario.update({ where: { id: ejId }, data: rest }) : prisma.ejecutivoBancario.create({ data: { ...rest, entidadId: id } }));
    }
  }
  await prisma.$transaction(ops);
  const cambios = Object.keys(data).filter((k) => String((actual as Record<string, unknown>)[k]) !== String(data[k]));
  await logAccess("ENTIDAD_UPDATED", { userId: guard.ctx.session.userId, detail: `${actual.nombre}${cambios.length ? `: ${cambios.join(", ")}` : ""}${"ejecutivos" in b ? " · ejecutivos" : ""}` });
  const e = await prisma.entidadFinanciera.findUnique({ where: { id }, include: { ejecutivos: { orderBy: { nombre: "asc" } } } });
  return NextResponse.json(e);
}

/** Elimina la entidad; si ya tiene solicitudes, solo se desactiva para conservar el historial. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const usadas = await prisma.solicitudCredito.count({ where: { entidadId: id } });
  if (usadas) {
    await prisma.entidadFinanciera.update({ where: { id }, data: { activa: false } });
    return NextResponse.json({ ok: true, desactivada: true });
  }
  await prisma.entidadFinanciera.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
