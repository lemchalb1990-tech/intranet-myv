"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface DashboardData {
  totalClients: number;
  clientesActivos: number;
  totalProjects: number;
  unidadesMes: number;
  pendingDocs: number;
  observedDocs: number;
  projectsByStatus: { id: string; name: string; color: string; count: number }[];
  admin?: {
    usuariosActivos: number;
    usuariosSinIngreso: number;
    correosHoy: number;
    correosFallidos: number;
    carga: { id: string; name: string; role: string; clientes: number; atrasos: number; pct: number }[];
    integraciones: { name: string; ok: boolean; detail: string }[];
    pendientes: string[];
    accesos: { id: string; quien: string; action: string; detail: string | null; at: string }[];
  };
}

const ACTIONS: Record<string, string> = {
  LOGIN: "Ingreso",
  LOGIN_FAILED: "Ingreso fallido",
  LOGOUT: "Salida",
  CONSENT: "Aceptó el uso de datos",
  ACTIVATION: "Activó su cuenta",
  ACTIVATION_LINK: "Envió link de activación",
  VIEW_ESTADO_SITUACION: "Vio un Estado de Situación",
  OPEN_ESTADO_SITUACION_LINK: "Abrió link de Estado de Situación",
  SAVE_ESTADO_SITUACION_LINK: "Guardó Estado de Situación por link",
};

