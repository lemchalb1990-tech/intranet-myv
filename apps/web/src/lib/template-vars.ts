// Variables disponibles en cada plantilla del sistema (EmailTemplate.key). Sin dependencias de servidor.
const COMUNES = ["plataforma", "url"];

export const SYSTEM_TEMPLATE_VARS: Record<string, { uso: string; vars: string[] }> = {
  PROCEDIMIENTO_RESERVA_INMEDIATA: {
    uso: "Al cliente, desde la reserva (entrega inmediata).",
    vars: ["nombre", "proyecto", "unidad", "monto_reserva", "datos_bancarios", "requisitos_fase2", "asesor"],
  },
  PROCEDIMIENTO_RESERVA_FUTURA: {
    uso: "Al cliente, desde la reserva (entrega futura).",
    vars: ["nombre", "proyecto", "unidad", "monto_reserva", "datos_bancarios", "requisitos_fase2", "asesor"],
  },
  AVISO_PRE_RESERVA: {
    uso: "A la jefatura de ventas y los correos de Configuración, con cada pre-reserva.",
    vars: ["nombre", "rut", "proyecto", "inmobiliaria", "unidad", "asesor", "tipo_entrega", "link"],
  },
  LINK_ESTADO_SITUACION: {
    uso: "Al cliente, con el link para completar su Estado de Situación.",
    vars: ["nombre", "link", "asesor"],
  },
  SOLICITUD_DOCUMENTOS: {
    uso: "Al cliente, cada vez que se le piden documentos. {{lista_documentos}} es la lista con la guía de cada uno.",
    vars: ["nombre", "mensaje", "lista_documentos"],
  },
  RESERVA_INMOBILIARIA: {
    uso: "A la inmobiliaria, cuando la reserva se hace por correo.",
    vars: ["inmobiliaria", "proyecto", "unidad", "estacionamiento", "bodega", "precio_lista", "cliente", "rut", "correo_cliente", "telefono", "monto_reserva", "fecha_transferencia", "asesor"],
  },
};

export function templateVars(key: string | null | undefined) {
  if (!key) return null;
  const t = SYSTEM_TEMPLATE_VARS[key];
  return t ? { uso: t.uso, vars: [...t.vars, ...COMUNES] } : { uso: "Plantilla del sistema.", vars: COMUNES };
}
