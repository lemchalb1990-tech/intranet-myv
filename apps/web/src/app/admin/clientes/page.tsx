"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatRut } from "@/lib/rut";

interface Client {
  id: string;
  user: { id: string; name: string; email: string; rut: string; isActive: boolean };
  executive: { id: string; name: string } | null;
  projects: { id: string; name: string; status: { name: string; color: string } }[];
  _count: { documents: number };
}

export default function ClientesPage() {
  return (
    <Suspense>
      <ClientesList />
    </Suspense>
  );
}

function ClientesList() {
  // El buscador de la barra superior llega como ?search=
  const urlSearch = useSearchParams().get("search") ?? "";
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  // Un solo buscador: el de la barra superior, que en esta vista filtra mientras se escribe.
  const search = urlSearch;
  const [showModal, setShowModal] = useState(false);
  const [showInvite, setShowInvite] = useState(false);

  function load(q = "") {
    fetch(`/api/clients${q ? `?search=${encodeURIComponent(q)}` : ""}`)
      .then((r) => r.json())
      .then(setClients)
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-800">Clientes</h1>
          <p className="text-sm text-slate-500 mt-0.5">{clients.length} cliente(s) registrado(s)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setShowInvite(true)}
          className="btn-outline inline-flex items-center gap-2 border bg-white h-9 px-4 text-[13px] rounded-full hover:bg-slate-50"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M13.8 10.2a4 4 0 00-5.6 0l-3 3a4 4 0 005.6 5.6l1.2-1.2m-1.8-7.8l1.2-1.2a4 4 0 015.6 5.6l-3 3a4 4 0 01-5.6 0" />
          </svg>
          Invitación pública
        </button>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white text-sm rounded-lg hover:bg-slate-700 transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nuevo cliente
        </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
          </div>
        ) : clients.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-slate-400">
            <svg className="w-8 h-8 mb-2 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <p className="text-sm">No hay clientes registrados</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Cliente</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide hidden sm:table-cell">RUT</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide hidden md:table-cell">Ejecutivo</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Proyectos</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clients.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{c.user.name}</p>
                    <p className="text-slate-400 text-xs">{c.user.email}</p>
                    {!c.user.isActive && (
                      <span className="text-xs text-red-500">Inactivo</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{formatRut(c.user.rut)}</td>
                  <td className="px-4 py-3 text-slate-500 hidden md:table-cell">{c.executive?.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.projects.length === 0 ? (
                        <span className="text-slate-400 text-xs">—</span>
                      ) : (
                        c.projects.slice(0, 2).map((p) => (
                          <span key={p.id} className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">
                            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.status.color }} />
                            {p.name}
                          </span>
                        ))
                      )}
                      {c.projects.length > 2 && (
                        <span className="text-xs text-slate-400">+{c.projects.length - 2}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/clientes/${c.id}`}
                      className="text-slate-500 hover:text-slate-800 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showInvite && <InvitacionModal onClose={() => setShowInvite(false)} />}
      {showModal && (
        <NewClientModal
          onClose={() => setShowModal(false)}
          onCreated={() => { setShowModal(false); load(search); }}
        />
      )}
    </div>
  );
}

function NewClientModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", rut: "", email: "", phone: "" });
  const [executives, setExecutives] = useState<{ id: string; name: string }[]>([]);
  const [executiveId, setExecutiveId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/executives")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setExecutives(data);
      })
      .catch(() => {});
  }, []);

  function handleRutChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9kK]/g, "");
    if (raw.length <= 9) {
      setForm((f) => ({ ...f, rut: raw.length > 1 ? formatRut(raw) : raw }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, executiveId: executiveId || null }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      onCreated();
    } catch {
      setError("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Nuevo cliente</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          {[
            { label: "Nombre completo", key: "name", placeholder: "Juan Pérez", type: "text" },
            { label: "Email", key: "email", placeholder: "juan@email.com", type: "email" },
            { label: "Teléfono (opcional)", key: "phone", placeholder: "+56 9 1234 5678", type: "tel" },
          ].map(({ label, key, placeholder, type }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
              <input
                type={type}
                placeholder={placeholder}
                value={form[key as keyof typeof form]}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                required={key !== "phone"}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
              />
            </div>
          ))}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">RUT</label>
            <input
              type="text"
              placeholder="12.345.678-9"
              value={form.rut}
              onChange={handleRutChange}
              required
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </div>

          {executives.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Asesor asignado</label>
              <select
                value={executiveId}
                onChange={(e) => setExecutiveId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white"
              >
                <option value="">Sin asignar</option>
                {executives.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                ))}
              </select>
            </div>
          )}

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition">
              Cancelar
            </button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 transition disabled:opacity-60">
              {loading ? "Guardando..." : "Crear cliente"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Invitación pública al Estado de Situación: link para cualquier persona (no necesita cuenta).
 * Quien lo completa queda asociado a su ficha de cliente por RUT, ahora o cuando se cree.
 */
function InvitacionModal({ onClose }: { onClose: () => void }) {
  const url = typeof window === "undefined" ? "/estado-situacion" : `${window.location.origin}/estado-situacion`;
  const [copied, setCopied] = useState(false);
  const [f, setF] = useState({ email: "", nombre: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null); setSending(true);
    try {
      const res = await fetch("/api/estados-situacion/invitar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const out = await res.json();
      if (!res.ok) setMsg({ ok: false, text: out.error ?? "No se pudo enviar" });
      else if (out.status === "SENT") { setMsg({ ok: true, text: `Invitación enviada a ${f.email}.` }); setF({ email: "", nombre: "" }); }
      else setMsg({ ok: false, text: "Quedó registrada, pero no salió: falta configurar el proveedor de correo. Copia el link y compártelo por otro medio." });
    } catch { setMsg({ ok: false, text: "Error de conexión" }); } finally { setSending(false); }
  }

  const input = "w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Invitación pública · Estado de Situación</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400" aria-label="Cerrar">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <p className="text-xs text-slate-500">
            Cualquier persona lo completa sin cuenta, ingresando su RUT. Si el RUT es de un cliente queda en su ficha;
            si aún no lo es, queda en Crédito → Estados de Situación y se asocia al crearlo.
          </p>
          <div className="flex gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} className={`${input} text-xs bg-slate-50`} />
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(url).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
              className="btn-brand px-4 rounded-full text-xs font-semibold whitespace-nowrap"
            >
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <form onSubmit={send} className="space-y-2 border-t border-slate-100 pt-4">
            <p className="text-sm font-medium text-slate-700">Enviar por correo</p>
            <input placeholder="Nombre (opcional)" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={input} />
            <input type="email" required placeholder="correo@ejemplo.cl" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={input} />
            {msg && <p className={`text-xs rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"}`}>{msg.text}</p>}
            <button type="submit" disabled={sending} className="btn-outline border bg-white w-full h-9 rounded-full text-sm hover:bg-slate-50 disabled:opacity-60">
              {sending ? "Enviando…" : "Enviar invitación"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
