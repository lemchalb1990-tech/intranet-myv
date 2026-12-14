"use client";

import { useEffect, useState } from "react";
import type { Permission } from "@/lib/permissions";

/** Permisos del usuario conectado, para mostrar u ocultar acciones. El servidor siempre vuelve a validar. */
export function usePermissions() {
  const [permissions, setPermissions] = useState<Set<Permission> | null>(null);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/permissions")
      .then((r) => r.json())
      .then((d) => {
        setRole(d.role);
        setPermissions(new Set(d.permissions));
      })
      .catch(() => setPermissions(new Set()));
  }, []);

  return {
    role,
    loaded: permissions !== null,
    can: (p: Permission) => permissions?.has(p) ?? false,
  };
}
