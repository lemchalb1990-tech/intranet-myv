import type { BuyerProfile, DeliveryType } from "@/generated/prisma/enums";

export function requirementData(b: Record<string, unknown>) {
  const data: {
    name?: string;
    description?: string | null;
    phase?: number;
    deliveryType?: DeliveryType | null;
    buyerProfile?: BuyerProfile | null;
    isActive?: boolean;
    contentId?: string | null;
    order?: number;
  } = {};
  if ("name" in b) data.name = String(b.name ?? "").trim().slice(0, 300);
  if ("description" in b) data.description = b.description ? String(b.description).slice(0, 1000) : null;
  if ("phase" in b) data.phase = Number(b.phase) === 2 ? 2 : 1;
  if ("deliveryType" in b) data.deliveryType = b.deliveryType === "INMEDIATA" || b.deliveryType === "FUTURA" ? b.deliveryType : null;
  if ("buyerProfile" in b) {
    data.buyerProfile = ["DEPENDIENTE", "INDEPENDIENTE", "DUENO_EMPRESA", "RENTISTA"].includes(String(b.buyerProfile))
      ? (b.buyerProfile as BuyerProfile)
      : null;
  }
  if ("isActive" in b) data.isActive = !!b.isActive;
  if ("contentId" in b) data.contentId = b.contentId ? String(b.contentId) : null;
  if ("order" in b && Number.isFinite(Number(b.order))) data.order = Number(b.order);
  return data;
}
