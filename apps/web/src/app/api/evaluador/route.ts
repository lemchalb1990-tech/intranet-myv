import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { sanitizeParams } from "@/lib/calculator";
import { perfilEvaluador, resumen, type EstadoData } from "@/lib/estado-situacion";
import { logAccess } from "@/lib/access-log";
import { Prisma } from "@/generated/prisma/client";

/** UF del día desde mindicador.cl (caché de 1 hora). Si falla, el asesor la ingresa a mano. */
async function ufDelDia(): Promise<{ valor: number; fecha: string } | null> {
  try {
    const res = await fetch("https://mindicador.cl/api/uf", {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { serie?: { fecha: string; valor: number }[] };
    const s = j.serie?.[0];
    return s && Number.isFinite(s.valor) ? { valor: s.valor, fecha: s.fecha } : null;
  } catch {
    return null;
  }
}

/**
 * GET: parámetros del evaluador y UF del día.
 * Con ?clientId= devuelve además el resumen de ingresos y deudas del Estado de Situación del cliente.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff("calculator.use");
  if (!guard.ok) return guard.response;
  const clientId = new URL(req.url).searchParams.get("clientId");

  if (clientId) {
    if (!(await canAccessClient(guard.ctx, clientId))) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }
    const estado = await prisma.estadoSituacion.findFirst({ where: { clientId }, select: { data: true, updatedAt: true } });
    if (!estado) return NextResponse.json({ cliente: null });
    await logAccess("VIEW_ESTADO_SITUACION", { userId: guard.ctx.session.userId, detail: `evaluador, cliente ${clientId}` });
    const data = (estado.data ?? {}) as EstadoData;
    const r = resumen(data);
    return NextResponse.json({
      cliente: {
        ...perfilEvaluador(data),
        ingresoTotal: r.ingresoTotal,
        ingresoTitular: r.ingresoTitular,
        ingresoCodeudor: r.ingresoCodeudor,
        cargaMensual: r.cargaMensual,
        bancos: r.bancos,
        actualizado: estado.updatedAt,
      },
    });
  }

  const [settings, uf] = await Promise.all([
    prisma.settings.findFirst({ select: { calculatorParams: true } }),
    ufDelDia(),
  ]);
  return NextResponse.json({
    params: sanitizeParams(settings?.calculatorParams),
    uf,
    canEditParams: guard.ctx.can("settings.manage"),
  });
}

/** PUT: el administrador guarda los parámetros por defecto. */
export async function PUT(req: NextRequest) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const settings = await prisma.settings.findFirst({ select: { id: true, calculatorParams: true } });
  const body = (await req.json()) as Record<string, unknown>;
  // Los campos que no vienen conservan su valor actual.
  const params = sanitizeParams({ ...sanitizeParams(settings?.calculatorParams), ...body });
  if (!settings) return NextResponse.json({ error: "Falta la configuración inicial" }, { status: 500 });
  await prisma.settings.update({
    where: { id: settings.id },
    data: { calculatorParams: params as unknown as Prisma.InputJsonValue },
  });
  return NextResponse.json({ params });
}