/** Indicador como en la maqueta: etiqueta, número grande y una línea de detalle. */
function Kpi({ label, value, sub, tone = "muted", href }: {
  label: string;
  value: number;
  sub: string;
  tone?: "muted" | "up" | "alert";
  href?: string;
}) {
  const subCls = { muted: "text-slate-500", up: "text-emerald-700", alert: "text-red-700" }[tone];
  const body = (
    <div className="bg-white rounded-xl border px-5 py-5 h-full hover:border-brand-100 transition">
      <p className="text-[13px] text-slate-500">{label}</p>
      <p className={`font-heading text-[28px] font-semibold mt-1 ${tone === "alert" && value > 0 ? "text-red-700" : "text-navy"}`}>{value}</p>
      <p className={`text-[13px] mt-0.5 ${subCls}`}>{tone === "up" && "▲ "}{sub}</p>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

function when(iso: string) {
  const d = new Date(iso);
  const hoy = new Date();
  const hh = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === hoy.toDateString()) return `hoy ${hh}`;
  const ayer = new Date(hoy.getTime() - 86400000);
  if (d.toDateString() === ayer.toDateString()) return `ayer ${hh}`;
  return `${d.toLocaleDateString("es-CL")} ${hh}`;
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [userName, setUserName] = useState("");

  useEffect(() => {
    fetch("/api/dashboard").then((r) => r.json()).then(setData).catch(() => {});
    fetch("/api/auth/me").then((r) => r.json()).then((u) => setUserName(u.name ?? "")).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-brand-100 border-t-brand rounded-full animate-spin" />
      </div>
    );
  }

  const a = data.admin;
  const sinActivar = data.totalClients - data.clientesActivos;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[13px] text-slate-500">Inicio{userName ? ` · ${userName}` : ""}</p>
        <h1>{a ? "Panel del administrador" : "Mi panel"}</h1>
      </div>

      <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 ${a ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
        <Kpi
          label="Operaciones activas"
          value={data.totalProjects}
          sub={`${data.unidadesMes} este mes`}
          tone={data.unidadesMes > 0 ? "up" : "muted"}
          href="/admin/proyectos"
        />
        <Kpi
          label="Clientes con portal activo"
          value={data.clientesActivos}
          sub={sinActivar > 0 ? `${sinActivar} sin activar` : "Todos activos"}
          href="/admin/clientes"
        />
        {a && (
          <Kpi
            label="Usuarios internos activos"
            value={a.usuariosActivos}
            sub={a.usuariosSinIngreso > 0 ? `${a.usuariosSinIngreso} con primer ingreso pendiente` : "Todos ingresaron"}
            href="/admin/ejecutivos"
          />
        )}
        <Kpi
          label="Documentos por revisar"
          value={data.pendingDocs}
          sub={data.observedDocs > 0 ? `${data.observedDocs} observados esperan corrección` : "Sin observados"}
          tone={data.pendingDocs > 0 ? "alert" : "muted"}
          href="/admin/documentos"
        />
        {a ? (
          <Kpi
            label="Correos hoy"
            value={a.correosHoy}
            sub={a.correosFallidos > 0 ? `${a.correosFallidos} fallidos` : "Sin fallas"}
            tone={a.correosFallidos > 0 ? "alert" : "muted"}
          />
        ) : (
          <Kpi label="Clientes" value={data.totalClients} sub="Asignados a ti" href="/admin/clientes" />
        )}
      </div>

      <div className={`grid gap-5 ${a ? "lg:grid-cols-[1.45fr_1fr]" : ""}`}>
        {a ? (
          <section className="bg-white rounded-xl border self-start">
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="font-heading font-semibold text-[17px]">Carga por usuario</h2>
              <Link href="/admin/clientes" className="text-[13px] text-brand hover:underline">Reasignar →</Link>
            </div>
            {a.carga.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-slate-400">Aún no hay usuarios del equipo.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-[#eef1f5] text-left">
                    <th className="px-5 py-2.5">Usuario</th>
                    <th className="px-3 py-2.5">Perfil</th>
                    <th className="px-3 py-2.5">Clientes</th>
                    <th className="px-3 py-2.5">Atrasos</th>
                    <th className="px-5 py-2.5 w-[28%]">Carga</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f5]">
                  {a.carga.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-semibold text-navy">{u.name}</td>
                      <td className="px-3 py-3 text-slate-500">{u.role}</td>
                      <td className="px-3 py-3 text-navy">{u.clientes}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex min-w-7 justify-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            u.atrasos > 2 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {u.atrasos}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="h-2 rounded-full bg-[#e3e8f0] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${u.atrasos > 2 ? "bg-[#f0706a]" : "bg-brand"}`}
                            style={{ width: `${Math.max(4, Math.round(u.pct * 100))}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="px-5 py-3 text-xs text-slate-400">Atrasos: documentos pendientes u observados de sus clientes con más de 7 días.</p>
          </section>
        ) : null}

        <div className="space-y-5">
          {a && (
            <section className="bg-white rounded-xl border px-5 py-5">
              <h2 className="font-heading font-semibold text-[17px] mb-3">Estado de integraciones</h2>
              <ul className="space-y-3">
                {a.integraciones.map((i) => (
                  <li key={i.name} className="flex items-center gap-3 text-sm">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        i.ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {i.ok ? "✓" : "!"}
                    </span>
                    <span className="font-semibold text-navy flex-1">{i.name}</span>
                    <span className="text-slate-500 text-right">{i.detail}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {a && (
            <section className="bg-white rounded-xl border px-5 py-5">
              <h2 className="font-heading font-semibold text-[17px] mb-3">Pendientes de administración</h2>
              {a.pendientes.length === 0 ? (
                <p className="text-sm text-slate-500">Sin pendientes.</p>
              ) : (
                <ul className="space-y-2 text-sm text-[#1f2a3d]">
                  {a.pendientes.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="bg-white rounded-xl border px-5 py-5">
            <h2 className="font-heading font-semibold text-[17px] mb-3">Unidades por estado</h2>
            <div className="space-y-2.5">
              {data.projectsByStatus.map((s) => (
                <div key={s.id} className="flex items-center gap-3 text-sm">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="text-[#1f2a3d] flex-1">{s.name}</span>
                  <span className="font-semibold text-navy">{s.count}</span>
                </div>
              ))}
            </div>
          </section>

          {a && a.accesos.length > 0 && (
            <section className="bg-white rounded-xl border px-5 py-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-heading font-semibold text-[17px]">Últimos accesos (auditoría)</h2>
                <Link href="/admin/accesos" className="text-[13px] text-brand hover:underline">Ver todo →</Link>
              </div>
              <ol className="relative border-l-2 border-brand-100 ml-2 space-y-3">
                {a.accesos.map((l) => (
                  <li key={l.id} className="pl-4 relative">
                    <span className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-white border-[3px] border-brand" />
                    <p className="text-sm text-navy">{ACTIONS[l.action] ?? l.action}{l.detail ? ` · ${l.detail}` : ""}</p>
                    <p className="text-xs text-slate-500">{l.quien} · {when(l.at)}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
