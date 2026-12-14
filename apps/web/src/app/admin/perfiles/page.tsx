"use client";

import { useEffect, useState } from "react";
import {
  PERMISSION_GROUPS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  STAFF_ROLES,
  type Permission,
  type StaffRole,
} from "@/lib/permissions";

interface RoleRow {
  role: StaffRole;
  customized: boolean;
  permissions: Permission[];
}

export default function PerfilesPage() {
  const [rows, setRows] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<StaffRole | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/permissions")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setRows(d);
      })
      .catch((e) => setError(e.message || "No se pudo cargar"))
      .finally(() => setLoading(false));
  }, []);

  async function save(role: StaffRole, body: Record<string, unknown>) {
    setSaving(role);
    setError("");
    try {
      const res = await fetch("/api/permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, ...body }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setRows((rs) => rs.map((r) => (r.role === role ? d : r)));
    } catch (e) {
      setError((e as Error).message || "No se pudo guardar");
    } finally {
      setSaving(null);
    }
  }

  function toggle(role: StaffRole, perm: Permission) {
    const row = rows.find((r) => r.role === role);
    if (!row) return;
    const next = row.permissions.includes(perm)
      ? row.permissions.filter((p) => p !== perm)
      : [...row.permissions, perm];
    save(role, { permissions: next });
  }

  const ordered = STAFF_ROLES.map((r) => rows.find((x) => x.role === r)).filter(Boolean) as RoleRow[];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Perfiles y permisos</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Marca lo que puede ver y hacer cada perfil. Los cambios se guardan al instante y aplican a todos los
          usuarios de ese perfil en su próxima acción. El superadministrador siempre tiene todos los permisos.
        </p>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      {loading ? (
        <div className="flex items-center justify-center h-32">
          <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 align-bottom">
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide min-w-64">
                  Permiso
                </th>
                {ordered.map((r) => (
                  <th key={r.role} className="px-2 py-3 text-xs font-medium text-slate-600 w-28" title={ROLE_DESCRIPTIONS[r.role]}>
                    <div>{ROLE_LABELS[r.role]}</div>
                    {r.customized ? (
                      <button
                        onClick={() => save(r.role, { reset: true })}
                        className="mt-1 text-[11px] font-normal text-slate-400 hover:text-slate-700 underline"
                      >
                        Restablecer
                      </button>
                    ) : (
                      <div className="mt-1 text-[11px] font-normal text-slate-400">Por defecto</div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_GROUPS.map((group) => (
                <PermissionGroup key={group.label} label={group.label} cols={ordered.length}>
                  {group.permissions.map((perm) => (
                    <tr key={perm.key} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="px-4 py-2">
                        <p className="text-slate-700">{perm.label}</p>
                        {"hint" in perm && <p className="text-xs text-slate-400">{perm.hint}</p>}
                      </td>
                      {ordered.map((r) => (
                        <td key={r.role} className="text-center px-2 py-2">
                          <input
                            type="checkbox"
                            aria-label={`${perm.label} — ${ROLE_LABELS[r.role]}`}
                            checked={r.permissions.includes(perm.key)}
                            disabled={saving === r.role}
                            onChange={() => toggle(r.role, perm.key)}
                            className="w-4 h-4 accent-slate-700 cursor-pointer disabled:opacity-50"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </PermissionGroup>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2 text-xs text-slate-500">
        {STAFF_ROLES.map((r) => (
          <p key={r}>
            <span className="font-medium text-slate-700">{ROLE_LABELS[r]}:</span> {ROLE_DESCRIPTIONS[r]}
          </p>
        ))}
      </div>
    </div>
  );
}

function PermissionGroup({ label, cols, children }: { label: string; cols: number; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-slate-50/60">
        <td colSpan={cols + 1} className="px-4 pt-4 pb-1 text-xs font-semibold text-slate-500 uppercase tracking-wide">
          {label}
        </td>
      </tr>
      {children}
    </>
  );
}
