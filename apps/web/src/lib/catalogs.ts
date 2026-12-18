// Etiquetas y listas compartidas entre servidor y cliente.

export const DELIVERY_TYPE_LABELS = {
  INMEDIATA: "Entrega inmediata",
  FUTURA: "Entrega futura",
} as const;
export type DeliveryTypeKey = keyof typeof DELIVERY_TYPE_LABELS;

export const BUYER_PROFILE_LABELS = {
  DEPENDIENTE: "Dependiente",
  INDEPENDIENTE: "Independiente (boletas de honorarios)",
  DUENO_EMPRESA: "Dueño de empresa, socio o PYME",
  RENTISTA: "Rentista",
} as const;
export type BuyerProfileKey = keyof typeof BUYER_PROFILE_LABELS;

export const RESERVATION_STATUS = {
  PRE_RESERVA: { label: "Pre-reserva", color: "#f59e0b" },
  RESERVADA: { label: "Reservada", color: "#22c55e" },
  DEVOLUCION_SOLICITADA: { label: "Devolución solicitada", color: "#f97316" },
  DEVUELTA: { label: "Reserva devuelta", color: "#94a3b8" },
  ANULADA: { label: "Anulada", color: "#ef4444" },
} as const;
export type ReservationStatusKey = keyof typeof RESERVATION_STATUS;

export const RESERVATION_CHANNEL_LABELS = {
  CRM_INMOBILIARIA: "CRM de la inmobiliaria",
  CORREO: "Correo a la inmobiliaria",
} as const;

// Estados del documento tal como los ve el cliente y el equipo.
export const DOCUMENT_STATUS = {
  PENDING: { label: "Pendiente", color: "#94a3b8" },
  UPLOADED: { label: "Recibido", color: "#60a5fa" },
  APPROVED: { label: "Aprobado", color: "#22c55e" },
  REJECTED: { label: "Observado", color: "#f97316" },
} as const;

export const SHARED_DOC_CATEGORIES = {
  PROMESA: "Promesa de compraventa",
  OFERTA: "Oferta",
  ACTA_ENTREGA: "Acta de entrega",
  OTRO: "Otro documento",
} as const;

export const MEDIOS_LLEGADA = [
  "Campaña",
  "Propio",
  "Referido",
  "Redes sociales",
  "Sitio web",
  "Evento",
  "Otro",
] as const;

export const TIPOS_VENTA = ["Inversión", "Vivienda propia", "Otro"] as const;
export const DESTINOS_COMPRA = ["Vivienda", "Inversión", "Arriendo", "Otro"] as const;

export const CONTENT_TYPE_LABELS = {
  VIDEO: "Video",
  GUIA: "Guía",
  DOCUMENTO: "Documento",
} as const;

export function fmtUF(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return `UF ${v.toLocaleString("es-CL", { maximumFractionDigits: 2 })}`;
}

export function fmtCLP(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return `$${Math.round(v).toLocaleString("es-CL")}`;
}

export function fmtDate(v: string | Date | null | undefined): string {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-CL", { timeZone: "UTC" });
}

/** "2026-12-13" → Date en UTC, o null. */
export function parseDate(v: unknown): Date | null {
  if (!v || typeof v !== "string") return null;
  const d = new Date(v.length === 10 ? `${v}T00:00:00Z` : v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function parseNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Convierte filas a CSV con separador ";" y BOM, que Excel abre bien en español. */
export function toCSV(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [headers, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
}
