import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { fmtDate, toCSV, RESERVATION_STATUS, DELIVERY_TYPE_LABELS } from "@/lib/catalogs";
import { unidadLabel, PRE_RESERVA_EXTRA_FIELDS } from "@/lib/reservas";
import { effectiveDeliveryType } from "@/lib/requirements";

/** Relación de ventas. ?format=csv exporta para Excel. */
export async function GET(req: NextRequest) {
  const guard = await requireStaff("sales.view");
  if (!guard.ok) return guard.response;
  const { searchParams } = new URL(req.url);
  const year = Number(searchParams.get("year")) || null;

  const ventas = await prisma.venta.findMany({
    where: {
      unidad: { client: guard.ctx.clientScope },
      ...(year
        ? { fechaSolicitudReserva: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) } }
        : {}),
    },
    include: {
      ejecutivo: { select: { name: true } },
      unidad: {
        include: {
          proyecto: { include: { inmobiliaria: true } },
          reserva: true,
          client: { include: { user: { select: { name: true, rut: true, email: true } } } },
        },
      },
    },
    orderBy: { fechaSolicitudReserva: "desc" },
  });

  if (searchParams.get("format") === "csv") {
    const extraHeaders = PRE_RESERVA_EXTRA_FIELDS.map((f) => f.label);
    const csv = toCSV(
      [
        "N°", "Ejecutivo comercial", "Tipo de venta", "Fecha solicitud reserva", "Fecha reserva inmobiliaria",
        "UF al día de la reserva", "Fecha ingreso a la empresa", "¿Cliente otorgado por M&V?", "Campaña",
        "Medio de llegada", "Detalle medio de llegada", "Cliente", "RUT", "Correo", "Inmobiliaria", "Proyecto",
        "Comuna", "Unidad", "Modelo", "Tipología", "Orientación", "m² depto.", "m² terraza", "Destino de la compra",
        "Tipo de entrega", "Precio lista UF", "% descuento", "% bono pie", "% pie", "% crédito", "Precio total UF",
        "Reserva $", "Estado reserva", "Estado de la venta", "Fecha firma promesa", "Fecha firma escritura",
        "Observaciones", ...extraHeaders,
      ],
      ventas.map((v, i) => {
        const u = v.unidad;
        const dt = effectiveDeliveryType(u);
        const extra = (v.extra ?? {}) as Record<string, string>;
        return [
          i + 1, v.ejecutivo?.name, v.tipoVenta, fmtDate(v.fechaSolicitudReserva), fmtDate(u.reserva?.fechaReservaInmobiliaria),
          u.reserva?.ufDiaReserva, fmtDate(v.fechaIngresoEmpresa), v.clienteOtorgadoMyv ? "Sí" : "No", v.campana,
          v.medioLlegada, v.medioLlegadaDetalle, u.client.user.name, u.client.user.rut, u.client.user.email,
          u.proyecto?.inmobiliaria.name, u.proyecto?.name, u.proyecto?.comuna, unidadLabel(u), u.modelo, u.tipologia,
          u.orientacion, u.superficieM2, u.superficieTerrazaM2, v.destinoCompra, dt ? DELIVERY_TYPE_LABELS[dt] : "",
          v.precioListaUF ?? u.precioListaUF, v.descuentoPct, v.bonoPiePct, v.piePct, v.creditoPct, v.precioTotalUF,
          u.reserva?.montoReservaCLP, u.reserva ? RESERVATION_STATUS[u.reserva.status].label : "", v.estadoVenta,
          fmtDate(v.fechaFirmaPromesa), fmtDate(v.fechaFirmaEscritura), v.observaciones,
          ...PRE_RESERVA_EXTRA_FIELDS.map((f) => extra[f.key] ?? ""),
        ];
      })
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="relacion-de-ventas${year ? `-${year}` : ""}.csv"`,
      },
    });
  }
  return NextResponse.json(ventas);
}
