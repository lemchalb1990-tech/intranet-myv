/**
 * Evaluador de crédito hipotecario. Sin dependencias de servidor (se usa en el navegador).
 *
 * Fórmula de la planilla de MYV "UF que pueden aprobar":
 *   dividendo = crédito × i / (1 − (1 + i)^−n) + seguros (UF fijas al mes), con i = (1 + tasa anual)^(1/12) − 1.
 *
 * Reglas del evaluador hipotecario de referencia (documentos/evaluador-hipotecario.html):
 * - Tres topes de carga hipotecaria (25 %, 30 % y 33 %): (dividendo nuevo + dividendos vigentes) / renta.
 * - Endeudamiento global máximo 50 %: (dividendos + deudas de consumo) / renta. Si exige más renta que el
 *   tope hipotecario, manda el global.
 * - DICOM con morosidades vigentes: no es sujeto de crédito. Si es el complemento, su renta y deudas no se consideran.
 * - Edad + plazo no puede superar la edad límite del seguro de desgravamen (80).
 * - Alertas por antigüedad laboral y bancarización menor a 12 meses y por morosidades aclaradas.
 * - Complemento de rentas, compra para invertir (arriendo y rentabilidad bruta) y pie en cuotas con cuotón.
 * El pre-análisis por entidad (política de cada banco y mutuaria) se suma en la fase 2.
 */

export interface CalculatorParams {
  /** Tasa anual, por ejemplo 0.045 = 4,5 %. */
  tasaAnual: number;
  plazoAnios: number;
  /** Porcentaje del precio que financia el crédito, por ejemplo 0.8. */
  financiamiento: number;
  /** Seguros de desgravamen e incendio, en UF fijas al mes. */
  segurosUF: number;
  /** Topes de carga hipotecaria sobre la renta, de menor a mayor. */
  topes: number[];
  /** Endeudamiento total máximo sobre la renta (dividendos + consumo). */
  topeGlobal: number;
  /** Edad máxima al término del crédito (seguro de desgravamen). */
  edadLimite: number;
}

export const DEFAULT_CALCULATOR_PARAMS: CalculatorParams = {
  tasaAnual: 0.045,
  plazoAnios: 30,
  financiamiento: 0.8,
  segurosUF: 0.7,
  topes: [0.25, 0.3, 0.33],
  topeGlobal: 0.5,
  edadLimite: 80,
};

const LIMITS = {
  tasaAnual: [0, 0.3],
  plazoAnios: [1, 40],
  financiamiento: [0.1, 1],
  segurosUF: [0, 10],
  topeGlobal: [0.1, 1],
  edadLimite: [50, 100],
} as const;

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export function sanitizeParams(raw: unknown): CalculatorParams {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: CalculatorParams = { ...DEFAULT_CALCULATOR_PARAMS, topes: [...DEFAULT_CALCULATOR_PARAMS.topes] };
  for (const k of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const v = Number(src[k]);
    if (Number.isFinite(v)) out[k] = clamp(v, LIMITS[k]);
  }
  if (Array.isArray(src.topes)) {
    const t = src.topes.map(Number).filter((n) => Number.isFinite(n) && n > 0 && n <= 1);
    if (t.length > 0) out.topes = [...new Set(t)].sort((a, b) => a - b).slice(0, 5);
  }
  return out;
}

/** Nombre de referencia de cada tope. */
export function topeLabel(t: number): string {
  const p = Math.round(t * 1000) / 10;
  if (p === 25) return "Bancos conservadores";
  if (p === 30) return "Estándar bancario";
  if (p === 33) return "Tope máximo del mercado";
  return "Tope de carga";
}

/** Factor de cuota: dividendo por cada UF de crédito (sin seguros), con tasa mensual equivalente. */
export function cuotaFactor(tasaAnual: number, plazoAnios: number): number {
  const n = Math.round(plazoAnios * 12);
  const i = Math.pow(1 + tasaAnual, 1 / 12) - 1;
  if (n <= 0) return 0;
  if (i === 0) return 1 / n;
  return i / (1 - Math.pow(1 + i, -n));
}

export type TipoTrabajador = "Dependiente" | "Independiente" | "Socio de Empresa";
export type Antiguedad = "" | "Menor a 12 meses" | "Mayor a 12 meses";
export type Dicom = "Sin morosidades" | "Morosidades aclaradas" | "Morosidades vigentes";

export interface Persona {
  renta: number;
  edad: number;
  /** Deudas de consumo mensuales: tarjetas, créditos de consumo, líneas. */
  consumo: number;
  /** Dividendos hipotecarios vigentes de otras propiedades. */
  hipotecarios: number;
  tipo: TipoTrabajador;
  profesional: boolean;
  antLaboral: Antiguedad;
  antBancaria: Antiguedad;
  dicom: Dicom;
}

export const PERSONA_VACIA: Persona = {
  renta: 0,
  edad: 0,
  consumo: 0,
  hipotecarios: 0,
  tipo: "Dependiente",
  profesional: true,
  antLaboral: "",
  antBancaria: "",
  dicom: "Sin morosidades",
};

