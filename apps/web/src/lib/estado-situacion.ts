// Estado de Situación web, basado en la planilla "Estado de Situación MyV (Versión 1.3)".
// Se usa en el servidor (historial de cambios) y en el cliente (formulario): sin imports de servidor.

export const LISTAS = {
  nacionalidad: [
    "Chileno (a)", "Venezolano (a)", "Colombiano (a)", "Peruano (a)", "Argentino (a)", "Boliviano (a)",
    "Brasileño (a)", "Cubano (a)", "Dominicano (a)", "Ecuatoriano (a)", "Haitiano (a)", "Mexicano (a)",
    "Paraguayo (a)", "Uruguayo (a)", "Español (a)", "Estadounidense", "Otra",
  ],
  estatusMigratorio: [
    "N/A", "Temporaria Vigente", "Temporaria Vencida", "PEDE en Trámite", "PEDE Vigente", "PEDE Vencida",
    "Definitiva", "Definitiva en Trámite", "Nacionalizado",
  ],
  estadoCivil: ["Soltero (a)", "Conviviente Civil", "Casado (a)", "Divorciado (a)", "Viudo (a)"],
  regimenCivil: ["N/A", "Sociedad Conyugal", "Separación de Bienes", "Participación en los Gananciales"],
  siNo: ["Si", "No"],
  tipoIngreso: ["Dependiente", "Independiente", "Mixto", "Comerciante", "Dueño Empresa", "Rentista"],
  tipoContrato: ["Indefinido", "A plazo", "N/A"],
  otrosActivos: ["APV", "Depósito a Plazo", "Cuenta de Ahorro", "Acciones y Bonos", "Sociedades", "Pie Pagado", "Otros Activos"],
  pasivos: ["Crédito Consumo", "Tarjeta de Crédito", "Línea de Crédito", "Crédito Hipotecario", "Deuda Indirecta", "Gastos Arriendos", "Otros Créditos"],
  bancos: [
    "Banco de Chile", "BancoEstado", "BCI", "Santander", "Itaú", "Scotiabank", "BICE", "Security",
    "Falabella", "Ripley", "Consorcio", "Internacional", "Coopeuch", "Otro",
  ],
  owner: ["Titular", "Codeudor"],
} as const;

export type FieldType = "text" | "number" | "date" | "email" | "select" | "money";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: readonly string[];
  hint?: string;
  section: "personal" | "laboral";
}

export const PERSONA_FIELDS: FieldDef[] = [
  { section: "personal", key: "nombre", label: "Nombres y apellidos", type: "text", hint: "Primero nombres y luego apellidos" },
  { section: "personal", key: "rut", label: "RUT", type: "text" },
  { section: "personal", key: "serieCarnet", label: "Serie carnet", type: "text" },
  { section: "personal", key: "vencimientoCarnet", label: "Vencimiento carnet", type: "date" },
  { section: "personal", key: "fechaNacimiento", label: "Fecha de nacimiento", type: "date" },
  { section: "personal", key: "nacionalidad", label: "Nacionalidad", type: "select", options: LISTAS.nacionalidad },
  { section: "personal", key: "estatusMigratorio", label: "Estatus migratorio", type: "select", options: LISTAS.estatusMigratorio, hint: "Solo extranjeros" },
  { section: "personal", key: "estadoCivil", label: "Estado civil en Chile", type: "select", options: LISTAS.estadoCivil },
  { section: "personal", key: "regimenCivil", label: "Régimen civil", type: "select", options: LISTAS.regimenCivil },
  { section: "personal", key: "domicilio", label: "Domicilio particular", type: "text" },
  { section: "personal", key: "numeroDepto", label: "N° / departamento", type: "text" },
  { section: "personal", key: "comuna", label: "Comuna", type: "text" },
  { section: "personal", key: "region", label: "Región", type: "text" },
  { section: "personal", key: "profesion", label: "Profesión", type: "text" },
  { section: "personal", key: "email", label: "E-mail", type: "email" },
  { section: "personal", key: "celular", label: "Celular", type: "text" },
  { section: "personal", key: "tieneCuentaCorriente", label: "¿Tiene cuenta corriente?", type: "select", options: LISTAS.siNo },
  { section: "personal", key: "antiguedadCuentaCorriente", label: "Antigüedad cuenta corriente (años)", type: "number" },
  { section: "laboral", key: "tipoIngreso", label: "Tipo de ingreso", type: "select", options: LISTAS.tipoIngreso },
  { section: "laboral", key: "empleador", label: "Nombre empleador", type: "text" },
  { section: "laboral", key: "rutEmpleador", label: "RUT empleador", type: "text" },
  { section: "laboral", key: "giroEmpresa", label: "¿A qué se dedica la empresa?", type: "text" },
  { section: "laboral", key: "webEmpresa", label: "Web empresa", type: "text" },
  { section: "laboral", key: "tipoContrato", label: "Tipo de contrato", type: "select", options: LISTAS.tipoContrato },
  { section: "laboral", key: "cargo", label: "Cargo", type: "text" },
  { section: "laboral", key: "fechaIngreso", label: "Fecha de ingreso", type: "date" },
  { section: "laboral", key: "telefonoContacto", label: "Teléfono de contacto", type: "text", hint: "Red fija, no call center" },
  { section: "laboral", key: "direccionComercial", label: "Dirección comercial", type: "text" },
  { section: "laboral", key: "emailJefatura", label: "E-mail jefatura o RRHH", type: "email" },
];

