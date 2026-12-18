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
    slaVencidos: number;
    slaDetalle: string;
    usuariosActivos: number;
    usuariosSinIngreso: number;
    correosHoy: number;
    correosFallidos: number;
    carga: { id: string; name: string; role: string; clientes: number; atrasos: number; pct: number }[];
    integraciones: { name: string; ok: boolean; detail: string }[];
    pendientes: string[];
    accesos: { id: string; quien: string; action: string; detail: string | null; at: string }[];
  };
  mine?: {
    nombre: string; rol: "asesor" | "gestor"; saludo: string;
    abiertas: number; atrasadas: number; correosHoy: number; correosAuto: number;
    tareas: { id: string; title: string; dueAt: string | null; status: string; client: { id: string; user: { name: string } } | null; unidad: { name: string; unitNumber: string | null; type: string } | null }[];
    actividad: { id: string; tipo: string; texto: string; por: string | null; at: string }[];
  };
}

/** Plazo de una tarea como en la maqueta: Atrasada (rojo), Hoy (ámbar), Mañana o la fecha. */
function plazo(due: string | null, now: number) {
  if (!due) return { label: "Sin fecha", cls: "bg-slate-100 text-slate-600", border: "border-l-slate-200" };
  const d = new Date(due);
  const dayKey = (x: Date) => x.toLocaleDateString("es-CL", { timeZone: "America/Santiago" });
  const today = new Date(now);
  const tomorrow = new Date(now + 86400000);
  if (+d < now) return { label: "Atrasada", cls: "bg-red-50 text-red-700", border: "border-l-red-500" };
  if (dayKey(d) === dayKey(today)) return { label: "Hoy", cls: "bg-amber-50 text-amber-700", border: "border-l-amber-500" };
  if (dayKey(d) === dayKey(tomorrow)) return { label: "Mañana", cls: "bg-slate-100 text-slate-600", border: "border-l-slate-200" };
  return { label: d.toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "short", day: "numeric" }).replace(".", ""), cls: "bg-slate-100 text-slate-600", border: "border-l-slate-200" };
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
  const [now] = useState(() => Date.now());

  useEffect(() => {
    fetch("/api/dashboard").then((r) => r.json()).then(setData).catch(() => {});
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
        <h1>{a ? "Panel del administrador" : data.mine ? `Inicio del ${data.mine.rol} · ${data.mine.saludo}, ${data.mine.nombre}` : "Mi panel"}</h1>
      </div>

      {!a && data.mine && (() => {
        const m = data.mine;
        return (
          <>
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi label="Mis operaciones activas" value={data.totalProjects} sub={`${data.unidadesMes} este mes`} tone={data.unidadesMes > 0 ? "up" : "muted"} href="/admin/pipeline" />
              <Kpi label="Tareas atrasadas" value={m.atrasadas} sub={`de ${m.abiertas} abiertas`} tone={m.atrasadas > 0 ? "alert" : "muted"} href="/admin/tareas" />
              <Kpi label="Documentos por revisar" value={data.pendingDocs} sub={data.observedDocs > 0 ? `${data.observedDocs} observados esperan corrección` : "Sin observados"} tone={data.pendingDocs > 0 ? "alert" : "muted"} href="/admin/documentos" />
              <Kpi label="Correos enviados hoy" value={m.correosHoy} sub={`${m.correosAuto} automáticos · ${m.correosHoy - m.correosAuto} manuales`} />
            </div>
            <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr] items-start">
              <section className="bg-white rounded-xl border px-5 py-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-heading font-semibold text-[17px]">Mis tareas</h2>
                  <Link href="/admin/tareas" className="text-[13px] text-brand hover:underline">Ver todas →</Link>
                </div>
                {m.tareas.length === 0 ? (
                  <p className="text-sm text-slate-400 py-4">No tienes tareas abiertas. <Link href="/admin/tareas" className="text-brand hover:underline">Crear una</Link></p>
                ) : (
                  <ul className="space-y-2.5">
                    {m.tareas.map((t) => {
                      const p = plazo(t.dueAt, now);
                      const unidad = t.unidad ? (t.unidad.unitNumber ? `${t.unidad.type === "Casa" ? "Casa" : "Depto"} ${t.unidad.unitNumber}` : t.unidad.name) : null;
                      return (
                        <li key={t.id}>
                          <Link href={t.title.startsWith("Reunión con") ? `/admin/reuniones/${t.id}` : t.client ? `/admin/tareas?cliente=${t.client.id}` : "/admin/tareas"} className={`flex items-center gap-3 rounded-xl border border-slate-200 border-l-4 ${p.border} px-4 py-3 hover:shadow-sm transition`}>
                            <span className="w-4 h-4 rounded border border-slate-300 flex-shrink-0" aria-hidden="true" />
                            <span className="flex-1 min-w-0">
                              <span className="block font-semibold text-sm text-navy truncate">{t.title}{t.client ? ` · ${t.client.user.name}` : ""}</span>
                              <span className="block text-xs text-slate-500">
                                {[unidad, t.dueAt ? `vence ${new Date(t.dueAt).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : null].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${p.cls}`}>{p.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              <div className="space-y-5">
                <section className="bg-white rounded-xl border px-5 py-5">
                  <h2 className="font-heading font-semibold text-[17px] mb-3">Actividad reciente</h2>
                  {m.actividad.length === 0 ? (
                    <p className="text-sm text-slate-400">Sin actividad todavía.</p>
                  ) : (
                    <ol className="relative border-l-2 border-brand-100 ml-2 space-y-3">
                      {m.actividad.map((e) => (
                        <li key={e.id} className="pl-4 relative">
                          <span className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-white border-[3px] ${e.tipo === "estado" ? "border-navy" : e.tipo === "documento" ? "border-amber-500" : "border-brand"}`} />
                          <p className="text-sm text-navy">{e.texto}</p>
                          <p className="text-xs text-slate-500">{when(e.at)}{e.por ? ` · ${e.por}` : ""}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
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
              </div>
            </div>
          </>
        );
      })()}

      {(a || !data.mine) && (<>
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
        {a ? (
          <Kpi label="SLA vencidos" value={a.slaVencidos} sub={a.slaDetalle} tone={a.slaVencidos > 0 ? "alert" : "muted"} href="/admin/pipeline" />
        ) : (
          <Kpi
            label="Documentos por revisar"
            value={data.pendingDocs}
            sub={data.observedDocs > 0 ? `${data.observedDocs} observados esperan corrección` : "Sin observados"}
            tone={data.pendingDocs > 0 ? "alert" : "muted"}
            href="/admin/documentos"
          />
        )}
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
              <Link href="/admin/clientes" className="text-[13px] text-brand hover:underline">Reasignar</Link>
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
                <Link href="/admin/accesos" className="text-[13px] text-brand hover:underline">Ver todo</Link>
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
      </>)}
    </div>
  );
}
