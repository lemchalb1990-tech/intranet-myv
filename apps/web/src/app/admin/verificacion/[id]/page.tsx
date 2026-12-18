"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { formatRut } from "@/lib/rut";
import { daysSince } from "@/lib/pipeline";

interface Doc {
  id: string; title: string; status: "PENDING" | "UPLOADED" | "APPROVED" | "REJECTED";
  fileName: string | null; fileUrl: string | null; fileType: string | null; phase: number | null;
  requestNote: string | null; reviewNote: string | null; uploadedAt: string | null; reviewedAt: string | null;
  reviewedBy: { name: string } | null; guia: string | null;
}
interface Data {
  unidad: { id: string; name: string; unitNumber: string | null; etapa: string; etapaLabel: string; etapaDesde: string; slaDays: number };
  cliente: { id: string; name: string; rut: string | null; gestor: string | null };
  declarado: { empleador: string | null; rentaTitular: number; rentaCodeudor: number | null; bonos: number; cargaMensual: number };
  documentos: Doc[];
}

const ICON: Record<Doc["status"], { c: string; t: string; l: string }> = {
  APPROVED: { c: "bg-green-50 text-green-700", t: "✓", l: "Aprobado" },
  UPLOADED: { c: "bg-sky-50 text-sky-700", t: "•", l: "Por revisar" },
  REJECTED: { c: "bg-red-50 text-red-600", t: "!", l: "Observado" },
  PENDING: { c: "bg-slate-100 text-slate-500", t: "–", l: "Falta subir" },
};
const clp = (n: number) => `$${n.toLocaleString("es-CL")}`;
const esImagen = (d: Doc) => /\.(png|jpe?g|webp|gif)$/i.test(d.fileUrl ?? "");