export const INGRESO_FIELDS = [
  { key: "rentaLiquida", label: "Renta líquida" },
  { key: "boletas", label: "Boletas de honorarios" },
  { key: "comision", label: "Comisión" },
  { key: "bonos", label: "Bonos" },
  { key: "arriendos", label: "Arriendos" },
  { key: "pensiones", label: "Pensiones" },
  { key: "otros", label: "Otros" },
] as const;

export interface ColumnDef {
  key: string;
  label: string;
  type: FieldType;
  options?: readonly string[];
}

const ownerCol: ColumnDef = { key: "owner", label: "De", type: "select", options: LISTAS.owner };

export const TABLES: Record<string, { label: string; hint?: string; columns: ColumnDef[] }> = {
  bienesRaices: {
    label: "Bienes raíces",
    columns: [
      ownerCol,
      { key: "banco", label: "Banco", type: "text" },
      { key: "montoOtorgado", label: "Monto otorgado", type: "money" },
      { key: "saldoDeuda", label: "Saldo deuda", type: "money" },
      { key: "dividendo", label: "Valor dividendo", type: "money" },
      { key: "direccion", label: "Dirección", type: "text" },
    ],
  },
  vehiculos: {
    label: "Vehículos",
    columns: [
      ownerCol,
      { key: "tipoMarca", label: "Tipo y marca", type: "text" },
      { key: "modeloAnio", label: "Modelo y año", type: "text" },
      { key: "patente", label: "Patente", type: "text" },
      { key: "valorComercial", label: "Valor comercial", type: "money" },
      { key: "financiadoPor", label: "Financiado por", type: "text" },
    ],
  },
  otrosActivos: {
    label: "Otros activos",
    columns: [
      ownerCol,
      { key: "tipo", label: "Tipo", type: "select", options: LISTAS.otrosActivos },
      { key: "cantidad", label: "Cantidad", type: "number" },
      { key: "institucion", label: "Institución", type: "text" },
      { key: "saldo", label: "Saldo", type: "money" },
      { key: "rutSociedad", label: "RUT sociedad", type: "text" },
    ],
  },
  pasivos: {
    label: "Pasivos",
    hint: "Créditos, tarjetas y líneas: cuota actual y total, por ejemplo 03 de 36. Todo pasivo se debe respaldar.",
    columns: [
      ownerCol,
      { key: "tipo", label: "Tipo", type: "select", options: LISTAS.pasivos },
      { key: "institucion", label: "Institución", type: "text" },
      { key: "saldoDeuda", label: "Saldo deuda", type: "money" },
      { key: "pagoMensual", label: "Pago mensual", type: "money" },
      { key: "cuotas", label: "Cuotas (n° de total)", type: "text" },
    ],
  },
  cuentas: {
    label: "Cuentas corrientes",
    hint: "Se contactará a tu ejecutivo(a) y se te copiará en el correo para gestionar el crédito.",
    columns: [
      ownerCol,
      { key: "banco", label: "Banco o institución", type: "select", options: LISTAS.bancos },
      { key: "ejecutivo", label: "Nombre ejecutivo(a)", type: "text" },
      { key: "telefono", label: "Teléfono", type: "text" },
      { key: "email", label: "Email", type: "email" },
      { key: "comentario", label: "Comentario", type: "text" },
    ],
  },
  referencias: {
    label: "Referencias personales",
    columns: [
      { key: "nombre", label: "Nombre completo", type: "text" },
      { key: "celular", label: "Celular", type: "text" },
    ],
  },
};