export interface EvalInput {
  precioUF: number;
  uf: number;
  titular: Persona;
  /** Complemento de rentas (cónyuge, codeudor, etc.), si aplica. */
  complemento: Persona | null;
  destino: "Vivir" | "Invertir";
  /** Arriendo estimado (CLP/mes) si es inversión. */
  arriendo: number;
  /** Ahorro disponible para el pie (CLP). */
  ahorro: number;
  /** Bono pie de la inmobiliaria (% del precio), reduce el pie que paga el cliente. */
  bonoPie: number;
  /** Parte del pie que se paga al contado (% del precio). Con cuotas, el resto del pie va en cuotas. */
  upfront: number;
  /** Cuotas del pie (0 = todo al contado). */
  cuotasPie: number;
  /** Cuotón (UF) dentro del pie en cuotas. */
  cuotonUF: number;
  cuotonMomento: "Al inicio" | "Al final";
}

export interface Alerta {
  nivel: "rojo" | "amarillo";
  texto: string;
}

function alertasPerfil(quien: string, p: Persona): Alerta[] {
  const a: Alerta[] = [];
  if (p.antLaboral === "Menor a 12 meses") {
    a.push({
      nivel: "amarillo",
      texto:
        p.tipo === "Dependiente"
          ? `${quien}: dependiente con menos de 12 meses de antigüedad. La banca exige mínimo 1 año o continuidad laboral demostrable.`
          : `${quien}: ${p.tipo.toLowerCase()} con menos de 12 meses de actividad. La banca pide 2 años de boletas o balances como regla general.`,
    });
  }
  if (p.antBancaria === "Menor a 12 meses") {
    a.push({ nivel: "amarillo", texto: `${quien}: bancarización menor a 12 meses. Historial financiero corto, puede restar en la evaluación.` });
  }
  if (p.dicom === "Morosidades aclaradas") {
    a.push({ nivel: "amarillo", texto: `${quien}: morosidades aclaradas. Algunos bancos castigan el historial reciente; tener a mano los certificados de aclaración.` });
  }
  return a;
}

function alertaEdad(quien: string, edad: number, p: CalculatorParams): Alerta | null {
  if (!(edad > 0)) return null;
  const termino = edad + p.plazoAnios;
  if (termino > p.edadLimite) {
    return {
      nivel: "rojo",
      texto: `${quien} con ${termino} años al término del crédito: el seguro de desgravamen no acepta superar los ${p.edadLimite}. Plazo máximo: ${Math.max(p.edadLimite - edad, 0)} años.`,
    };
  }
  if (termino > p.edadLimite - 5) {
    return {
      nivel: "amarillo",
      texto: `${quien} con ${termino} años al término del crédito, cerca del límite de ${p.edadLimite}: validar el plazo con la entidad antes de comprometerlo.`,
    };
  }
  return null;
}

