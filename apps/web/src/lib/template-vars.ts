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
  BIENVENIDA_CLIENTE: {
    uso: "Al cliente, al crearlo: link personal para activar su cuenta. {{bloque_video}}, {{bloque_accion}} y {{asesor_firma}} los arma el sistema (video, botones y link).",
    vars: ["nombre", "rut", "unidad", "detalle_unidad", "asesor", "vence", "link", "bloque_video", "bloque_accion", "asesor_firma"],
  },
  NUEVA_CLAVE: {
    uso: "Al cliente que ya activó su cuenta, cuando el equipo le envía un link para crear otra clave.",
    vars: ["nombre", "link", "vence"],
  },
  DOCUMENTO_APROBADO: {
    uso: "Al cliente, cuando se aprueba un documento.",
    vars: ["nombre", "documento", "link"],
  },
  DOCUMENTO_OBSERVADO: {
    uso: "Al cliente, cuando un documento queda observado (por corregir).",
    vars: ["nombre", "documento", "observacion", "link"],
  },
  CAMBIO_ESTADO_UNIDAD: {
    uso: "Al cliente, cuando cambia el estado de su unidad.",
    vars: ["nombre", "unidad", "estado", "link"],
  },
  RECORDATORIO_DOCUMENTOS: {
    uso: "Al cliente, para recordarle los documentos pendientes u observados.",
    vars: ["nombre", "lista_documentos", "link"],
  },
  RECORDATORIO_TAREA: {
    uso: "Al usuario del equipo asignado, antes de que venza una tarea (fase 2).",
    vars: ["asignado", "tarea", "cliente", "vence", "nota", "link"],
  },
  CONFIRMACION_REUNION: {
    uso: "Al cliente, al agendar la reunión con su gestor (fase 2).",
    vars: ["nombre", "gestor", "fecha", "lugar", "link"],
  },
  CREDITO_APROBADO: {
    uso: "Al cliente, cuando una entidad aprueba su crédito (fase 2).",
    vars: ["nombre", "entidad", "unidad", "proximo_paso", "link"],
  },
  FIRMA_ESCRITURA: {
    uso: "Al cliente, con la fecha y notaría de la firma (fase 2).",
    vars: ["nombre", "unidad", "fecha", "notaria", "link"],
  },
  ENTREGA_UNIDAD: {
    uso: "Al cliente, para coordinar la entrega de la unidad (fase 2).",
    vars: ["nombre", "unidad", "fecha", "detalle", "link"],
  },
};

export function templateVars(key: string | null | undefined) {
  if (!key) return null;
  const t = SYSTEM_TEMPLATE_VARS[key];
  return t ? { uso: t.uso, vars: [...t.vars, ...COMUNES] } : { uso: "Plantilla del sistema.", vars: COMUNES };
}
