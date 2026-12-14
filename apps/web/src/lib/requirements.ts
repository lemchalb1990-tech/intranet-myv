import { prisma } from "./db";
import type { DeliveryType, BuyerProfile } from "@/generated/prisma/enums";

/** Tipo de entrega efectivo de una unidad: el suyo, o el de su proyecto. */
export function effectiveDeliveryType(unidad: {
  deliveryType: DeliveryType | null;
  proyecto?: { deliveryType: DeliveryType | null; deliveryStatus?: string | null } | null;
}): DeliveryType | null {
  if (unidad.deliveryType) return unidad.deliveryType;
  if (unidad.proyecto?.deliveryType) return unidad.proyecto.deliveryType;
  if (unidad.proyecto?.deliveryStatus === "ENTREGA_INMEDIATA") return "INMEDIATA";
  if (unidad.proyecto?.deliveryStatus) return "FUTURA";
  return null;
}

/** Requisitos activos que aplican a una fase, tipo de entrega y perfil del comprador. */
export async function applicableRequirements(
  phase: number,
  deliveryType: DeliveryType | null,
  buyerProfile: BuyerProfile | null
) {
  return prisma.requirementTemplate.findMany({
    where: {
      phase,
      isActive: true,
      AND: [
        { OR: [{ deliveryType: null }, ...(deliveryType ? [{ deliveryType }] : [])] },
        { OR: [{ buyerProfile: null }, ...(buyerProfile ? [{ buyerProfile }] : [])] },
      ],
    },
    include: { content: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  });
}

/**
 * Crea las solicitudes de documentos de una fase para una unidad.
 * No duplica requisitos ya solicitados para esa unidad. Devuelve los documentos creados.
 */
export async function generateRequirementDocuments(opts: {
  unidadId: string;
  phase: number;
  requestedById: string;
}) {
  const unidad = await prisma.unidad.findUnique({
    where: { id: opts.unidadId },
    include: { proyecto: true, client: true, documents: { select: { requirementId: true } } },
  });
  if (!unidad) throw new Error("Unidad no encontrada");

  const reqs = await applicableRequirements(
    opts.phase,
    effectiveDeliveryType(unidad),
    unidad.client.buyerProfile
  );
  const existing = new Set(unidad.documents.map((d) => d.requirementId).filter(Boolean));
  const toCreate = reqs.filter((r) => !existing.has(r.id));

  const created = [];
  for (const r of toCreate) {
    created.push(
      await prisma.document.create({
        data: {
          title: r.name,
          requestNote: r.description,
          clientId: unidad.clientId,
          projectId: unidad.id,
          requestedById: opts.requestedById,
          requirementId: r.id,
          phase: opts.phase,
        },
        include: { requirement: { include: { content: true } } },
      })
    );
  }
  return created;
}

/** Link a la guía o video asociado a un requisito, si existe. */
export function contentLink(content: { id: string; url: string | null; fileUrl: string | null } | null | undefined) {
  if (!content) return null;
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return content.url || (content.fileUrl ? `${base}${content.fileUrl}` : null);
}
