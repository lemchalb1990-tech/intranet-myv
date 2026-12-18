// Texto de la solicitud de crédito a una entidad. Se usa en la vista previa (navegador) y en el correo (servidor).

export interface DatosSolicitud {
  ejecutivo: string | null;
  cliente: string;
  rut: string | null;
  unidad: string;
  proyecto: string | null;
  valorUF: number;
  montoUF: number;
  plazo: number;
  piePct: number | null;
  renta: number;
  codeudor: boolean;
  firma: string;
}

const uf = (n: number) => `UF ${n.toLocaleString("es-CL", { maximumFractionDigits: 0 })}`;

/** Párrafos de la solicitud; los fragmentos entre ** van en negrita. */
export function parrafosSolicitud(d: DatosSolicitud): string[] {
  const saludo = d.ejecutivo ? `Estimado(a) ${d.ejecutivo.split(/\s+/)[0]}:` : "Estimados:";
  return [
    saludo,
    `Enviamos la solicitud de crédito hipotecario de **${d.cliente}**${d.rut ? `, RUT ${d.rut}` : ""}, para el **${d.unidad}${d.proyecto ? `, ${d.proyecto}` : ""}**${d.valorUF ? ` (${uf(d.valorUF)})` : ""}.`,
    `Crédito solicitado: **${uf(d.montoUF)} a ${d.plazo} años**${d.piePct !== null ? ` · pie ${d.piePct} %` : ""}${d.renta ? ` · renta ${d.codeudor ? "combinada" : "líquida"} $ ${d.renta.toLocaleString("es-CL")}${d.codeudor ? " (con codeudor)" : ""}` : ""}.`,
    "Adjuntamos los antecedentes verificados. Quedamos atentos.",
    d.firma,
  ];
}
