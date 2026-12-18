import { NextResponse } from "next/server";
import { prisma } from "./db";
import { getSession, type JwtPayload } from "./auth";
import {
  ALL_PERMISSIONS,
  DEFAULT_PERMISSIONS,
  isPermission,
  type Permission,
} from "./permissions";
import type { Role } from "@/generated/prisma/enums";

/**
 * Permisos efectivos de un perfil. El superadministrador tiene todos.
 * Si el administrador nunca guardó la matriz de un perfil, se usan los
 * permisos por defecto de `permissions.ts`.
 */
export async function getRolePermissions(role: string): Promise<Set<Permission>> {
  if (role === "SUPER_ADMIN") return new Set(ALL_PERMISSIONS);
  if (role === "CLIENT") return new Set();

  const config = await prisma.roleConfig.findUnique({ where: { role: role as Role } });
  if (config) {
    return new Set(config.permissions.filter(isPermission));
  }
  return new Set(DEFAULT_PERMISSIONS[role as keyof typeof DEFAULT_PERMISSIONS] ?? []);
}

export interface StaffContext {
  session: JwtPayload;
  permissions: Set<Permission>;
  can: (p: Permission) => boolean;
  /** Filtro Prisma de clientes visibles para este usuario. */
  clientScope: { executiveId?: string };
}

export async function getStaffContext(): Promise<StaffContext | null> {
  const session = await getSession();
  if (!session || session.role === "CLIENT") return null;
  const permissions = await getRolePermissions(session.role);
  return {
    session,
    permissions,
    can: (p) => permissions.has(p),
    clientScope: permissions.has("clients.view_all") ? {} : { executiveId: session.userId },
  };
}

type Guard =
  | { ok: true; ctx: StaffContext }
  | { ok: false; response: NextResponse };

/** Para rutas API del equipo. Sin permiso → 401 (sin sesión) o 403. */
export async function requireStaff(...needed: Permission[]): Promise<Guard> {
  const ctx = await getStaffContext();
  if (!ctx) {
    return { ok: false, response: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  }
  if (!needed.every((p) => ctx.can(p))) {
    return {
      ok: false,
      response: NextResponse.json({ error: "No tienes permiso para esta acción" }, { status: 403 }),
    };
  }
  return { ok: true, ctx };
}

/** ¿Puede este usuario ver al cliente indicado? */
export async function canAccessClient(ctx: StaffContext, clientId: string): Promise<boolean> {
  if (ctx.can("clients.view_all")) return true;
  const c = await prisma.client.findFirst({
    where: { id: clientId, ...ctx.clientScope },
    select: { id: true },
  });
  return !!c;
}

/** ¿Puede este usuario ver la unidad indicada? (según el cliente dueño de la unidad) */
export async function canAccessUnidad(ctx: StaffContext, unidadId: string): Promise<boolean> {
  if (ctx.can("clients.view_all")) return true;
  const u = await prisma.unidad.findFirst({
    where: { id: unidadId, client: ctx.clientScope },
    select: { id: true },
  });
  return !!u;
}
