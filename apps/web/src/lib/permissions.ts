// Catálogo de perfiles y permisos. Se usa en el servidor y en el cliente:
// no importar nada de servidor aquí.

export const STAFF_ROLES = [
  "ADMIN",
  "OPERATOR",
  "SALES_ADVISOR",
  "SALES_MANAGER",
  "CREDIT_MANAGER",
  "DELIVERY",
  "MARKETING",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];
export type AnyRole = StaffRole | "SUPER_ADMIN" | "EXECUTIVE" | "CLIENT";

export const ROLE_LABELS: Record<AnyRole, string> = {
  SUPER_ADMIN: "Superadministrador",
  ADMIN: "Administrador",
  OPERATOR: "Operador",
  SALES_ADVISOR: "Asesor inmobiliario",
  SALES_MANAGER: "Gerente de ventas",
  CREDIT_MANAGER: "Gestor de crédito hipotecario",
  DELIVERY: "Entrega y posventa",
  MARKETING: "Marketing",
  EXECUTIVE: "Ejecutivo (perfil anterior)",
  CLIENT: "Cliente",
};

export const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  ADMIN: "Usuarios, inmobiliarias, proyectos, plantillas, parámetros, comisiones e informes.",
  OPERATOR: "A cargo de todo el CRM: valida, edita y avanza pasos. No ve comisiones.",
  SALES_ADVISOR: "Crea a sus clientes, carga la pre-reserva y usa el evaluador de crédito. Ve solo a sus clientes.",
  SALES_MANAGER: "Encargado del equipo de ventas: ve todos los clientes, ventas, comisiones e informes.",
  CREDIT_MANAGER: "Analiza, verifica, envía a las entidades y sigue el crédito hasta la firma.",
  DELIVERY: "Coordina entrega, regalos, inspección y posfirma hasta el CBR.",
  MARKETING: "Ve el origen de cada cliente cerrado (campaña, propio, referido) y sus fechas.",
};

export const PERMISSION_GROUPS = [
  {
    label: "Clientes",
    permissions: [
      { key: "clients.view_all", label: "Ver todos los clientes", hint: "Sin este permiso ve solo los clientes asignados a él." },
      { key: "clients.create", label: "Crear clientes" },
      { key: "clients.edit", label: "Editar clientes" },
      { key: "clients.delete", label: "Eliminar clientes" },
    ],
  },
  {
    label: "Operación",
    permissions: [
      { key: "units.manage", label: "Crear y editar unidades de un cliente" },
      { key: "units.delete", label: "Eliminar unidades" },
      { key: "steps.advance", label: "Avanzar pasos y enviar avisos al cliente" },
      { key: "documents.request", label: "Solicitar documentos" },
      { key: "documents.review", label: "Validar documentos (aprobar u observar)" },
      { key: "reservations.manage", label: "Cargar pre-reservas y editar la relación de ventas" },
      { key: "reservations.confirm", label: "Registrar la reserva en la inmobiliaria y las devoluciones" },
      { key: "calculator.use", label: "Evaluador de crédito hipotecario" },
      { key: "pipeline.move", label: "Mover operaciones entre etapas del pipeline" },
      { key: "tasks.view_all", label: "Ver y asignar tareas de todo el equipo", hint: "Sin este permiso ve sus tareas y las de sus clientes." },
    ],
  },
  {
    label: "Ventas e informes",
    permissions: [
      { key: "dashboard.view", label: "Ver el dashboard" },
      { key: "sales.view", label: "Ver la relación de ventas" },
      { key: "sales.origin", label: "Ver el origen de los clientes cerrados" },
      { key: "commissions.view", label: "Ver comisiones" },
      { key: "reports.view", label: "Ver informes" },
    ],
  },
  {
    label: "Administración",
    permissions: [
      { key: "catalog.manage", label: "Crear, editar y eliminar inmobiliarias y proyectos" },
      { key: "templates.manage", label: "Plantillas de correo" },
      { key: "content.manage", label: "Biblioteca de videos, guías y documentos" },
      { key: "users.manage", label: "Usuarios del equipo" },
      { key: "settings.manage", label: "Configuración y estados" },
      { key: "permissions.manage", label: "Perfiles y permisos" },
    ],
  },
] as const;

export type Permission = (typeof PERMISSION_GROUPS)[number]["permissions"][number]["key"];

export const ALL_PERMISSIONS: Permission[] = PERMISSION_GROUPS.flatMap((g) =>
  g.permissions.map((p) => p.key)
);

const ADMIN_ONLY: Permission[] = ["users.manage", "settings.manage", "permissions.manage"];

export const DEFAULT_PERMISSIONS: Record<StaffRole | "EXECUTIVE", Permission[]> = {
  ADMIN: ALL_PERMISSIONS,
  OPERATOR: ALL_PERMISSIONS.filter((p) => p !== "commissions.view" && !ADMIN_ONLY.includes(p)),
  SALES_ADVISOR: [
    "dashboard.view",
    "clients.create",
    "clients.edit",
    "documents.request",
    "reservations.manage",
    "calculator.use",
  ],
  SALES_MANAGER: [
    "tasks.view_all",
    "dashboard.view",
    "clients.view_all",
    "clients.create",
    "clients.edit",
    "reservations.manage",
    "calculator.use",
    "sales.view",
    "sales.origin",
    "commissions.view",
    "reports.view",
  ],
  CREDIT_MANAGER: [
    "pipeline.move",
    "tasks.view_all",
    "dashboard.view",
    "clients.view_all",
    "clients.edit",
    "units.manage",
    "steps.advance",
    "documents.request",
    "documents.review",
    "calculator.use",
  ],
  DELIVERY: [
    "pipeline.move",
    "dashboard.view",
    "clients.view_all",
    "steps.advance",
    "documents.request",
    "documents.review",
  ],
  MARKETING: ["dashboard.view", "sales.origin", "reports.view"],
  // Perfil anterior a la fase 1: mismos accesos que tenía.
  EXECUTIVE: [
    "pipeline.move",
    "dashboard.view",
    "clients.view_all",
    "clients.create",
    "clients.edit",
    "units.manage",
    "steps.advance",
    "documents.request",
    "documents.review",
  ],
};

export function isStaffRole(role: string): boolean {
  return role !== "CLIENT";
}

export function isPermission(value: string): value is Permission {
  return (ALL_PERMISSIONS as string[]).includes(value);
}
