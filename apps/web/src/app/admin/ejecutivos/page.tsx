"use client";

import { useEffect, useState } from "react";
import { ROLE_LABELS, STAFF_ROLES, type AnyRole } from "@/lib/permissions";

/** Perfiles que se pueden asignar: solo un superadministrador nombra a otro. */
function assignableRoles(myRole: string): AnyRole[] {
  return myRole === "SUPER_ADMIN" ? ["SUPER_ADMIN", ...STAFF_ROLES] : [...STAFF_ROLES];
}

interface Executive {
  id: string;
  name: string;
  email: string;
  role: AnyRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
  _count: { assignedClients: number };
}

// Colores de perfil como en la maqueta de Usuarios y perfiles.
const ROLE_TONE: Record<string, string> = {
  SUPER_ADMIN: "bg-red-50 text-red-700",
  ADMIN: "bg-amber-50 text-amber-700",
  OPERATOR: "bg-violet-50 text-violet-700",
  CREDIT_MANAGER: "bg-sky-50 text-sky-700",
  SALES_MANAGER: "bg-indigo-50 text-indigo-700",
};
const initialsOf = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export default function EjecutivosPage() {
  const [executives, setExecutives] = useState<Executive[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Executive | null>(null);
  const [me, setMe] = useState<{ id: string; role: string }>({ id: "", role: "" });

  function load() {
    fetch("/api/executives")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setExecutives(data); })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    fetch("/api/auth/me").then((r) => r.json()).then((u) => u?.id && setMe({ id: u.id, role: u.role }));
  }, []);

  const [error, setError] = useState("");

  async function patchUser(id: string, data: Record<string, unknown>) {
    setError("");
    const res = await fetch(`/api/executives/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) setError((await res.json()).error ?? "No se pudo guardar");
    load();
  }

  function toggleActive(id: string, isActive: boolean) {
    return patchUser(id, { isActive: !isActive });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-end">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Equipo</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white text-sm rounded-lg hover:bg-slate-700 transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nuevo usuario
        </button>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
          </div>
        ) : executives.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
            Sin usuarios registrados
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Usuario</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Perfil</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Clientes</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {executives.map((ex) => (
                <tr key={ex.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-brand text-white text-[11px] font-bold grid place-items-center flex-shrink-0">{initialsOf(ex.name)}</span>
                      <div className="min-w-0">
                        <p className="font-semibold text-navy">{ex.name}</p>
                        <p className="text-slate-400 text-xs">{ex.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {/* El perfil se cambia en "Editar". */}
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${ROLE_TONE[ex.role] ?? "bg-brand/10 text-brand"}`}>
                      {ROLE_LABELS[ex.role]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{ex._count.assignedClients}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${!ex.isActive ? "bg-slate-100 text-slate-500" : ex.lastLoginAt ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                      {!ex.isActive ? "Inactivo" : ex.lastLoginAt ? "Activo" : "Sin primer ingreso"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => setEditing(ex)} className="text-xs font-semibold text-brand hover:underline mr-3">
                      Editar
                    </button>
                    {ex.id !== me.id && (
                      <button
                        onClick={() => toggleActive(ex.id, ex.isActive)}
                        className="text-xs text-slate-500 hover:text-slate-700 transition"
                      >
                        {ex.isActive ? "Desactivar" : "Activar"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <NewExecutiveModal myRole={me.role} onClose={() => setShowModal(false)} onCreated={() => { setShowModal(false); load(); }} />
      )}
      {editing && (
        <EditUserModal
          user={editing}
          myRole={me.role}
          isSelf={editing.id === me.id}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function NewExecutiveModal({ myRole, onClose, onCreated }: { myRole: string; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "OPERATOR" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/executives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      onCreated();
    } catch { setError("Error de conexión"); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Nuevo usuario del equipo</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre completo</label>
            <input
              type="text"
              placeholder="Juan Pérez"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              placeholder="juan@empresa.com"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Perfil</label>
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-300"
            >
              {assignableRoles(myRole).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Clave inicial</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="10+ caracteres, una mayúscula y un número"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                required
                minLength={10}
                className="w-full px-3 py-2 pr-10 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                )}
              </button>
            </div>
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-60">{loading ? "Guardando..." : "Crear usuario"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditUserModal({
  user, myRole, isSelf, onClose, onSaved,
}: {
  user: Executive; myRole: string; isSelf: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({ name: user.name, email: user.email, role: user.role as string });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [reset, setReset] = useState<{ url: string; emailStatus: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const roleLocked = isSelf || (user.role === "SUPER_ADMIN" && myRole !== "SUPER_ADMIN");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSaving(true);
    const data: Record<string, unknown> = { name: form.name, email: form.email };
    if (!roleLocked && form.role !== user.role) data.role = form.role;
    try {
      const res = await fetch(`/api/executives/${user.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      const out = await res.json();
      if (!res.ok) { setError(out.error ?? "No se pudo guardar"); return; }
      onSaved();
    } catch { setError("Error de conexión"); } finally { setSaving(false); }
  }

  async function resetPassword() {
    setError(""); setResetting(true);
    try {
      const res = await fetch(`/api/executives/${user.id}/clave`, { method: "POST" });
      const out = await res.json();
      if (!res.ok) { setError(out.error ?? "No se pudo generar el link"); return; }
      setReset(out);
    } catch { setError("Error de conexión"); } finally { setResetting(false); }
  }

  const input = "w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Editar usuario</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400" aria-label="Cerrar">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={save} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre completo</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required className={input} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Correo (también es su usuario)</label>
            <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required className={input} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Perfil</label>
            {roleLocked ? (
              <p className="text-sm text-slate-600">{ROLE_LABELS[user.role]}{isSelf && <span className="text-slate-400"> · no puedes cambiar tu propio perfil</span>}</p>
            ) : (
              <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className={`${input} bg-white`}>
                {user.role === "EXECUTIVE" && <option value="EXECUTIVE">{ROLE_LABELS.EXECUTIVE}</option>}
                {assignableRoles(myRole).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            )}
            {form.role === "SUPER_ADMIN" && form.role !== user.role && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mt-2">
                El superadministrador tiene todos los permisos, incluido nombrar o quitar a otros superadministradores.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 px-3 py-3">
            <p className="text-sm font-medium text-slate-700">Clave</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Se envía un link personal (vence en 72 horas) para que cree su nueva clave. Sus sesiones abiertas se cierran al cambiarla.
            </p>
            {reset ? (
              <div className="mt-2 space-y-1.5">
                <p className="text-xs text-slate-600">
                  {reset.emailStatus === "sent" ? "Link enviado a su correo." : "No se pudo enviar el correo; comparte este link por un canal seguro:"}
                </p>
                <div className="flex gap-2">
                  <input readOnly value={reset.url} className={`${input} text-xs`} onFocus={(e) => e.target.select()} />
                  <button type="button" onClick={() => navigator.clipboard?.writeText(reset.url)} className="btn-outline px-3 py-1.5 text-xs rounded-lg">Copiar</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={resetPassword} disabled={resetting} className="btn-outline mt-2 px-3 py-1.5 text-xs rounded-lg disabled:opacity-60">
                {resetting ? "Generando…" : "Resetear clave (enviar link)"}
              </button>
            )}
          </div>

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button type="submit" disabled={saving} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-60">{saving ? "Guardando..." : "Guardar cambios"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
