"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Badge from "@/components/ui/Badge";
import { formatRut } from "@/lib/rut";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface Project {
  id: string;
  name: string;
  type: string;
  deliveryDate: string | null;
  status: { id: string; name: string; color: string };
  client: { id: string; user: { name: string; rut: string } };
}

interface Status { id: string; name: string; color: string }

export default function ProyectosPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [filterStatus, setFilterStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [vista, setVista] = useState<"tabla" | "tablero">("tabla");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);

  function load() {
    Promise.all([
      fetch("/api/projects").then((r) => r.json()),
      fetch("/api/statuses").then((r) => r.json()),
    ]).then(([p, s]) => { setProjects(p); setStatuses(s); })
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  const filtered = filterStatus
    ? projects.filter((p) => p.status.id === filterStatus)
    : projects;

  async function handleStatusChange(projectId: string, statusId: string) {
    const st = statuses.find((s) => s.id === statusId);
    if (st) setProjects((ps) => ps.map((p) => (p.id === projectId ? { ...p, status: st } : p)));
    await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statusId }),
    });
    load();
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Unidades</h1>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setFilterStatus("")}
          className={`px-3 py-1.5 rounded-lg text-sm transition ${!filterStatus ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
        >
          Todos
        </button>
        {statuses.map((s) => (
          <button
            key={s.id}
            onClick={() => setFilterStatus(s.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition ${filterStatus === s.id ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
            {s.name}
          </button>
        ))}
      </div>
        <div className="flex gap-1 bg-slate-100 rounded-full p-1 text-sm" role="tablist" aria-label="Vista">
          {(["tabla", "tablero"] as const).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={vista === v}
              onClick={() => setVista(v)}
              className={`px-4 h-8 rounded-full transition ${vista === v ? "bg-white text-brand font-semibold shadow-sm" : "text-slate-600 hover:text-slate-800"}`}
            >
              {v === "tabla" ? "Tabla" : "Tablero"}
            </button>
          ))}
        </div>
      </div>

      {vista === "tablero" && !loading && (
        <div className="flex gap-3 overflow-x-auto pb-2" style={{ flexWrap: "nowrap" }}>
          {statuses.filter((s) => !filterStatus || s.id === filterStatus).map((s) => {
            const col = filtered.filter((p) => p.status.id === s.id);
            return (
              <section
                key={s.id}
                onDragOver={(e) => { e.preventDefault(); setOverCol(s.id); }}
                onDragLeave={() => setOverCol((c) => (c === s.id ? null : c))}
                onDrop={(e) => {
                  e.preventDefault();
                  setOverCol(null);
                  const id = dragId;
                  setDragId(null);
                  const p = projects.find((x) => x.id === id);
                  if (p && p.status.id !== s.id) handleStatusChange(p.id, s.id);
                }}
                className={`flex-1 basis-0 min-w-[220px] rounded-xl border p-2 transition ${overCol === s.id ? "bg-brand/5 border-brand/40" : "bg-slate-50 border-slate-200"}`}
              >
                <header className="flex items-center gap-2 px-1.5 py-1.5 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  <h2 className="text-sm font-semibold text-[#192d50] flex-1">{s.name}</h2>
                  <span className="text-xs text-slate-400">{col.length}</span>
                </header>
                <div className="space-y-2 min-h-[60px]">
                  {col.map((p) => (
                    <article
                      key={p.id}
                      draggable
                      onDragStart={() => setDragId(p.id)}
                      onDragEnd={() => { setDragId(null); setOverCol(null); }}
                      className={`bg-white rounded-lg border border-slate-200 p-3 shadow-sm cursor-grab active:cursor-grabbing ${dragId === p.id ? "opacity-50" : ""}`}
                      style={{ borderLeft: `3px solid ${s.color}` }}
                    >
                      <p className="font-semibold text-sm text-slate-800 leading-snug">{p.name}</p>
                      <p className="text-xs text-slate-400">{p.type}</p>
                      <Link href={`/admin/clientes/${p.client.id}`} className="block text-xs text-brand hover:underline mt-1.5 truncate">
                        {p.client.user.name}
                      </Link>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[11px] text-slate-500">
                          {p.deliveryDate ? `Entrega ${format(new Date(p.deliveryDate), "dd MMM yyyy", { locale: es })}` : "Sin fecha de entrega"}
                        </span>
                        <select
                          value={p.status.id}
                          onChange={(e) => handleStatusChange(p.id, e.target.value)}
                          aria-label="Mover a"
                          className="md:hidden text-[11px] border border-slate-200 rounded px-1 py-0.5 bg-white"
                        >
                          {statuses.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      </div>
                    </article>
                  ))}
                  {col.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Arrastra aquí</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {(vista === "tabla" || loading) && (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
            Sin unidades
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Proyecto</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide hidden sm:table-cell">Cliente</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide hidden md:table-cell">Entrega</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wide">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{p.name}</p>
                    <p className="text-slate-400 text-xs">{p.type}</p>
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <Link href={`/admin/clientes/${p.client.id}`} className="text-slate-600 hover:text-slate-800 transition">
                      {p.client.user.name}
                    </Link>
                    <p className="text-slate-400 text-xs">{formatRut(p.client.user.rut)}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-500 hidden md:table-cell">
                    {p.deliveryDate ? format(new Date(p.deliveryDate), "dd MMM yyyy", { locale: es }) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={p.status.id}
                      onChange={(e) => handleStatusChange(p.id, e.target.value)}
                      className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-slate-300"
                    >
                      {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={p.status.color} label={p.status.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      )}
    </div>
  );
}
