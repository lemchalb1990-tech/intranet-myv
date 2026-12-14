import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff, type StaffContext } from "@/lib/authz";
import { parseDate, parseNum } from "@/lib/catalogs";
import { isBuyerProfile, reservaInclude, sendProcedimiento, sendCorreoInmobiliaria, unidadFields, ventaData } from "@/lib/reservas";
import type { Prisma } from "@/generated/prisma/client";

type Ctx = { params: Promise<{ id: string }> };

async function load(ctx: StaffContext, id: string) {
  const reserva = await prisma.reserva.findUnique({ where: { id }, include: reservaInclude });
  if (!reserva || !(await canAccessClient(ctx, reserva.unidad.clientId))) return null;
  return reserva;
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const reserva = await load(guard.ctx, id);
  if (!reserva) return NextResponse.json({ error: "Reserva no encontrada" }, { status: 404 });
  const createdBy = reserva.createdById
    ? await prisma.user.findUnique({ where: { id: reserva.createdById }, select: { name: true } })
    : null;
  const reservadaBy = reserva.reservadaById
    ? await prisma.user.findUnique({ where: { id: reserva.reservadaById }, select: { name: true } })
    : null;
  return NextResponse.json({ ...reserva, createdBy, reservadaBy });
}

/**
 * Acciones:
 *  - update: edita la pre-reserva (unidad, relación de ventas, perfil, monto). Permiso reservations.manage.
 *  - reservar: registra la reserva en la inmobiliaria (operador). Permiso reservations.confirm.
 *  - procedimiento: envía el procedimiento de reserva y solicita los requisitos de 2.ª fase.
 *  - devolucion / devuelta / anular / reabrir: permiso reservations.confirm.
 */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { ctx } = guard;
  const { id } = await params;
  const reserva = await load(ctx, id);
  if (!reserva) return NextResponse.json({ error: "Reserva no encontrada" }, { status: 404 });

  const body = await req.json();
  const action = String(body.action ?? "update");
  const needs = action === "update" ? "reservations.manage" : "reservations.confirm";
  if (!ctx.can(needs) && !(action === "procedimiento" && ctx.can("reservations.manage"))) {
    return NextResponse.json({ error: "No tienes permiso para esta acción" }, { status: 403 });
  }
  const me = await prisma.user.findUniqueOrThrow({ where: { id: ctx.session.userId }, select: { id: true, name: true } });

  try {
    switch (action) {
      case "update": {
        if (body.unidad) await prisma.unidad.update({ where: { id: reserva.unidadId }, data: unidadFields(body.unidad) });
        if (body.venta) {
          await prisma.venta.upsert({
            where: { unidadId: reserva.unidadId },
            create: { ...(ventaData(body.venta) as Prisma.VentaUncheckedCreateInput), unidadId: reserva.unidadId },
            update: ventaData(body.venta),
          });
        }
        if (isBuyerProfile(body.buyerProfile)) {
          await prisma.client.update({ where: { id: reserva.unidad.clientId }, data: { buyerProfile: body.buyerProfile } });
        }
        const data: Prisma.ReservaUpdateInput = {};
        if ("montoReservaCLP" in body) {
          const n = parseNum(body.montoReservaCLP);
          data.montoReservaCLP = n === null ? null : Math.round(n);
        }
        if ("fechaTransfClienteMyv" in body) data.fechaTransfClienteMyv = parseDate(body.fechaTransfClienteMyv);
        if ("notas" in body) data.notas = body.notas ? String(body.notas).slice(0, 2000) : null;
        await prisma.reserva.update({ where: { id }, data });
        break;
      }
      case "reservar": {
        const canal = body.canal === "CRM_INMOBILIARIA" || body.canal === "CORREO" ? body.canal : null;
        const fecha = parseDate(body.fechaReservaInmobiliaria);
        if (!canal || !fecha) throw new Error("Indica la vía de reserva y la fecha de reserva en la inmobiliaria");
        const monto = parseNum(body.montoReservaCLP);
        await prisma.reserva.update({
          where: { id },
          data: {
            status: "RESERVADA",
            canal,
            fechaReservaInmobiliaria: fecha,
            fechaTransfClienteMyv: parseDate(body.fechaTransfClienteMyv) ?? reserva.fechaTransfClienteMyv,
            fechaTransfMyvInmobiliaria: parseDate(body.fechaTransfMyvInmobiliaria),
            ufDiaReserva: parseNum(body.ufDiaReserva),
            montoReservaCLP: monto === null ? reserva.montoReservaCLP : Math.round(monto),
            reservadaAt: new Date(),
            reservadaById: me.id,
          },
        });
        break;
      }
      case "procedimiento":
        await sendProcedimiento(id, me);
        break;
      case "correoInmobiliaria":
        await sendCorreoInmobiliaria(id, String(body.to ?? ""), me);
        break;
      case "devolucion": {
        const d = (body.devolucion ?? {}) as Record<string, unknown>;
        const keys = ["banco", "tipoCuenta", "numeroCuenta", "titular", "rutTitular", "monto", "observaciones"];
        const devolucion: Record<string, string> = {};
        for (const k of keys) if (d[k]) devolucion[k] = String(d[k]).slice(0, 500);
        if (!devolucion.banco || !devolucion.numeroCuenta || !devolucion.titular) {
          throw new Error("Completa banco, número de cuenta y titular");
        }
        await prisma.reserva.update({
          where: { id },
          data: { status: "DEVOLUCION_SOLICITADA", devolucion, devolucionAt: null },
        });
        break;
      }
      case "devuelta":
        if (reserva.status !== "DEVOLUCION_SOLICITADA") throw new Error("Primero registra la solicitud de devolución");
        await prisma.reserva.update({ where: { id }, data: { status: "DEVUELTA", devolucionAt: new Date() } });
        break;
      case "anular":
        await prisma.reserva.update({ where: { id }, data: { status: "ANULADA" } });
        break;
      case "reabrir":
        await prisma.reserva.update({
          where: { id },
          data: { status: reserva.reservadaAt ? "RESERVADA" : "PRE_RESERVA" },
        });
        break;
      default:
        throw new Error("Acción desconocida");
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }

  return NextResponse.json(await prisma.reserva.findUnique({ where: { id }, include: reservaInclude }));
}