export type Row = Record<string, string>;

export interface EstadoData {
  fecha?: string;
  tieneCodeudor?: boolean;
  titular?: Record<string, string>;
  codeudor?: Record<string, string>;
  ingresos?: { titular?: Record<string, string>; codeudor?: Record<string, string> };
  otraInstitucion?: { titular?: string; codeudor?: string };
  bienesRaices?: Row[];
  vehiculos?: Row[];
  otrosActivos?: Row[];
  pasivos?: Row[];
  cuentas?: Row[];
  referencias?: Row[];
}

export const CONSENT_TEXT =
  "Acorde a la Ley N° 19.628 sobre protección de la vida privada, autorizo a M&V Gestión Inteligente SpA a usar " +
  "la información financiera y los datos personales que entrego para evaluar y gestionar mi crédito hipotecario y " +
  "la compra de mi propiedad, y a compartirlos con las instituciones financieras e inmobiliarias que participen en " +
  "la operación.";
export const CONSENT_VERSION = "2026-12";

export function num(v: unknown): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(String(v).replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function yearsSince(date?: string): number | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000));
}

export function totalIngresos(ing?: Record<string, string>): number {
  return INGRESO_FIELDS.reduce((s, f) => s + num(ing?.[f.key]), 0);
}

/** Bancos donde el titular o codeudor tiene cuenta (para el pre-análisis por entidad). */
export function bancosConCuenta(data: EstadoData): string[] {
  const set = new Set<string>();
  for (const c of data.cuentas ?? []) if (c.banco) set.add(c.banco);
  return [...set];
}

/** Resumen financiero para fichas e informes. */
export function resumen(data: EstadoData) {
  const ingresoTitular = totalIngresos(data.ingresos?.titular);
  const ingresoCodeudor = data.tieneCodeudor ? totalIngresos(data.ingresos?.codeudor) : 0;
  const cargaMensual = (data.pasivos ?? []).reduce((s, p) => s + num(p.pagoMensual), 0)
    + (data.bienesRaices ?? []).reduce((s, b) => s + num(b.dividendo), 0);
  const ingresoTotal = ingresoTitular + ingresoCodeudor;
  return {
    ingresoTitular,
    ingresoCodeudor,
    ingresoTotal,
    cargaMensual,
    cargaSobreIngreso: ingresoTotal > 0 ? cargaMensual / ingresoTotal : null,
    bancos: bancosConCuenta(data),
  };
}

const PERSON_LABEL: Record<string, string> = Object.fromEntries(PERSONA_FIELDS.map((f) => [f.key, f.label]));
const INGRESO_LABEL: Record<string, string> = Object.fromEntries(INGRESO_FIELDS.map((f) => [f.key, f.label]));

/** Aplana el estado en { ruta: valor } con etiqueta legible para el historial. */
export function flatten(data: EstadoData): Map<string, { label: string; value: string }> {
  const out = new Map<string, { label: string; value: string }>();
  const put = (path: string, label: string, value: unknown) => {
    const v = value === undefined || value === null ? "" : String(value).trim();
    if (v !== "") out.set(path, { label, value: v });
  };
  put("fecha", "Fecha", data.fecha);
  put("tieneCodeudor", "Tiene codeudor", data.tieneCodeudor ? "Si" : "");
  for (const who of ["titular", "codeudor"] as const) {
    const name = who === "titular" ? "Titular" : "Codeudor";
    for (const [k, v] of Object.entries(data[who] ?? {})) put(`${who}.${k}`, `${name} · ${PERSON_LABEL[k] ?? k}`, v);
    for (const [k, v] of Object.entries(data.ingresos?.[who] ?? {}))
      put(`ingresos.${who}.${k}`, `${name} · Ingreso ${INGRESO_LABEL[k] ?? k}`, v);
    put(`otraInstitucion.${who}`, `${name} · Cuenta en otra institución`, data.otraInstitucion?.[who]);
  }
  for (const [tableKey, def] of Object.entries(TABLES)) {
    const rows = (data[tableKey as keyof EstadoData] as Row[] | undefined) ?? [];
    rows.forEach((row, i) => {
      for (const col of def.columns) put(`${tableKey}.${i}.${col.key}`, `${def.label} #${i + 1} · ${col.label}`, row?.[col.key]);
    });
  }
  return out;
}

export interface FieldChange {
  field: string;
  label: string;
  oldValue: string | null;
  newValue: string | null;
}

