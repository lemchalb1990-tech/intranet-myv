export interface ReservaFull {
  id: string;
  status: "PRE_RESERVA" | "RESERVADA" | "DEVOLUCION_SOLICITADA" | "DEVUELTA" | "ANULADA";
  preReservaAt: string;
  montoReservaCLP: number | null;
  fechaTransfClienteMyv: string | null;
  fechaTransfMyvInmobiliaria: string | null;
  fechaReservaInmobiliaria: string | null;
  ufDiaReserva: number | null;
  canal: "CRM_INMOBILIARIA" | "CORREO" | null;
  reservadaAt: string | null;
  procedimientoEnviadoAt: string | null;
  notas: string | null;
  devolucion: Record<string, string> | null;
  devolucionAt: string | null;
  createdBy?: { name: string } | null;
  reservadaBy?: { name: string } | null;
  unidad: {
    id: string;
    name: string;
    type: string;
    unitNumber: string | null;
    deliveryType: "INMEDIATA" | "FUTURA" | null;
    modelo: string | null;
    tipologia: string | null;
    orientacion: string | null;
    superficieM2: number | null;
    superficieTerrazaM2: number | null;
    precioListaUF: number | null;
    hasParking: boolean;
    parkingNumber: string | null;
    precioEstacionamientoUF: number | null;
    hasStorage: boolean;
    storageNumber: string | null;
    precioBodegaUF: number | null;
    proyecto: {
      id: string;
      name: string;
      comuna: string | null;
      deliveryType: "INMEDIATA" | "FUTURA" | null;
      deliveryStatus: string | null;
      inmobiliaria: { name: string; reservaEmail?: string | null };
    } | null;
    status: { name: string; color: string };
    client: {
      id: string;
      buyerProfile: string | null;
      phone: string | null;
      user: { id: string; name: string; email: string; rut: string | null };
      executive: { id: string; name: string; email: string } | null;
    };
    venta: (Record<string, unknown> & { extra: Record<string, string>; ejecutivo: { id: string; name: string } | null }) | null;
    documents: { id: string; title: string; status: string; phase: number | null; fileUrl: string | null; fileName: string | null }[];
  };
}

export function unitLabel(u: { unitNumber: string | null; name: string; type: string }) {
  return u.unitNumber ? `${u.type === "Departamento" ? "Depto." : u.type} ${u.unitNumber}` : u.name;
}

export function deliveryOf(u: ReservaFull["unidad"]): "INMEDIATA" | "FUTURA" | null {
  if (u.deliveryType) return u.deliveryType;
  if (u.proyecto?.deliveryType) return u.proyecto.deliveryType;
  if (u.proyecto?.deliveryStatus === "ENTREGA_INMEDIATA") return "INMEDIATA";
  if (u.proyecto?.deliveryStatus) return "FUTURA";
  return null;
}
