import type { ContentType } from "@/generated/prisma/enums";

export function contentData(b: Record<string, unknown>) {
  const data: {
    code?: string | null;
    title?: string;
    type?: ContentType;
    description?: string | null;
    url?: string | null;
    isActive?: boolean;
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
  return data;
}