export function evaluar(p: CalculatorParams, x: EvalInput) {
  const creditoUF = x.precioUF * p.financiamiento;
  const dividendoUF = creditoUF > 0 ? creditoUF * cuotaFactor(p.tasaAnual, p.plazoAnios) + p.segurosUF : 0;
  const dividendo = dividendoUF * x.uf;

  const dicomVigente = x.titular.dicom === "Morosidades vigentes";
  const comp = x.complemento;
  const compBloqueado = !!comp && comp.dicom === "Morosidades vigentes";
  const compVale = comp && !compBloqueado ? comp : null;

  const rentaTotal = x.titular.renta + (compVale?.renta ?? 0);
  const consumoTotal = x.titular.consumo + (compVale?.consumo ?? 0);
  const hipTotal = x.titular.hipotecarios + (compVale?.hipotecarios ?? 0);
  const hayRenta = rentaTotal > 0;

  const rentaMinGlobal = (dividendo + hipTotal + consumoTotal) / p.topeGlobal;
  const escenarios = p.topes.map((tope) => {
    const rentaMinHip = (dividendo + hipTotal) / tope;
    const rentaMin = Math.max(rentaMinHip, rentaMinGlobal);
    const limitaConsumo = rentaMinGlobal > rentaMinHip;
    const apto = hayRenta && !dicomVigente && rentaTotal >= rentaMin;
    return {
      tope,
      label: topeLabel(tope),
      rentaMinHip,
      rentaMinGlobal,
      rentaMin,
      limitaConsumo,
      apto,
      brecha: hayRenta && !apto && !dicomVigente ? rentaMin - rentaTotal : 0,
    };
  });
  const aptos = escenarios.filter((e) => e.apto);

  const cargaHip = hayRenta ? (dividendo + hipTotal) / rentaTotal : null;
  const cargaGlobal = hayRenta ? (dividendo + hipTotal + consumoTotal) / rentaTotal : null;
  const margenConsumo = hayRenta ? p.topeGlobal * rentaTotal - (dividendo + hipTotal + consumoTotal) : null;

  // Pie: lo que no financia el crédito, menos el bono pie. Con cuotas, el upfront va al contado y el resto en cuotas.
  const piePct = Math.max(0, 1 - p.financiamiento - x.bonoPie);
  const pieUF = x.precioUF * piePct;
  const bonoPieUF = x.precioUF * x.bonoPie;
  const cuotas = Math.max(0, Math.round(x.cuotasPie));
  const contadoUF = cuotas > 0 ? Math.min(x.precioUF * x.upfront, pieUF) : pieUF;
  const enCuotasUF = pieUF - contadoUF;
  const cuotonUF = cuotas > 0 ? Math.min(Math.max(0, x.cuotonUF), enCuotasUF) : 0;
  const cuotaUF = cuotas > 0 ? (enCuotasUF - cuotonUF) / cuotas : 0;
  const cuota = cuotaUF * x.uf;
  const contado = contadoUF * x.uf;
  const ahorroCubre = x.ahorro > 0 ? x.ahorro >= contado : null;

  const inversion =
    x.destino === "Invertir" && x.arriendo > 0
      ? {
          conCuota: dividendo + cuota - x.arriendo,
          sinCuota: dividendo - x.arriendo,
          rentabilidadBruta: x.precioUF * x.uf > 0 ? (x.arriendo * 12) / (x.precioUF * x.uf) : 0,
        }
      : null;

  const alertas: Alerta[] = [];
  if (dicomVigente) alertas.push({ nivel: "rojo", texto: "Cliente con morosidades vigentes en DICOM: rechazo automático en toda la banca. Primero debe aclarar o repactar." });
  alertas.push(...alertasPerfil("Cliente", x.titular));
  const ae = alertaEdad("Cliente", x.titular.edad, p);
  if (ae) alertas.push(ae);
  if (comp) {
    if (compBloqueado) {
      alertas.push({ nivel: "rojo", texto: "Complemento con morosidades vigentes en DICOM: su renta y sus deudas quedan fuera de la evaluación hasta que aclare." });
    } else {
      alertas.push(...alertasPerfil("Complemento", comp));
    }
    const ac = alertaEdad("Complemento", comp.edad, p);
    if (ac) alertas.push(ac);
  }

  let conclusion: string;
  if (!hayRenta) conclusion = "Ingresa la renta del cliente para evaluar.";
  else if (dicomVigente) conclusion = "No es sujeto de crédito mientras mantenga morosidades vigentes en DICOM. Primer paso: aclarar o repactar, y luego reevaluar.";
  else if (aptos.length === escenarios.length) conclusion = "Califica en todo el mercado.";
  else if (aptos.length === 0)
    conclusion = "No califica con estos datos. Alternativas: sumar un complemento de rentas, consolidar o prepagar deudas de consumo, más pie o un plazo más largo.";
  else conclusion = `Califica solo en entidades con ${aptos.map((e) => `tope ${Math.round(e.tope * 100)} %`).join(" y ")}.`;

  return {
    creditoUF,
    dividendoUF,
    dividendo,
    rentaTotal,
    consumoTotal,
    hipTotal,
    dicomVigente,
    compBloqueado,
    escenarios,
    aptos: aptos.length,
    cargaHip,
    cargaGlobal,
    margenConsumo,
    limitaConsumo: escenarios.some((e) => e.limitaConsumo),
    pie: { piePct, pieUF, bonoPieUF, contadoUF, contado, enCuotasUF, cuotonUF, cuotas, cuotaUF, cuota, ahorroCubre, falta: Math.max(0, contado - x.ahorro) },
    costoMensual: dividendo + cuota,
    inversion,
    alertas,
    conclusion,
  };
}

/**
 * Cuánto puede comprar con su renta, por cada tope: el dividendo máximo es el menor entre
 * (renta × tope − dividendos vigentes) y (renta × tope global − dividendos vigentes − consumo).
 */
export function porRenta(p: CalculatorParams, x: { renta: number; consumo: number; hipotecarios: number; uf: number }) {
  const factor = cuotaFactor(p.tasaAnual, p.plazoAnios);
  return p.topes.map((tope) => {
    const porTope = x.renta * tope - x.hipotecarios;
    const porGlobal = x.renta * p.topeGlobal - x.hipotecarios - x.consumo;
    const dividendoMax = Math.max(0, Math.min(porTope, porGlobal));
    const dividendoMaxUF = x.uf > 0 ? dividendoMax / x.uf : 0;
    const creditoMaxUF = factor > 0 ? Math.max(0, dividendoMaxUF - p.segurosUF) / factor : 0;
    const precioMaxUF = p.financiamiento > 0 ? creditoMaxUF / p.financiamiento : 0;
    return {
      tope,
      label: topeLabel(tope),
      dividendoMax,
      creditoMaxUF,
      precioMaxUF,
      pieUF: precioMaxUF - creditoMaxUF,
      limitaConsumo: porGlobal < porTope,
    };
  });
}
