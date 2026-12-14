import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { parseDate, parseNum, toCSV, fmtDate, RESERVATION_STATUS } from "@/lib/catalogs";
import { isBuyerProfile, notifyPreReserva, reservaInclude, unidadFields, unidadLabel, ventaData } from "@/lib/reservas";
import { generateRequirementDocuments } from "@/lib/requirements";
import type { ReservationStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  const reservas = await prisma.reserva.findMany({
    where: {
      unidad: { client: guard.ctx.clientScope },
      ...(status && status in RESERVATION_STATUS ? { status: status as ReservationStatus } : {}),
    },
    include: reservaInclude,
    orderBy: { preReservaAt: "desc" },
  });

  if (searchParams.get("format") === "csv") {
    const csv = toCSV(
      ["Estado", "Fecha pre-reserva", "Cliente", "RUT", "Inmobiliaria", "Proyecto", "Unidad", "Asesor", "Monto reserva", "Fecha reserva inmobiliaria"],
      reservas.map((r) => [
        RESERVATION_STATUS[r.status].label,
        fmtDate(r.preReservaAt),
        r.unidad.client.user.name,
        r.unidad.client.user.rut,
        r.unidad.proyecto?.inmobiliaria.name,
        r.unidad.proyecto?.name,
        unidadLabel(r.unidad),
        r.unidad.client.executive?.name,
        r.montoReservaCLP,
        fmtDate(r.fechaReservaInmobiliaria),
      ])
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="reservas.csv"`,
      },
    });
  }
  return NextResponse.json(reservas);
}

/**
 * Pre-reserva: crea (o usa) la unidad del cliente, su relación de ventas y la reserva en estado
 * PRE_RESERVA; solicita los requisitos de la 1.ª fase y avisa a ventas y al gerente de ventas.
 */
export async function POST(req: NextRequest) {
  const guard = await requireStaff("reservations.manage");
  if (!guard.ok) return guard.response;
  const { session } = guard.ctx;
  const body = await req.json();
  const clientId = String(body.clientId ?? "");

  if (!clientId || !(await canAccessClient(guard.ctx, clientId))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const me = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { id: true, name: true } });

  try {
    const result = await prisma.$transaction(async (tx) => {
      let unidadId: string | null = body.unidadId ?? null;
      const u = (body.unidad ?? {}) as Record<string, unknown>;

      if (unidadId) {
        const existing = await tx.unidad.findUnique({ where: { id: unidadId }, include: { reserva: true } });
        if (!existing || existing.clientId !== clientId) throw new Error("Unidad no encontrada");
        if (existing.reserva) throw new Error("Esta unidad ya tiene una reserva");
        await tx.unidad.update({ where: { id: unidadId }, data: unidadFields(u) });
      } else {
        if (!u.proyectoId) throw new Error("Elige el proyecto");
        const proyecto = await tx.proyecto.findUnique({ where: { id: String(u.proyectoId) } });
        if (!proyecto) throw new Error("Proyecto no encontrado");
        const statusId =
          proyecto.defaultStatusId ??
          (await tx.projectStatus.findFirst({ where: { isDefault: true } }))?.id ??
          (await tx.projectStatus.findFirst({ orderBy: { order: "asc" } }))?.id;
        if (!statusId) throw new Error("No hay estados configurados");
        const created = await tx.unidad.create({
          data: {
            clientId,
            proyectoId: proyecto.id,
            name: proyecto.name,
            type: proyecto.type,
            statusId,
            ...unidadFields(u),
          },
        });
        unidadId = created.id;
      }

      if (isBuyerProfile(body.buyerProfile)) {
        await tx.client.update({ where: { id: clientId }, data: { buyerProfile: body.buyerProfile } });
      }

      const venta = ventaData((body.venta ?? {}) as Record<string, unknown>);
      await tx.venta.create({
        data: {
          ...(venta as Prisma.VentaUncheckedCreateInput),
          unidadId,
          ejecutivoId: (venta.ejecutivoId as string | null | undefined) ?? session.userId,
          fechaSolicitudReserva: (venta.fechaSolicitudReserva as Date | null | undefined) ?? new Date(),
        },
      });

      return tx.reserva.create({
        data: {
          unidadId,
          createdById: session.userId,
          montoReservaCLP: parseNum(body.montoReservaCLP) !== null ? Math.round(parseNum(body.montoReservaCLP)!) : null,
          fechaTransfClienteMyv: parseDate(body.fechaTransfClienteMyv),
          notas: body.notas ? String(body.notas).slice(0, 2000) : null,
        },
      });
    });

    await generateRequirementDocuments({ unidadId: result.unidadId, phase: 1, requestedById: me.id });
    const notified = await notifyPreReserva(result.id, me);
    return NextResponse.json({ id: result.id, notified }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "No se pudo crear la pre-reserva" }, { status: 400 });
  }
}
