"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Alert, Spinner, api } from "@/components/ui/kit";
import type { Operacion } from "@/lib/client/operacion-types";

type Regalo = { nombre: string; estado: "LISTO" | "POR_COMPRAR" | "NO" };
interface Entrega {
  tipo?: string; fecha?: string | null; hora?: string | null; lugar?: string; quien?: string | null; comentario?: string | null;
  regalos?: Regalo[]; avisadoAt?: string; actaUrl?: string; actaNombre?: string; actaAt?: string;
}

const field = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";
const TIPOS = [["INMEDIATA", "Inmediata"], ["FUTURA", "Futura (en verde)"], ["BLANCO", "En blanco"]] as const;
const REGALO_PILL: Record<Regalo["estado"], { l: string; c: string }> = {
  LISTO: { l: "Listo", c: "bg-green-50 text-green-700" },
  POR_COMPRAR: { l: "Por comprar", c: "bg-amber-50 text-amber-700" },
  NO: { l: "—", c: "bg-slate-100 text-slate-500" },
};
const SIGUIENTE: Record<Regalo["estado"], Regalo["estado"]> = { NO: "POR_COMPRAR", POR_COMPRAR: "LISTO", LISTO: "NO" };
const DEFAULT_REGALOS: Regalo[] = [
  { nombre: "Kit de bienvenida MYV", estado: "POR_COMPRAR" },
  { nombre: "Gift card hogar", estado: "NO" },
  { nombre: "Botella de vino", estado: "NO" },
  { nombre: "Planta de interior", estado: "NO" },
];

