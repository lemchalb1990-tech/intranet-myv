import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import type { Prisma } from "@/generated/prisma/client";

type Ctx = { params: Promise<{ id: string }> };
const n = (v: unknown, hi: number) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.min(hi, Math.max(0, x)) : 0;
};

/** Guarda la simulación de la calculadora en la operación. */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("calculator.use");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const sim = {
    valorUF: n(b.valorUF, 1e6),
    pieUF: n(b.pieUF, 1e6),
    plazo: Math.round(n(b.plazo, 40)) || 25,
    renta: Math.round(n(b.renta, 1e10)),
    deudas: Math.round(n(b.deudas, 1e10)),
    seleccion: Array.isArray(b.seleccion) ? (b.seleccion as unknown[]).map(String).slice(0, 20) : [],
    guardadaAt: new Date().toISOString(),
  };
  await prisma.unidad.update({ where: { id }, data: { simulacion: sim as unknown as Prisma.InputJsonValue } });
  return NextResponse.json(sim);
}
