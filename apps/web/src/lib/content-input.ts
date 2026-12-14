import type { ContentType, Role } from "@/generated/prisma/enums";
import { STAFF_ROLES } from "@/lib/permissions";

export function contentData(b: Record<string, unknown>) {
  const data: {
    code?: string | null;
    title?: string;
    type?: ContentType;
    description?: string | null;
    url?: string | null;
    isActive?: boolean;
    trainingRoles?: Role[];
  } = {};
  if ("code" in b) data.code = b.code ? String(b.code).trim().toUpperCase().slice(0, 20) : null;
  if ("title" in b) data.title = String(b.title ?? "").trim().slice(0, 300);
  if ("type" in b && ["VIDEO", "GUIA", "DOCUMENTO"].includes(String(b.type))) data.type = b.type as ContentType;
  if ("description" in b) data.description = b.description ? String(b.description).slice(0, 2000) : null;
  if ("url" in b) {
    const u = b.url ? String(b.url).trim() : "";
    data.url = /^https?:\/\//i.test(u) ? u.slice(0, 1000) : null;
  }
  if ("isActive" in b) data.isActive = !!b.isActive;
  if ("trainingRoles" in b) {
    // Llega como arreglo (JSON) o como texto separado por comas (formulario con archivo).
    const raw = Array.isArray(b.trainingRoles) ? b.trainingRoles : String(b.trainingRoles ?? "").split(",");
    const valid = new Set<string>(STAFF_ROLES);
    data.trainingRoles = [...new Set(raw.map((r) => String(r).trim()).filter((r) => valid.has(r)))] as Role[];
  }
  return data;
}
