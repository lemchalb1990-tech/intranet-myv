/**
 * Evaluador de crédito hipotecario (fase 1). Replica la planilla de MYV
 * "UF que pueden aprobar": dividendo = (crédito × i / (1 − (1 + i)^−n) + seguros) × UF,
 * con i = (1 + tasa anual)^(1/12) − 1 (tasa mensual equivalente) y seguros = 0,7 UF fijas al mes;
 * renta mínima = dividendo / capacidad de pago. Sin dependencias de servidor (se usa en el navegador).
 * El pre-análisis por entidad (políticas de cada banco y mutuaria) es de la fase 2.
 */

export interface CalculatorParams {
  /** Tasa anual, por ejemplo 0.045 = 4,5 %. */
  tasaAnual: number;
  plazoAnios: number;
  /** Porcentaje del precio que financia el crédito, por ejemplo 0.8. */
  financiamiento: number;
  /** Porción de la renta que puede ir al dividendo, por ejemplo 0.3. */
  capacidad: number;
  /** Seguros de desgravamen e incendio, en UF fijas al mes (la planilla usa 0,7). */
  segurosUF: number;
}

export const DEFAULT_CALCULATOR_PARAMS: CalculatorParams = {
  tasaAnual: 0.045,
  plazoAnios: 30,
  financiamiento: 0.8,
  capacidad: 0.3,
  segurosUF: 0.7,
};

const LIMITS: Record<keyof CalculatorParams, [number, number]> = {
  tasaAnual: [0, 0.3],
  plazoAnios: [1, 40],
  financiamiento: [0.1, 1],
  capacidad: [0.05, 0.8],
  segurosUF: [0, 10],
};

export function sanitizeParams(raw: unknown): CalculatorParams {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_CALCULATOR_PARAMS };
  for (const k of Object.keys(LIMITS) as (keyof CalculatorParams)[]) {
    const v = Number(src[k]);
    if (Number.isFinite(v)) out[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
  }
  return out;
}

/** Factor de cuota: dividendo por cada UF de crédito (sin seguros), con tasa mensual equivalente. */
export function cuotaFactor(tasaAnual: number, plazoAnios: number): number {
  const n = Math.round(plazoAnios * 12);
  const i = Math.pow(1 + tasaAnual, 1 / 12) - 1;
  if (n <= 0) return 0;
  if (i === 0) return 1 / n;
  return i / (1 - Math.pow(1 + i, -n));
}

export interface PorPrecioInput {
  precioUF: number;
  /** Bono pie de la inmobiliaria (% del precio), reduce el pie que paga el cliente. */
  bonoPie: number;
  /** Parte del pie pagada al firmar la promesa (% del precio). */
  upfront: number;
  /** Cuotas en que se paga el resto del pie (0 = al contado). */
  cuotasPie: number;
  rentaCliente: number;
  deudasMensuales: number;
  uf: number;
}

export function porPrecio(p: CalculatorParams, x: PorPrecioInput) {
  const credito = x.precioUF * p.financiamiento;
  const factor = cuotaFactor(p.tasaAnual, p.plazoAnios);
  const dividendoUF = credito > 0 ? credito * factor + p.segurosUF : 0;
  const dividendo = dividendoUF * x.uf;
  const rentaMinima = p.capacidad > 0 ? dividendo / p.capacidad : 0;
  const piePct = Math.max(0, 1 - p.financiamiento - x.bonoPie);
  const pieUF = x.precioUF * piePct;
  const upfrontUF = x.precioUF * Math.min(x.upfront, piePct);
  const saldoPieUF = Math.max(0, pieUF - upfrontUF);
  const cuotaPieUF = x.cuotasPie > 0 ? saldoPieUF / x.cuotasPie : 0;
  const carga = x.rentaCliente > 0 ? dividendo / x.rentaCliente : null;
  const cargaTotal = x.rentaCliente > 0 ? (dividendo + x.deudasMensuales) / x.rentaCliente : null;
  return {
    creditoUF: credito,
    dividendoUF,
    dividendo,
    rentaMinima,
    bonoPieUF: x.precioUF * x.bonoPie,
    piePct,
    pieUF,
    pie: pieUF * x.uf,
    upfrontUF,
    saldoPieUF,
    cuotaPieUF,
    cuotaPie: cuotaPieUF * x.uf,
    carga,
    cargaTotal,
    faltaRenta: x.rentaCliente > 0 ? Math.max(0, rentaMinima - x.rentaCliente) : null,
    cumple: x.rentaCliente > 0 ? x.rentaCliente >= rentaMinima : null,
  };
}

export interface PorRentaInput {
  rentaCliente: number;
  deudasMensuales: number;
  uf: number;
}

export function porRenta(p: CalculatorParams, x: PorRentaInput) {
  const dividendoMax = Math.max(0, x.rentaCliente * p.capacidad - x.deudasMensuales);
  const dividendoMaxUF = x.uf > 0 ? dividendoMax / x.uf : 0;
  const factor = cuotaFactor(p.tasaAnual, p.plazoAnios);
  const creditoMaxUF = factor > 0 ? Math.max(0, dividendoMaxUF - p.segurosUF) / factor : 0;
  const precioMaxUF = p.financiamiento > 0 ? creditoMaxUF / p.financiamiento : 0;
  return {
    dividendoMax,
    dividendoMaxUF,
    creditoMaxUF,
    creditoMax: creditoMaxUF * x.uf,
    precioMaxUF,
    pieUF: precioMaxUF - creditoMaxUF,
  };
}
