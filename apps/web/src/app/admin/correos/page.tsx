"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pager, Spinner, api, usePaged } from "@/components/ui/kit";

interface Row {
  id: string; to: string; subject: string; kind: string; status: string; sentAt: string; sentByName: string | null;
  client: { id: string; user: { name: string; email: string } } | null;
}
interface Full extends Row { body: string; error: string | null }

// Origen del correo, con los colores de la maqueta.
const ORIGEN: Record<string, { label: string; cls: string }> = {
  WELCOME: { label: "Bienvenida", cls: "bg-sky-50 text-sky-700" },
  NEW_PASSWORD: { label: "Clave", cls: "bg-sky-50 text-sky-700" },
  DOCUMENT_REQUEST: { label: "Documentos", cls: "bg-indigo-50 text-indigo-700" },
  DOCUMENT_REVIEW: { label: "Revisión", cls: "bg-indigo-50 text-indigo-700" },
  STATUS_CHANGE: { label: "Etapa", cls: "bg-brand/10 text-brand" },
  STEP: { label: "Etapa", cls: "bg-brand/10 text-brand" },
  TASK_REMINDER: { label: "Regla", cls: "bg-amber-50 text-amber-700" },
  ESTADO_INVITACION: { label: "Invitación", cls: "bg-violet-50 text-violet-700" },
  CREDIT_REQUEST: { label: "Solicitud crédito", cls: "bg-brand/10 text-brand" },
  CREDIT_APPROVED: { label: "Crédito aprobado", cls: "bg-green-50 text-green-700" },
  DELIVERY: { label: "Entrega", cls: "bg-teal-50 text-teal-700" },
  MEETING_SUMMARY: { label: "Resumen reunión", cls: "bg-emerald-50 text-emerald-700" },
  MEETING_REQUEST: { label: "Reunión", cls: "bg-emerald-50 text-emerald-700" },
  SHARED: { label: "Compartido", cls: "bg-teal-50 text-teal-700" },
};
const ESTADO: Record<string, { label: string; cls: string }> = {
  SENT: { label: "Enviado", cls: "bg-green-50 text-green-700" },
  FAILED: { label: "Rebotado", cls: "bg-red-50 text-red-700" },
  NOT_CONFIGURED: { label: "Sin proveedor", cls: "bg-amber-50 text-amber-700" },
};
const fecha = (d: string) => new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function BandejaCorreos() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");
  const [origen, setOrigen] = useState("");
  const [sel, setSel] = useState<Full | null>(null);
  const paged = usePaged(rows ?? [], 15);

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams({ ...(q ? { q } : {}), ...(estado ? { estado } : {}), ...(origen ? { origen } : {}) });
      api<Row[]>(`/api/correos?${p}`).then(setRows).catch(() => setRows([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, estado, origen]);

  async function open(id: string) {
    const m = await api<Full>(`/api/correos/${id}`).catch(() => null);
    setSel(m);
  }

  const pill = "pill-select font-medium h-9 pl-4 pr-9 rounded-full border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";

  return (
    <div className="space-y-4">
      <div>
        <h1>Bandeja de correos</h1>
      </div>

      <div className={`grid gap-4 items-start ${sel ? "xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" : ""}`}>
        <section className="bg-white rounded-xl border min-w-0">
          <nav className="flex gap-5 px-5 pt-4 border-b border-slate-100" role="tablist">
            <span role="tab" aria-selected className="pb-2.5 -mb-px border-b-2 border-brand text-sm font-semibold text-brand">Enviados</span>
            <span role="tab" aria-disabled title="Llega con la conexión a Microsoft 365" className="pb-2.5 text-sm text-slate-400 cursor-not-allowed">Recibidos</span>
            <span role="tab" aria-disabled title="Llega con la conexión a Microsoft 365" className="pb-2.5 text-sm text-slate-400 cursor-not-allowed">Programados</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar destinatario, cliente o asunto" className="h-9 px-3.5 rounded-full border border-[#dfe4ec] text-sm flex-1 min-w-[180px]" />
            <select value={origen} onChange={(e) => setOrigen(e.target.value)} className={pill} aria-label="Origen">
              <option value="">Origen: todos</option>
              {Object.entries(ORIGEN).filter(([k], i, a) => a.findIndex(([, v]) => v.label === ORIGEN[k].label) === i).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <select value={estado} onChange={(e) => setEstado(e.target.value)} className={pill} aria-label="Estado">
              <option value="">Estado: todos</option>
              {Object.entries(ESTADO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          {!rows ? <Spinner /> : rows.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-400">Sin correos.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 bg-slate-50">
                    <th className="px-4 py-2.5 font-medium">Fecha</th>
                    <th className="px-3 py-2.5 font-medium">Para</th>
                    <th className="px-3 py-2.5 font-medium">Asunto</th>
                    <th className="px-3 py-2.5 font-medium">Origen</th>
                    <th className="px-4 py-2.5 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.pageRows.map((m) => {
                    const o = ORIGEN[m.kind] ?? { label: m.sentByName ? "Manual" : "Evento", cls: "bg-slate-100 text-slate-600" };
                    const e = ESTADO[m.status] ?? { label: m.status, cls: "bg-slate-100 text-slate-600" };
                    return (
                      <tr key={m.id} onClick={() => open(m.id)} className={`cursor-pointer hover:bg-slate-50 ${sel?.id === m.id ? "bg-brand/5" : ""}`}>
                        <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{fecha(m.sentAt)}</td>
                        <td className="px-3 py-2.5 max-w-[220px]">
                          <span className="block font-semibold text-navy truncate">{m.to}</span>
                          {m.client && <span className="block text-xs text-slate-400 truncate">{m.client.user.email === m.to ? "Cliente" : `Cliente: ${m.client.user.name}`}</span>}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 max-w-[340px] truncate" title={m.subject}>{m.subject}</td>
                        <td className="px-3 py-2.5"><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${o.cls}`}>{o.label}</span></td>
                        <td className="px-4 py-2.5"><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${e.cls}`}>{e.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Pager {...paged} />
            </div>
          )}
        </section>

        {sel && (
        <aside className="bg-white rounded-xl border p-5 xl:sticky xl:top-2 min-w-0">
          <button type="button" onClick={() => setSel(null)} aria-label="Cerrar" className="float-right w-7 h-7 rounded-full text-slate-400 hover:bg-slate-100">×</button>
            <>
              <h2 className="font-heading font-semibold text-navy">Correo enviado · {sel.subject}</h2>
              <dl className="text-[13px] text-slate-600 mt-2 space-y-0.5">
                <div><span className="text-slate-400">De:</span> {sel.sentByName ?? "Plataforma (automático)"}</div>
                <div><span className="text-slate-400">Para:</span> {sel.to}{sel.client && <> · <Link href={`/admin/clientes/${sel.client.id}`} className="text-brand hover:underline">{sel.client.user.name}</Link></>}</div>
                <div><span className="text-slate-400">Fecha:</span> {fecha(sel.sentAt)} · <span className="text-slate-400">Origen:</span> {ORIGEN[sel.kind]?.label ?? sel.kind}</div>
              </dl>
              <iframe title={sel.subject} sandbox="" srcDoc={sel.body} className="w-full h-[460px] mt-3 border border-slate-200 rounded-lg bg-white" />
              <div className="flex flex-wrap gap-2 mt-3">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${(ESTADO[sel.status] ?? ESTADO.SENT).cls}`}>{(ESTADO[sel.status] ?? { label: sel.status }).label} {fecha(sel.sentAt).split(" ").pop()}</span>
                {sel.error && <span className="px-2.5 py-0.5 rounded-full text-xs bg-red-50 text-red-700">{sel.error}</span>}
              </div>
            </>
        </aside>
        )}
      </div>
    </div>
  );
}
