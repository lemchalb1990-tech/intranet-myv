// Se usa en el navegador y en el servidor: sin imports del servidor.
import { cuotaFactor } from "@/lib/calculator";

export interface EntidadReglas {
  id: string;
  nombre: string;
  tipo: "BANCO" | "MUTUARIA";
  tasaAnual: number;
  plazoMin: number;
  plazoMax: number;
  financiamiento: number;
  cargaDividendo: number;
  cargaTotal: number;
  edadMaxima: number;
  rentaMinima: number | null;
  aceptaCodeudorIndependiente: boolean;
}

export interface Simulacion {
  valorUF: number;
  pieUF: number;
  plazo: number;
  /** Renta líquida mensual combinada (titular + codeudor), en pesos. */
  renta: number;
  /** Deudas mensuales vigentes (consumo e hipotecarios), en pesos. */
  deudas: number;
  uf: number;
  edadTitular?: number | null;
  codeudorIndependiente?: boolean;
  /** Seguros de desgravamen e incendio, UF al mes. */
  segurosUF?: number;
}

export type Resultado = "FACTIBLE" | "OBSERVACIONES" | "NO_FACTIBLE";

export const RESULTADO_LABEL: Record<Resultado, { label: string; cls: string }> = {
  FACTIBLE: { label: "Factible", cls: "bg-green-50 text-green-700" },
  OBSERVACIONES: { label: "Con observaciones", cls: "bg-amber-50 text-amber-700" },
  NO_FACTIBLE: { label: "No factible", cls: "bg-red-50 text-red-700" },
};

const pct = (n: number) => `${(n * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;

/**
 * Evalúa una operación con las reglas de una entidad:
 * dividendo = crédito × factor de cuota (tasa mensual equivalente) + seguros.
 */
export function evaluarEntidad(e: EntidadReglas, s: Simulacion) {
  const creditoUF = Math.max(0, s.valorUF - s.pieUF);
  const plazo = Math.min(e.plazoMax, Math.max(e.plazoMin, Math.round(s.plazo)));
  const dividendoUF = creditoUF > 0 ? creditoUF * cuotaFactor(e.tasaAnual, plazo) + (s.segurosUF ?? 0.7) : 0;
  const dividendo = dividendoUF * s.uf;
  const carga = s.renta > 0 ? dividendo / s.renta : null;
  const cargaTotal = s.renta > 0 ? (dividendo + s.deudas) / s.renta : null;

  const no: string[] = [];
  const obs: string[] = [];
  if (s.valorUF > 0 && creditoUF / s.valorUF > e.financiamiento + 1e-9) no.push(`Financia hasta ${pct(e.financiamiento)} (pide ${pct(creditoUF / s.valorUF)})`);
  if (e.rentaMinima && s.renta < e.rentaMinima) no.push(`Renta mínima $ ${e.rentaMinima.toLocaleString("es-CL")}`);
  if (carga !== null && carga > e.cargaDividendo) no.push(`Dividendo ${pct(carga)} de la renta (tope ${pct(e.cargaDividendo)})`);
  else if (carga !== null && carga > e.cargaDividendo - 0.015) obs.push(`Dividendo cerca del tope de ${pct(e.cargaDividendo)}`);
  if (cargaTotal !== null && cargaTotal > e.cargaTotal) no.push(`Deudas ${pct(cargaTotal)} de la renta (tope ${pct(e.cargaTotal)})`);
  if (s.edadTitular && s.edadTitular + plazo > e.edadMaxima) obs.push(`Edad + plazo ${s.edadTitular + plazo} (máximo ${e.edadMaxima})`);
  if (plazo !== Math.round(s.plazo)) obs.push(`Plazo ajustado a ${plazo} años (${e.plazoMin}–${e.plazoMax})`);
  if (s.codeudorIndependiente && !e.aceptaCodeudorIndependiente) obs.push("No acepta independientes como codeudor");
  if (s.renta <= 0) obs.push("Falta la renta para calcular la carga");

  const resultado: Resultado = no.length ? "NO_FACTIBLE" : obs.length ? "OBSERVACIONES" : "FACTIBLE";
  return { entidad: e, creditoUF, plazo, dividendoUF, dividendo, carga, cargaTotal, resultado, regla: [...no, ...obs].join(" · ") || null };
}

/** Ordena: factibles primero y, dentro de cada grupo, menor dividendo. */
export function ranking(entidades: EntidadReglas[], s: Simulacion) {
  const peso: Record<Resultado, number> = { FACTIBLE: 0, OBSERVACIONES: 1, NO_FACTIBLE: 2 };
  return entidades.map((e) => evaluarEntidad(e, s)).sort((a, b) => peso[a.resultado] - peso[b.resultado] || a.dividendoUF - b.dividendoUF);
}
