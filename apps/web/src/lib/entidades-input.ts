import { isValidEmail } from "@/lib/team-rules";

const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined;
};

/** Datos editables de una entidad, validados. Los porcentajes llegan como fracción (0.25 = 25 %). */
export function entidadData(b: Record<string, unknown>) {
  const d: Record<string, unknown> = {};
  if ("nombre" in b) d.nombre = String(b.nombre ?? "").trim().slice(0, 120);
  if ("tipo" in b) d.tipo = b.tipo === "MUTUARIA" ? "MUTUARIA" : "BANCO";
  if ("tasaAnual" in b) d.tasaAnual = num(b.tasaAnual, 0, 0.3);
  if ("plazoMin" in b) d.plazoMin = num(b.plazoMin, 1, 40);
  if ("plazoMax" in b) d.plazoMax = num(b.plazoMax, 1, 40);
  if ("financiamiento" in b) d.financiamiento = num(b.financiamiento, 0.1, 1);
  if ("cargaDividendo" in b) d.cargaDividendo = num(b.cargaDividendo, 0.05, 1);
  if ("cargaTotal" in b) d.cargaTotal = num(b.cargaTotal, 0.05, 1);
  if ("edadMaxima" in b) d.edadMaxima = num(b.edadMaxima, 40, 100);
  if ("rentaMinima" in b) d.rentaMinima = b.rentaMinima === null || b.rentaMinima === "" ? null : num(b.rentaMinima, 0, 1e9);
  if ("aceptaCodeudorIndependiente" in b) d.aceptaCodeudorIndependiente = !!b.aceptaCodeudorIndependiente;
  if ("notas" in b) d.notas = b.notas ? String(b.notas).slice(0, 1000) : null;
  if ("activa" in b) d.activa = !!b.activa;
  if ("orden" in b) d.orden = num(b.orden, 0, 999);
  for (const k of Object.keys(d)) if (d[k] === undefined) delete d[k];
  if (typeof d.plazoMin === "number") d.plazoMin = Math.round(d.plazoMin);
  if (typeof d.plazoMax === "number") d.plazoMax = Math.round(d.plazoMax);
  if (typeof d.edadMaxima === "number") d.edadMaxima = Math.round(d.edadMaxima);
  if (typeof d.rentaMinima === "number") d.rentaMinima = Math.round(d.rentaMinima);
  return d;
}

export function ejecutivosData(raw: unknown): { id?: string; nombre: string; email: string; telefono: string | null; activo: boolean }[] | string {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const r of raw.slice(0, 30) as Record<string, unknown>[]) {
    const nombre = String(r.nombre ?? "").trim().slice(0, 120);
    const email = String(r.email ?? "").trim().toLowerCase();
    if (!nombre && !email) continue;
    if (!nombre || !isValidEmail(email)) return `Revisa el ejecutivo "${nombre || email}": nombre y correo válido son obligatorios`;
    out.push({ id: typeof r.id === "string" ? r.id : undefined, nombre, email, telefono: r.telefono ? String(r.telefono).slice(0, 30) : null, activo: r.activo !== false });
  }
  return out;
}
