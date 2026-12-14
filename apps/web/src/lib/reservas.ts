import { prisma } from "./db";
import { parseDate, parseNum, DELIVERY_TYPE_LABELS, fmtCLP, fmtDate, fmtUF } from "./catalogs";
import { sendTemplateEmail } from "./email";
import { applicableRequirements, effectiveDeliveryType, contentLink, generateRequirementDocuments } from "./requirements";
import type { Prisma } from "@/generated/prisma/client";
import type { BuyerProfile, DeliveryType } from "@/generated/prisma/enums";

export { PRE_RESERVA_EXTRA_FIELDS } from "./reservas-fields";
import { PRE_RESERVA_EXTRA_FIELDS } from "./reservas-fields";

const VENTA_TEXT = ["tipoVenta", "campana", "medioLlegada", "medioLlegadaDetalle", "destinoCompra", "estadoVenta", "observaciones"] as const;
const VENTA_NUM = ["precioListaUF", "descuentoPct", "bonoPiePct", "piePct", "creditoPct", "precioTotalUF"] as const;
const VENTA_DATE = ["fechaIngresoEmpresa", "fechaSolicitudReserva", "fechaFirmaPromesa", "fechaFirmaEscritura"] as const;

/** Convierte el cuerpo de la API en datos de Venta (solo campos conocidos). */
export function ventaData(input: Record<string, unknown>): Prisma.VentaUncheckedUpdateInput {
  const data: Record<string, unknown> = {};
  for (const k of VENTA_TEXT) if (k in input) data[k] = input[k] ? String(input[k]).slice(0, 1000) : null;
  for (const k of VENTA_NUM) if (k in input) data[k] = parseNum(input[k]);
  for (const k of VENTA_DATE) if (k in input) data[k] = parseDate(input[k]);
  if ("clienteOtorgadoMyv" in input) data.clienteOtorgadoMyv = !!input.clienteOtorgadoMyv;
  if ("ejecutivoId" in input) data.ejecutivoId = input.ejecutivoId ? String(input.ejecutivoId) : null;
  if ("extra" in input && input.extra && typeof input.extra === "object") {
    const src = input.extra as Record<string, unknown>;
    const extra: Record<string, string> = {};
    for (const f of PRE_RESERVA_EXTRA_FIELDS) if (src[f.key]) extra[f.key] = String(src[f.key]).slice(0, 1000);
    data.extra = extra;
  }
  return data as Prisma.VentaUncheckedUpdateInput;
}

const UNIT_TEXT = ["unitNumber", "modelo", "tipologia", "orientacion", "storageNumber", "parkingNumber"] as const;
const UNIT_NUM = ["superficieM2", "superficieTerrazaM2", "precioListaUF", "precioEstacionamientoUF", "precioBodegaUF"] as const;

/** Campos de la ficha comercial de una unidad desde el cuerpo de la API. */
export function unidadFields(input: Record<string, unknown>) {
  const data: Record<string, unknown> = {};
  for (const k of UNIT_TEXT) if (k in input) data[k] = input[k] ? String(input[k]).slice(0, 200) : null;
  for (const k of UNIT_NUM) if (k in input) data[k] = parseNum(input[k]);
  if ("hasStorage" in input) data.hasStorage = !!input.hasStorage;
  if ("hasParking" in input) data.hasParking = !!input.hasParking;
  if ("deliveryType" in input) {
    data.deliveryType = input.deliveryType === "INMEDIATA" || input.deliveryType === "FUTURA" ? input.deliveryType : null;
  }
  return data as {
    unitNumber?: string | null;
    modelo?: string | null;
    tipologia?: string | null;
    orientacion?: string | null;
    storageNumber?: string | null;
    parkingNumber?: string | null;
    superficieM2?: number | null;
    superficieTerrazaM2?: number | null;
    precioListaUF?: number | null;
    precioEstacionamientoUF?: number | null;
    precioBodegaUF?: number | null;
    hasStorage?: boolean;
    hasParking?: boolean;
    deliveryType?: DeliveryType | null;
  };
}

export function isBuyerProfile(v: unknown): v is BuyerProfile {
  return v === "DEPENDIENTE" || v === "INDEPENDIENTE" || v === "DUENO_EMPRESA" || v === "RENTISTA";
}

export const reservaInclude = {
  unidad: {
    include: {
      proyecto: { include: { inmobiliaria: true } },
      status: true,
      client: { include: { user: { select: { id: true, name: true, email: true, rut: true } }, executive: { select: { id: true, name: true, email: true } } } },
      venta: { include: { ejecutivo: { select: { id: true, name: true } } } },
      documents: {
        where: { kind: "REQUESTED" as const },
        select: { id: true, title: true, status: true, phase: true, fileUrl: true, fileName: true },
        orderBy: { createdAt: "asc" as const },
      },
    },
  },
} satisfies Prisma.ReservaInclude;

export function unidadLabel(u: { unitNumber: string | null; name: string; type: string }) {
  return u.unitNumber ? `${u.type === "Departamento" ? "Depto." : u.type} ${u.unitNumber}` : u.name;
}

