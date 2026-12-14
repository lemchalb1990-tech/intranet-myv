import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { fmtDate, toCSV } from "@/lib/catalogs";
import { unidadLabel } from "@/lib/reservas";

/**
 * Origen de los clientes cerrados (reserva registrada en la inmobiliaria): campaña, medio de llegada
 * (propio, referido...), si lo otorgó M&V y las fechas. ?from=AAAA-MM-DD&to=AAAA-MM-DD, ?format=csv.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff("sales.origin");
  if (!guard.ok) return guard.response;
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const ventas = await prisma.venta.findMany({
    where: {
      unidad: {
        client: guard.ctx.clientScope,
        reserva: {
          status: { in: ["RESERVADA"] },
          ...(from || to
            ? {
                fechaReservaInmobiliaria: {
                  ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}),
                  ...(to ? { lte: new Date(`${to}T23:59:59Z`) } : {}),
                },
              }
            : {}),
        },
      },
    },
    include: {
      ejecutivo: { select: { name: true } },
      unidad: {
        include: {
          proyecto: { include: { inmobiliaria: true } },
          reserva: true,
          client: { include: { user: { select: { name: true } } } },
        },
      },
    },
    orderBy: { unidad: { reserva: { fechaReservaInmobiliaria: "desc" } } },
  });

  const rows = ventas.map((v) => ({
    id: v.id,
    cliente: v.unidad.client.user.name,
    proyecto: v.unidad.proyecto?.name ?? v.unidad.name,
    inmobiliaria: v.unidad.proyecto?.inmobiliaria.name ?? "",
    unidad: unidadLabel(v.unidad),
    ejecutivo: v.ejecutivo?.name ?? "",
    medioLlegada: v.medioLlegada ?? "Sin dato",
    medioLlegadaDetalle: v.medioLlegadaDetalle ?? "",
    campana: v.campana ?? "",
    clienteOtorgadoMyv: v.clienteOtorgadoMyv,
    fechaIngresoEmpresa: v.fechaIngresoEmpresa,
    fechaSolicitudReserva: v.fechaSolicitudReserva,
    fechaReservaInmobiliaria: v.unidad.reserva?.fechaReservaInmobiliaria ?? null,
  }));

  if (searchParams.get("format") === "csv") {
    const csv = toCSV(
      ["Cliente", "Inmobiliaria", "Proyecto", "Unidad", "Ejecutivo", "Medio de llegada", "Detalle", "Campaña",
        "¿Otorgado por M&V?", "Fecha ingreso a la empresa", "Fecha solicitud reserva", "Fecha reserva inmobiliaria"],
      rows.map((r) => [r.cliente, r.inmobiliaria, r.proyecto, r.unidad, r.ejecutivo, r.medioLlegada, r.medioLlegadaDetalle,
        r.campana, r.clienteOtorgadoMyv ? "Sí" : "No", fmtDate(r.fechaIngresoEmpresa), fmtDate(r.fechaSolicitudReserva),
        fmtDate(r.fechaReservaInmobiliaria)])
    );
    return new NextResponse(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="origen-clientes.csv"` },
    });
  }

  const count = (key: (r: (typeof rows)[number]) => string) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
    return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  };

  return NextResponse.json({
    total: rows.length,
    porMedio: count((r) => r.medioLlegada),
    porCampana: count((r) => r.campana || "Sin campaña"),
    otorgadosMyv: rows.filter((r) => r.clienteOtorgadoMyv).length,
    rows,
  });
}