export function diff(before: EstadoData, after: EstadoData): FieldChange[] {
  const a = flatten(before);
  const b = flatten(after);
  const changes: FieldChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const o = a.get(key);
    const n = b.get(key);
    if ((o?.value ?? "") !== (n?.value ?? "")) {
      changes.push({ field: key, label: (n ?? o)!.label, oldValue: o?.value ?? null, newValue: n?.value ?? null });
    }
  }
  return changes;
}

/** Limpia la entrada: solo claves conocidas y strings, para no guardar cualquier cosa. */
export function sanitize(input: unknown): EstadoData {
  const src = (input ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (v === undefined || v === null ? "" : String(v).slice(0, 500));
  const obj = (v: unknown, keys: string[]) => {
    const o = (v ?? {}) as Record<string, unknown>;
    const r: Record<string, string> = {};
    for (const k of keys) if (o[k] !== undefined && o[k] !== "") r[k] = str(o[k]);
    return r;
  };
  const personKeys = PERSONA_FIELDS.map((f) => f.key);
  const ingresoKeys = INGRESO_FIELDS.map((f) => f.key);
  const ingresos = (src.ingresos ?? {}) as Record<string, unknown>;
  const otra = (src.otraInstitucion ?? {}) as Record<string, unknown>;
  const data: EstadoData = {
    fecha: str(src.fecha) || undefined,
    tieneCodeudor: !!src.tieneCodeudor,
    titular: obj(src.titular, personKeys),
    codeudor: obj(src.codeudor, personKeys),
    ingresos: { titular: obj(ingresos.titular, ingresoKeys), codeudor: obj(ingresos.codeudor, ingresoKeys) },
    otraInstitucion: { titular: str(otra.titular) || undefined, codeudor: str(otra.codeudor) || undefined },
  };
  for (const [tableKey, def] of Object.entries(TABLES)) {
    const rows = Array.isArray(src[tableKey]) ? (src[tableKey] as unknown[]) : [];
    (data as Record<string, unknown>)[tableKey] = rows
      .slice(0, 30)
      .map((r) => obj(r, def.columns.map((c) => c.key)))
      .filter((r) => Object.keys(r).length > 0);
  }
  return data;
}

/** Datos del Estado de Situación para precargar el evaluador de crédito (por titular y codeudor). */
export function perfilEvaluador(data: EstadoData) {
  const persona = (who: "titular" | "codeudor") => {
    const p = (who === "titular" ? data.titular : data.codeudor) ?? {};
    const owner = who === "titular" ? "Titular" : "Codeudor";
    const mine = (r: Row) => (r.owner || "Titular") === owner;
    const hipotecarios =
      (data.bienesRaices ?? []).filter(mine).reduce((s, b) => s + num(b.dividendo), 0) +
      (data.pasivos ?? []).filter((x) => mine(x) && x.tipo === "Crédito Hipotecario").reduce((s, x) => s + num(x.pagoMensual), 0);
    // El arriendo que paga hoy no cuenta como deuda: lo deja de pagar al comprar.
    const consumo = (data.pasivos ?? [])
      .filter((x) => mine(x) && x.tipo !== "Crédito Hipotecario" && x.tipo !== "Gastos Arriendos")
      .reduce((s, x) => s + num(x.pagoMensual), 0);
    const tipoIngreso = p.tipoIngreso ?? "";
    const tipo = tipoIngreso === "Dependiente" || tipoIngreso === "" ? "Dependiente" : tipoIngreso === "Dueño Empresa" ? "Socio de Empresa" : "Independiente";
    const antLab = yearsSince(p.fechaIngreso);
    const antCta = p.antiguedadCuentaCorriente ? num(p.antiguedadCuentaCorriente) : null;
    return {
      nombre: p.nombre ?? "",
      renta: totalIngresos(data.ingresos?.[who]),
      edad: yearsSince(p.fechaNacimiento) ?? 0,
      consumo,
      hipotecarios,
      tipo: tipo as "Dependiente" | "Independiente" | "Socio de Empresa",
      profesional: !!(p.profesion ?? "").trim(),
      antLaboral: antLab === null ? "" : antLab >= 1 ? "Mayor a 12 meses" : "Menor a 12 meses",
      antBancaria: p.tieneCuentaCorriente === "No" ? "Menor a 12 meses" : antCta === null ? "" : antCta >= 1 ? "Mayor a 12 meses" : "Menor a 12 meses",
    };
  };
  return { titular: persona("titular"), codeudor: data.tieneCodeudor ? persona("codeudor") : null };
}