/** Avisa la pre-reserva por correo a la lista de ventas y a los gerentes de ventas activos. */
export async function notifyPreReserva(reservaId: string, sentBy: { id: string; name: string }) {
  const reserva = await prisma.reserva.findUniqueOrThrow({ where: { id: reservaId }, include: reservaInclude });
  const settings = await prisma.settings.findFirst();
  const managers = await prisma.user.findMany({
    where: { role: "SALES_MANAGER", isActive: true },
    select: { email: true },
  });
  const to = new Set<string>(managers.map((m) => m.email));
  for (const e of (settings?.preReservaNotifyEmails ?? "").split(/[,;\s]+/)) if (e.includes("@")) to.add(e.trim());

  const u = reserva.unidad;
  const dt = effectiveDeliveryType(u);
  const vars = {
    nombre: u.client.user.name,
    rut: u.client.user.rut ?? "",
    proyecto: u.proyecto?.name ?? u.name,
    inmobiliaria: u.proyecto?.inmobiliaria.name ?? "",
    unidad: unidadLabel(u),
    asesor: u.client.executive?.name ?? sentBy.name,
    tipo_entrega: dt ? DELIVERY_TYPE_LABELS[dt] : "Sin definir",
    link: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/admin/reservas/${reserva.id}`,
  };
  let sent = 0;
  for (const email of to) {
    try {
      await sendTemplateEmail("AVISO_PRE_RESERVA", email, vars, {
        clientId: u.clientId,
        sentById: sentBy.id,
        sentByName: sentBy.name,
      });
      sent++;
    } catch (e) {
      console.error("Aviso pre-reserva:", e);
    }
  }
  return sent;
}

/**
 * Envía al cliente el procedimiento de reserva (según entrega inmediata o futura), con los
 * requisitos de la 2.ª fase según su perfil, y crea esas solicitudes de documentos.
 */
export async function sendProcedimiento(reservaId: string, sentBy: { id: string; name: string }) {
  const reserva = await prisma.reserva.findUniqueOrThrow({ where: { id: reservaId }, include: reservaInclude });
  const u = reserva.unidad;
  const dt = effectiveDeliveryType(u) ?? "INMEDIATA";
  const settings = await prisma.settings.findFirst();

  await generateRequirementDocuments({ unidadId: u.id, phase: 2, requestedById: sentBy.id });
  const reqs = await applicableRequirements(2, dt, u.client.buyerProfile);
  const lista = reqs
    .map((r) => {
      const link = contentLink(r.content);
      return `• ${r.name}${link ? ` (guía: ${link})` : ""}`;
    })
    .join("\n");

  const key = dt === "FUTURA" ? "PROCEDIMIENTO_RESERVA_FUTURA" : "PROCEDIMIENTO_RESERVA_INMEDIATA";
  const ok = await sendTemplateEmail(
    key,
    u.client.user.email,
    {
      nombre: u.client.user.name,
      proyecto: u.proyecto?.name ?? u.name,
      unidad: unidadLabel(u),
      monto_reserva: reserva.montoReservaCLP ? fmtCLP(reserva.montoReservaCLP) : "",
      datos_bancarios: settings?.reservaBankInfo ?? "",
      requisitos_fase2: u.client.buyerProfile
        ? lista
        : `${lista}\n(Tu asesor te indicará los documentos según tu perfil laboral.)`,
      asesor: u.client.executive?.name ?? sentBy.name,
    },
    { clientId: u.clientId, sentById: sentBy.id, sentByName: sentBy.name }
  );
  if (!ok) throw new Error(`Falta la plantilla ${key}`);
  await prisma.reserva.update({ where: { id: reservaId }, data: { procedimientoEnviadoAt: new Date() } });
}

/**
 * Envía la reserva a la inmobiliaria con la plantilla RESERVA_INMOBILIARIA (vía "correo a la
 * inmobiliaria"). Guarda el correo en la inmobiliaria para la próxima vez y queda en el
 * historial de correos del cliente.
 */
export async function sendCorreoInmobiliaria(reservaId: string, to: string, sentBy: { id: string; name: string }) {
  const email = to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Indica un correo válido de la inmobiliaria");
  const reserva = await prisma.reserva.findUniqueOrThrow({ where: { id: reservaId }, include: reservaInclude });
  const u = reserva.unidad;
  const ok = await sendTemplateEmail(
    "RESERVA_INMOBILIARIA",
    email,
    {
      inmobiliaria: u.proyecto?.inmobiliaria.name ?? "",
      proyecto: u.proyecto?.name ?? u.name,
      unidad: unidadLabel(u),
      estacionamiento: u.hasParking ? u.parkingNumber || "Sí" : "No",
      bodega: u.hasStorage ? u.storageNumber || "Sí" : "No",
      precio_lista: u.precioListaUF ? fmtUF(u.precioListaUF) : "",
      cliente: u.client.user.name,
      rut: u.client.user.rut ?? "",
      correo_cliente: u.client.user.email,
      telefono: u.client.phone ?? "",
      monto_reserva: reserva.montoReservaCLP ? fmtCLP(reserva.montoReservaCLP) : "",
      fecha_transferencia: fmtDate(reserva.fechaTransfMyvInmobiliaria ?? reserva.fechaTransfClienteMyv),
      asesor: u.venta?.ejecutivo?.name ?? u.client.executive?.name ?? sentBy.name,
    },
    { clientId: u.clientId, sentById: sentBy.id, sentByName: sentBy.name }
  );
  if (!ok) throw new Error("Falta la plantilla RESERVA_INMOBILIARIA");
  if (u.proyecto && !u.proyecto.inmobiliaria.reservaEmail) {
    await prisma.inmobiliaria.update({ where: { id: u.proyecto.inmobiliaria.id }, data: { reservaEmail: email } });
  }
}
