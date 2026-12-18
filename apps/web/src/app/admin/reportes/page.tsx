"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Spinner, api } from "@/components/ui/kit";

interface Reporte {
  periodo: { mes: string; label: string };
  kpis: { nuevas: number; nuevasVar: number | null; escrituras: number; tiempoTotal: number; tiempoTotalBase: string; slaVencidos: number; correos: number; correosAuto: number; horasAhorradas: number };
  porEtapa: { key: string; label: string; color: string; dias: number; operaciones: number; sla: number; vencidas: number }[];
  cuello: string | null;
  embudo: { label: string; total: number }[];
  documentos: { solicitados: number; aprobados: number; observados: number; enRevision: number; pendientes: number };
  productividad: { id: string; name: string; rol: string; tareas: number; revisados: number; enviados: number; gestiones: number; atrasos: number }[];
}

function meses(n = 12) {
  const out: { v: string; l: string }[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({ v: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`, l: x.toLocaleDateString("es-CL", { month: "long", year: "numeric" }) });
  }
  return out;
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "up" | "down" | "alert" }) {
  return (
    <div className="bg-white rounded-xl border px-5 py-4">
      <p className="text-[13px] text-slate-500">{label}</p>
      <p className={`font-heading text-[28px] font-semibold mt-0.5 ${tone === "alert" ? "text-red-700" : "text-navy"}`}>{value}</p>
      <p className={`text-[13px] ${tone === "up" ? "text-emerald-700" : tone === "down" || tone === "alert" ? "text-red-700" : "text-slate-500"}`}>{sub}</p>
    </div>
  );
}

/** Exporta a un CSV que abre Excel (separador ";" y BOM para tildes). */
function exportar(r: Reporte) {
  const L: string[][] = [
    [`Reporte ${r.periodo.label}`],
    [],
    ["Indicador", "Valor"],
    ["Operaciones nuevas", String(r.kpis.nuevas)],
    ["Escrituras", String(r.kpis.escrituras)],
    [`Tiempo total promedio (${r.kpis.tiempoTotalBase})`, `${r.kpis.tiempoTotal} días`],
    ["SLA vencidos", String(r.kpis.slaVencidos)],
    ["Correos enviados", String(r.kpis.correos)],
    ["Correos automáticos", String(r.kpis.correosAuto)],
    [],
    ["Etapa", "Operaciones", "Días promedio", "Plazo (días)", "Vencidas"],
    ...r.porEtapa.map((e) => [e.label, String(e.operaciones), String(e.dias).replace(".", ","), String(e.sla), String(e.vencidas)]),
    [],
    ["Usuario", "Perfil", "Tareas hechas", "Documentos revisados", "Correos enviados", "Gestiones", "Tareas atrasadas"],
    ...r.productividad.map((p) => [p.name, p.rol, String(p.tareas), String(p.revisados), String(p.enviados), String(p.gestiones), String(p.atrasos)]),
  ];
  const csv = "\uFEFF" + L.map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `reporte-myv-${r.periodo.mes}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Reportes() {
  const opciones = useMemo(() => meses(), []);
  const [mes, setMes] = useState(opciones[0].v);
  const [r, setR] = useState<Reporte | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Reporte>(`/api/reportes?mes=${mes}`).then((d) => { setR(d); setError(""); }).catch((e) => setError(e.message));
  }, [mes]);

  const pill = "pill-select font-medium h-9 pl-4 pr-9 rounded-full border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25 capitalize";
  const maxDias = Math.max(1, ...(r?.porEtapa.map((e) => e.dias) ?? [1]));
  const maxEmbudo = Math.max(1, ...(r?.embudo.map((e) => e.total) ?? [1]));

  return (
    <div className="space-y-4">
      <div>
        <h1>Reportes e indicadores</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={mes} onChange={(e) => setMes(e.target.value)} className={pill} aria-label="Período">
          {opciones.map((o) => <option key={o.v} value={o.v}>Período: {o.l}</option>)}
        </select>
        <div className="flex-1" />
        {r && (
          <button onClick={() => exportar(r)} className="btn-outline inline-flex items-center gap-2 border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50">
            ⇩ Exportar a Excel
          </button>
        )}
      </div>
      {error && <Alert>{error}</Alert>}
      {!r && !error && <Spinner />}
      {r && (
        <>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <Kpi label="Operaciones nuevas" value={String(r.kpis.nuevas)} sub={r.kpis.nuevasVar === null ? "sin mes anterior para comparar" : `${r.kpis.nuevasVar >= 0 ? "▲" : "▼"} ${Math.abs(r.kpis.nuevasVar)}% vs mes anterior`} tone={r.kpis.nuevasVar === null ? undefined : r.kpis.nuevasVar >= 0 ? "up" : "down"} />
            <Kpi label="Escrituras" value={String(r.kpis.escrituras)} sub="operaciones que pasaron a Escritura" />
            <Kpi label="Tiempo total promedio" value={`${r.kpis.tiempoTotal} d`} sub={r.kpis.tiempoTotalBase} />
            <Kpi label="SLA vencidos" value={String(r.kpis.slaVencidos)} sub="hoy, sobre el plazo de su etapa" tone={r.kpis.slaVencidos > 0 ? "alert" : undefined} />
            <Kpi label="Correos automáticos" value={String(r.kpis.correosAuto)} sub={`≈ ${r.kpis.horasAhorradas} h de trabajo manual`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="bg-white rounded-xl border p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-semibold text-[17px]">Días promedio por etapa</h2>
                {r.cuello && <span className="text-[13px] text-brand">Cuello de botella: {r.cuello}</span>}
              </div>
              <div className="flex items-end gap-2 h-52">
                {r.porEtapa.map((e) => {
                  const h = Math.max(3, (e.dias / maxDias) * 100);
                  const peor = r.cuello === e.label;
                  return (
                    <div key={e.key} className="flex-1 flex flex-col items-center justify-end h-full min-w-0" title={`${e.operaciones} operaciones · plazo ${e.sla} días`}>
                      <span className="text-xs font-semibold text-navy mb-1">{e.dias.toLocaleString("es-CL")}</span>
                      <div className={`w-full rounded-t-md ${peor ? "bg-[#f0706a]" : "bg-[#8fb2e0]"}`} style={{ height: `${h}%` }} />
                      <span className="text-[11px] text-slate-500 mt-1.5 truncate w-full text-center">{e.label}</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400 mt-3">Días que llevan las operaciones en curso en su etapa actual.</p>
            </section>

            <section className="bg-white rounded-xl border p-5">
              <h2 className="font-heading font-semibold text-[17px] mb-3">Embudo de operaciones</h2>
              <ul className="space-y-2.5">
                {r.embudo.map((e) => (
                  <li key={e.label}>
                    <div className="flex justify-between text-[13px]"><span className="text-[#1f2a3d]">{e.label}</span><span className="font-semibold text-navy">{e.total}</span></div>
                    <div className="h-2 rounded-full bg-[#e3e8f0] mt-1 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${(e.total / maxEmbudo) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="bg-white rounded-xl border">
              <h2 className="font-heading font-semibold text-[17px] px-5 pt-5 pb-3">Documentos del mes</h2>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-slate-500 bg-slate-50"><th className="px-5 py-2.5 font-medium">Estado</th><th className="px-5 py-2.5 font-medium">Cantidad</th><th className="px-5 py-2.5 font-medium">Tasa</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {([["Solicitados", r.documentos.solicitados], ["Aprobados", r.documentos.aprobados], ["En revisión", r.documentos.enRevision], ["Observados", r.documentos.observados], ["Pendientes del cliente", r.documentos.pendientes]] as const).map(([l, n]) => (
                    <tr key={l}>
                      <td className="px-5 py-2.5">{l}</td>
                      <td className="px-5 py-2.5">{n}</td>
                      <td className="px-5 py-2.5 font-semibold text-navy">{l === "Solicitados" ? "—" : r.documentos.solicitados ? `${Math.round((n / r.documentos.solicitados) * 100)}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="bg-white rounded-xl border">
              <h2 className="font-heading font-semibold text-[17px] px-5 pt-5 pb-3">Productividad por usuario</h2>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-slate-500 bg-slate-50"><th className="px-5 py-2.5 font-medium">Usuario</th><th className="px-3 py-2.5 font-medium">Perfil</th><th className="px-3 py-2.5 font-medium" title="Tareas hechas + documentos revisados + correos enviados">Gestiones</th><th className="px-5 py-2.5 font-medium">Atrasos</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {r.productividad.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-2.5 text-navy">{p.name}</td>
                      <td className="px-3 py-2.5 text-slate-500">{p.rol}</td>
                      <td className="px-3 py-2.5" title={`${p.tareas} tareas · ${p.revisados} documentos · ${p.enviados} correos`}>{p.gestiones}</td>
                      <td className="px-5 py-2.5"><span className={`inline-flex min-w-7 justify-center px-2 py-0.5 rounded-full text-xs font-semibold ${p.atrasos > 2 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{p.atrasos}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
