import type { EntidadReglas } from "@/lib/entidades";

export interface Solicitud {
  id: string; para: string; montoUF: number; plazoAnios: number; adjuntos: number; estado: string; respuesta: string | null;
  enviadoPorNombre: string | null; aprobadoUF: number | null; tasaAprobada: number | null; plazoAprobado: number | null;
  dividendoUF: number | null; condiciones: string | null; aprobadaAt: string | null; avisoClienteAt: string | null; createdAt: string;
  entidad: { id: string; nombre: string; tipo: string }; ejecutivo: { nombre: string } | null;
}
export interface Operacion {
  unidad: {
    id: string; label: string; name: string; etapa: string; etapaLabel: string; etapaDesde: string; deliveryType: string | null;
    precioUF: number; proyecto: string | null; direccion: string | null; inmobiliaria: string | null;
    simulacion: { valorUF: number; pieUF: number; plazo: number; renta: number; deudas: number; seleccion: string[]; guardadaAt: string } | null;
    entrega: Record<string, unknown> | null;
  };
  cliente: { id: string; name: string; rut: string | null; email: string; phone: string | null; asesor: string | null; asesorEmail: string | null };
  perfil: { renta: number; deudas: number; edadTitular: number | null; codeudorIndependiente: boolean };
  documentos: { total: number; aprobados: number; nombres: string[] };
  solicitudes: Solicitud[];
  uf: { valor: number; fecha: string } | null;
  entidades: (EntidadReglas & { ejecutivos: { id: string; nombre: string; email: string }[] })[];
  puede: { mover: boolean; calcular: boolean };
}

export const ESTADO_SOL: Record<string, { label: string; cls: string }> = {
  ENVIADA: { label: "Enviado", cls: "bg-sky-50 text-sky-700" },
  RESPONDIDA: { label: "Respondido", cls: "bg-amber-50 text-amber-700" },
  APROBADA: { label: "Aprobado", cls: "bg-green-50 text-green-700" },
  RECHAZADA: { label: "Rechazado", cls: "bg-red-50 text-red-700" },
};

export const fmtUF = (n: number, d = 0) => `UF ${n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
export const fmtCLP = (n: number) => `$ ${Math.round(n).toLocaleString("es-CL")}`;
