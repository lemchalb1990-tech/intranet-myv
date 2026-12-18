// Etapas del pipeline y tareas. Se usa en el navegador y en el servidor: sin imports del servidor.

export const STAGES = [
  { key: "LLENADO", color: "#f59e0b", label: "Llenado", hint: "El cliente completa su Estado de Situación y sube documentos.", slaDays: 7 },
  { key: "VERIFICACION", color: "#0ea5e9", label: "Verificación", hint: "El gestor revisa los documentos.", slaDays: 2 },
  { key: "PRECALIFICACION", color: "#6366f1", label: "Precalificación", hint: "Evaluación con el evaluador de crédito.", slaDays: 3 },
  { key: "GESTION_CREDITO", color: "#0b55a0", label: "Gestión crédito", hint: "Solicitud a las entidades y seguimiento.", slaDays: 15 },
  { key: "PROMESA", color: "#14b8a6", label: "Promesa", hint: "Firma de la promesa de compraventa.", slaDays: 15 },
  { key: "ESCRITURA", color: "#8b5cf6", label: "Escritura", hint: "Estudio de títulos, notaría y firma.", slaDays: 30 },
  { key: "ENTREGA", color: "#22c55e", label: "Entrega", hint: "Entrega de la unidad y posventa.", slaDays: 30 },
  { key: "CERRADA", color: "#64748b", label: "Cerrada", hint: "Operación terminada.", slaDays: 0 },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];

export const STAGE_LABEL: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.key, s.label]));

export function isStage(v: unknown): v is StageKey {
  return typeof v === "string" && STAGES.some((s) => s.key === v);
}

/** Días completos desde una fecha. */
export function daysSince(d: string | Date) {
  return Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
}

export const TASK_STATUS = {
  PENDIENTE: { label: "Pendiente", color: "#64748b" },
  EN_CURSO: { label: "En curso", color: "#3b82f6" },
  HECHA: { label: "Hecha", color: "#22c55e" },
} as const;

export type TaskStatusKey = keyof typeof TASK_STATUS;

export const REMINDER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Sin recordatorio" },
  { value: 60, label: "1 h antes" },
  { value: 120, label: "2 h antes" },
  { value: 24 * 60, label: "1 día antes" },
  { value: 2 * 24 * 60, label: "2 días antes" },
  { value: 7 * 24 * 60, label: "7 días antes" },
];

export function reminderLabel(min: number | null | undefined) {
  return REMINDER_OPTIONS.find((o) => o.value === (min ?? null))?.label ?? `${min} min antes`;
}