export default function Verificacion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [d, setD] = useState<Data | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Data>(`/api/verificacion/${id}`).then((x) => {
    setD(x);
    setSel((s) => s ?? (x.documentos.find((y) => y.status === "UPLOADED") ?? x.documentos[0])?.id ?? null);
  }).catch((e) => setMsg({ ok: false, text: e.message })), [id]);
  useEffect(() => { load(); }, [load]);

  const doc = d?.documentos.find((x) => x.id === sel) ?? null;
  const nota = doc ? notas[doc.id] ?? doc.reviewNote ?? "" : "";
  const setNota = (v: string) => doc && setNotas((n) => ({ ...n, [doc.id]: v }));

  async function revisar(status: "APPROVED" | "REJECTED") {
    if (!doc) return;
    if (status === "REJECTED" && !nota.trim()) { setMsg({ ok: false, text: "Escribe la observación para el cliente." }); return; }
    setBusy(true); setMsg(null);
    try {
      await api(`/api/documents/${doc.id}`, { method: "PATCH", json: { status, reviewNote: status === "APPROVED" ? (nota.trim() || null) : nota.trim() } });
      await load();
      // Pasa al siguiente por revisar.
      const next = d?.documentos.find((x) => x.id !== doc.id && x.status === "UPLOADED");
      if (next) setSel(next.id);
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function cerrar(action: "aprobar" | "devolver") {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ etapa?: string; devueltos?: number; emailError?: string | null }>(`/api/verificacion/${id}`, { method: "POST", json: { action } });
      setMsg({ ok: !r.emailError, text: action === "aprobar" ? "Verificación aprobada: la operación pasa a Precalificación." : `Devolvimos ${r.devueltos} documento(s) al cliente${r.emailError ? `, pero el correo falló: ${r.emailError}` : " y le avisamos por correo"}.` });
      await load();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }

  if (!d) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const docs = d.documentos;
  const idx = doc ? docs.findIndex((x) => x.id === doc.id) : -1;
  const dias = daysSince(d.unidad.etapaDesde);
  const vencido = d.unidad.slaDays > 0 && dias > d.unidad.slaDays;
  const observados = docs.filter((x) => x.status === "REJECTED").length;
  const pendientes = docs.filter((x) => x.status === "PENDING").length;
  const todosOk = docs.length > 0 && docs.every((x) => x.status === "APPROVED");

  return (
    <div className="space-y-3">
      <div>
        <h1>Verificación final de documentos</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand/10 text-brand">{d.unidad.etapaLabel} · día {dias + 1}</span>
        {vencido && <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700">SLA vencido hace {dias - d.unidad.slaDays} día(s)</span>}
        <span className="text-sm text-slate-500">
          <Link href={`/admin/clientes/${d.cliente.id}`} className="font-semibold text-navy hover:text-brand">{d.cliente.name}</Link>
          {d.cliente.rut ? ` · ${formatRut(d.cliente.rut)}` : ""} · {[d.unidad.unitNumber, d.unidad.name].filter(Boolean).join(" ")}{d.cliente.gestor ? ` · Asesor: ${d.cliente.gestor}` : ""}
        </span>
        <div className="flex-1" />
        <button type="button" disabled={busy || observados + pendientes === 0} onClick={() => cerrar("devolver")}
          className="h-10 px-5 rounded-full border border-red-300 text-red-700 bg-white text-sm font-semibold hover:bg-red-50 disabled:opacity-40">
          Devolver al cliente ({observados + pendientes})
        </button>
        <button type="button" disabled={busy || !todosOk} onClick={() => cerrar("aprobar")}
          className="btn-brand h-10 px-6 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-40">
          Aprobar verificación
        </button>
      </div>
      {msg && <p className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}

      <div className="grid gap-3 items-stretch lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_360px]">
        <nav className="bg-white rounded-xl border p-3 lg:min-h-[calc(100vh-200px)]">
          <p className="font-heading font-semibold text-navy text-[15px] px-2 pt-1 pb-2">Documentos ({docs.length})</p>
          {docs.length === 0 && <p className="text-sm text-slate-400 px-2">Aún no se solicitan documentos para esta operación.</p>}
          {docs.map((x) => (
            <button key={x.id} type="button" onClick={() => setSel(x.id)}
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-sm transition ${x.id === sel ? "bg-brand/10" : "hover:bg-slate-50"}`}>
              <span title={ICON[x.status].l} className={`w-6 h-6 flex-shrink-0 rounded-full grid place-items-center text-xs font-bold ${ICON[x.status].c}`}>{ICON[x.status].t}</span>
              <span className={`min-w-0 truncate ${x.id === sel ? "text-navy font-semibold" : "text-slate-700"}`}>{x.title}</span>
            </button>
          ))}
        </nav>

        <section className="bg-white rounded-xl border p-4 flex flex-col min-h-[420px]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-heading font-semibold text-navy text-[15px] truncate">{doc?.title ?? "Sin documento"}</h2>
            {doc && (
              <span className="flex items-center gap-1 text-sm text-brand whitespace-nowrap">
                <button type="button" aria-label="Anterior" disabled={idx <= 0} onClick={() => setSel(docs[idx - 1].id)} className="w-6 h-6 rounded-full hover:bg-slate-100 disabled:opacity-30">‹</button>
                {idx + 1} de {docs.length}
                <button type="button" aria-label="Siguiente" disabled={idx >= docs.length - 1} onClick={() => setSel(docs[idx + 1].id)} className="w-6 h-6 rounded-full hover:bg-slate-100 disabled:opacity-30">›</button>
              </span>
            )}
          </div>
          <div className="flex-1 rounded-lg border-2 border-dashed border-slate-200 grid place-items-center overflow-hidden bg-slate-50/50">
            {!doc?.fileUrl ? (
              <p className="text-sm text-slate-400 p-6 text-center">{doc ? "El cliente aún no sube este documento." : ""}</p>
            ) : esImagen(doc) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.fileUrl} alt={doc.title} className="max-w-full max-h-[70vh] object-contain" />
            ) : /\.pdf$/i.test(doc.fileUrl) ? (
              <iframe title={doc.title} src={doc.fileUrl} className="w-full h-full min-h-[60vh]" />
            ) : (
              <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="btn-outline border bg-white h-10 px-5 rounded-full text-sm inline-flex items-center">Descargar {doc.fileName}</a>
            )}
          </div>
          {doc?.fileUrl && <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-brand mt-2 self-end hover:underline">Abrir en otra pestaña</a>}
        </section>

        <aside className="bg-white rounded-xl border p-5 space-y-4 lg:col-span-2 xl:col-span-1">
          {doc && (
            <div className="rounded-xl bg-brand/5 border border-brand/15 p-4">
              <div className="flex items-center justify-between">
                <p className="font-heading font-semibold text-navy text-sm">Estado del documento</p>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${ICON[doc.status].c}`}>{ICON[doc.status].l}</span>
              </div>
              <ul className="mt-2 space-y-1 text-[13px] text-slate-600">
                <li>Subido: {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}</li>
                {doc.reviewedBy && <li>Revisado por {doc.reviewedBy.name}</li>}
                {doc.requestNote && <li className="text-slate-500">Se pidió: {doc.requestNote}</li>}
                {doc.guia && <li><a href={doc.guia} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Ver guía del documento</a></li>}
              </ul>
            </div>
          )}

          <div>
            <p className="font-heading font-semibold text-navy text-sm mb-2">Dato declarado en el Estado de Situación</p>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                <tr><td className="py-2 text-slate-500">Renta líquida titular</td><td className="py-2 text-right font-semibold text-navy">{d.declarado.rentaTitular ? clp(d.declarado.rentaTitular) : "—"}</td></tr>
                {d.declarado.rentaCodeudor !== null && <tr><td className="py-2 text-slate-500">Renta codeudor</td><td className="py-2 text-right font-semibold text-navy">{clp(d.declarado.rentaCodeudor)}</td></tr>}
                <tr><td className="py-2 text-slate-500">Empleador</td><td className="py-2 text-right text-navy">{d.declarado.empleador ?? "—"}</td></tr>
                <tr><td className="py-2 text-slate-500">Bonos</td><td className="py-2 text-right text-navy">{d.declarado.bonos ? clp(d.declarado.bonos) : "—"}</td></tr>
                <tr><td className="py-2 text-slate-500">Carga mensual de deudas</td><td className="py-2 text-right text-navy">{d.declarado.cargaMensual ? clp(d.declarado.cargaMensual) : "—"}</td></tr>
              </tbody>
            </table>
            <p className="text-[11px] text-slate-400 mt-1">Compáralo con el documento antes de aprobar.</p>
          </div>

          {doc && doc.status !== "PENDING" && (
            <div className="space-y-2">
              <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Observación para el cliente</span>
                <textarea rows={3} maxLength={1000} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: la liquidación no se lee bien, súbela de nuevo."
                  className="w-full px-3 py-2 rounded-lg border border-[#dfe4ec] text-sm focus:outline-none focus:ring-2 focus:ring-brand/25" /></label>
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => revisar("REJECTED")} className="flex-1 h-10 rounded-full border border-red-300 text-red-700 bg-white text-sm font-semibold hover:bg-red-50 disabled:opacity-50">✗ Observar</button>
                <button type="button" disabled={busy} onClick={() => revisar("APPROVED")} className="btn-brand flex-1 h-10 rounded-full text-sm font-semibold uppercase disabled:opacity-50">✓ Aprobar</button>
              </div>
              <p className="text-[11px] text-slate-400">Al observar, el cliente recibe el correo &quot;Documento por corregir&quot; y el documento se reabre en su portal.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