export default function EntregaPropiedad({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [op, setOp] = useState<Operacion | null>(null);
  const [f, setF] = useState<Required<Pick<Entrega, "tipo" | "lugar">> & { fecha: string; hora: string; quien: string; comentario: string; regalos: Regalo[] }>({
    tipo: "INMEDIATA", fecha: "", hora: "11:00", lugar: "", quien: "", comentario: "", regalos: DEFAULT_REGALOS,
  });
  const [avisos, setAvisos] = useState({ correo: true, recordatorio: true, regalo: true });
  const [nuevo, setNuevo] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api<Operacion>(`/api/operaciones/${id}`).then((o) => {
    setOp(o);
    const e = (o.unidad.entrega ?? {}) as Entrega;
    setF({
      tipo: e.tipo ?? (o.unidad.deliveryType === "FUTURA" ? "FUTURA" : "INMEDIATA"), fecha: e.fecha ?? "", hora: e.hora ?? "11:00",
      lugar: e.lugar ?? [o.unidad.proyecto, o.unidad.direccion, o.unidad.label].filter(Boolean).join(", "),
      quien: e.quien ?? (o.cliente.asesor ? `${o.cliente.asesor} + representante de la inmobiliaria` : ""), comentario: e.comentario ?? "",
      regalos: e.regalos?.length ? e.regalos : DEFAULT_REGALOS,
    });
  }).catch((e) => setMsg({ ok: false, text: e.message })), [id]);
  useEffect(() => { load(); }, [load]);

  async function guardar() {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ hechos: string[] }>(`/api/operaciones/${id}/entrega`, { method: "PUT", json: { ...f, avisoCorreo: avisos.correo, avisoRecordatorio: avisos.recordatorio, tareaRegalo: avisos.regalo } });
      setMsg({ ok: true, text: `Entrega guardada${r.hechos.length ? `: ${r.hechos.join(", ")}` : ""}.` });
      await load();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function subirActa(file: File) {
    setBusy(true); setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/operaciones/${id}/entrega/acta`, { method: "POST", body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "No se pudo subir");
      setMsg({ ok: true, text: "Acta subida: la operación pasa a Cerrada (post entrega) y quedó el seguimiento a 30 días." });
      await load();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }

  if (!op) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const e = (op.unidad.entrega ?? {}) as Entrega;
  const L = "block text-xs font-medium text-slate-600 mb-1";
  const porComprar = f.regalos.filter((r) => r.estado === "POR_COMPRAR").length;

  return (
    <div className="space-y-3">
      <div>
        <h1>Entrega de la propiedad</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand/10 text-brand">Etapa: {op.unidad.etapaLabel}</span>
        <span className="text-slate-500">
          <Link href={`/admin/clientes/${op.cliente.id}`} className="font-semibold text-navy hover:text-brand">{op.cliente.name}</Link> · {op.unidad.label}{op.unidad.proyecto ? ` · ${op.unidad.proyecto}` : ""}{op.cliente.asesor ? ` · Asesor: ${op.cliente.asesor}` : ""}
        </span>
      </div>
      {msg && <p className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}

      <div className="grid gap-4 items-start lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_340px]">
        <section className="bg-white rounded-xl border p-5 space-y-3">
          <h2 className="font-heading font-semibold text-navy text-[15px]">Datos de la entrega</h2>
          <div><span className={L}>Tipo de entrega</span>
            <div className="flex flex-wrap gap-2">
              {TIPOS.map(([k, l]) => (
                <button key={k} type="button" onClick={() => setF({ ...f, tipo: k })} aria-pressed={f.tipo === k}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${f.tipo === k ? "bg-brand/10 text-brand" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                  {f.tipo === k ? "● " : "○ "}{l}
                </button>
              ))}
            </div></div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={L}>Fecha de entrega</span><input type="date" className={field} value={f.fecha} onChange={(x) => setF({ ...f, fecha: x.target.value })} /></label>
            <label className="block"><span className={L}>Hora</span><input type="time" className={field} value={f.hora} onChange={(x) => setF({ ...f, hora: x.target.value })} /></label>
          </div>
          <label className="block"><span className={L}>Lugar</span><input className={field} value={f.lugar} onChange={(x) => setF({ ...f, lugar: x.target.value })} /></label>
          <label className="block"><span className={L}>Quién entrega</span><input className={field} value={f.quien} onChange={(x) => setF({ ...f, quien: x.target.value })} /></label>
          <div><span className={L}>Acta de entrega</span>
            {e.actaUrl ? (
              <a href={e.actaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800 hover:underline">✓ {e.actaNombre ?? "Acta firmada"}</a>
            ) : (
              <>
                <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="w-full h-16 rounded-lg border-2 border-dashed border-slate-200 text-sm text-slate-500 hover:border-brand hover:text-brand disabled:opacity-50">⇧ Subir acta firmada</button>
                <input ref={fileRef} type="file" accept="application/pdf,image/*" hidden onChange={(x) => x.target.files?.[0] && subirActa(x.target.files[0])} />
              </>
            )}
          </div>
        </section>

        <section className="bg-white rounded-xl border p-5 space-y-3">
          <h2 className="font-heading font-semibold text-navy text-[15px]">Regalos</h2>
          <ul className="divide-y divide-slate-100">
            {f.regalos.map((r, i) => (
              <li key={i} className="flex items-center gap-3 py-2">
                <input type="checkbox" className="w-4 h-4 accent-[#0b55a0]" checked={r.estado !== "NO"} aria-label={r.nombre}
                  onChange={() => setF({ ...f, regalos: f.regalos.map((y, j) => (j === i ? { ...y, estado: y.estado === "NO" ? "POR_COMPRAR" : "NO" } : y)) })} />
                <span className="flex-1 text-sm text-slate-700">{r.nombre}</span>
                <button type="button" title="Cambiar estado" onClick={() => setF({ ...f, regalos: f.regalos.map((y, j) => (j === i ? { ...y, estado: SIGUIENTE[y.estado] } : y)) })}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${REGALO_PILL[r.estado].c}`}>{REGALO_PILL[r.estado].l}</button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input value={nuevo} onChange={(x) => setNuevo(x.target.value)} placeholder="Otro regalo" className={field}
              onKeyDown={(x) => { if (x.key === "Enter" && nuevo.trim()) { x.preventDefault(); setF({ ...f, regalos: [...f.regalos, { nombre: nuevo.trim(), estado: "POR_COMPRAR" }] }); setNuevo(""); } }} />
            <button type="button" disabled={!nuevo.trim()} onClick={() => { setF({ ...f, regalos: [...f.regalos, { nombre: nuevo.trim(), estado: "POR_COMPRAR" }] }); setNuevo(""); }}
              className="btn-outline border bg-white h-10 px-4 rounded-full text-sm whitespace-nowrap hover:bg-slate-50 disabled:opacity-50">+ Agregar regalo</button>
          </div>
          <label className="block"><span className={L}>Comentario</span><textarea rows={4} className={`${field} h-auto py-2`} value={f.comentario} onChange={(x) => setF({ ...f, comentario: x.target.value })} /></label>
        </section>

        <div className="space-y-4 lg:col-span-2 xl:col-span-1">
          <section className="bg-white rounded-xl border p-5 space-y-2.5">
            <h2 className="font-heading font-semibold text-navy text-[15px]">Avisos</h2>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-[#0b55a0]" checked={avisos.correo} onChange={(x) => setAvisos({ ...avisos, correo: x.target.checked })} /> Correo al cliente con fecha, hora y lugar</label>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-[#0b55a0]" checked={avisos.recordatorio} onChange={(x) => setAvisos({ ...avisos, recordatorio: x.target.checked })} /> Recordatorio 1 día antes</label>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-[#0b55a0]" checked={avisos.regalo} onChange={(x) => setAvisos({ ...avisos, regalo: x.target.checked })} /> Tarea &quot;Coordinar regalo&quot;{porComprar ? ` (${porComprar})` : ""}{op.cliente.asesor ? ` a ${op.cliente.asesor}` : ""}</label>
            {e.avisadoAt && <p className="text-xs text-slate-400">Último aviso al cliente: {new Date(e.avisadoAt).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23" })}</p>}
            <button type="button" disabled={busy || !op.puede.mover} onClick={guardar} className="btn-brand w-full h-11 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">{busy ? "Guardando…" : "Guardar y avisar"}</button>
          </section>
          <section className="bg-white rounded-xl border p-5">
            <h2 className="font-heading font-semibold text-navy text-[15px]">Después de la entrega</h2>
            <p className="text-[13px] text-slate-500 mt-1">Al subir el acta la operación pasa a Cerrada (post entrega) y se programa el seguimiento a 30 días.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
