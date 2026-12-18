"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { RESULTADO_LABEL, evaluarEntidad } from "@/lib/entidades";
import { parrafosSolicitud } from "@/lib/solicitud-texto";
import { formatRut } from "@/lib/rut";
import { ESTADO_SOL, fmtUF, type Operacion } from "@/lib/client/operacion-types";

const fecha = (d: string) => new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

function Negritas({ t }: { t: string }) {
  return <>{t.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <strong key={i}>{x}</strong> : <span key={i}>{x}</span>))}</>;
}

export default function SolicitudEntidades({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [op, setOp] = useState<Operacion | null>(null);
  const [sel, setSel] = useState<Record<string, string>>({}); // entidadId -> ejecutivoId
  const [vista, setVista] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Operacion>(`/api/operaciones/${id}`).then((o) => {
    setOp(o);
    setSel((prev) => {
      if (Object.keys(prev).length) return prev;
      const s: Record<string, string> = {};
      for (const eid of o.unidad.simulacion?.seleccion ?? []) {
        const e = o.entidades.find((x) => x.id === eid);
        if (e) s[eid] = e.ejecutivos[0]?.id ?? "";
      }
      return s;
    });
  }).catch((e) => setMsg({ ok: false, text: e.message })), [id]);
  useEffect(() => { load(); }, [load]);

  const sim = op?.unidad.simulacion;
  const evals = useMemo(() => {
    if (!op || !sim) return new Map<string, ReturnType<typeof evaluarEntidad>>();
    const s = { ...sim, uf: op.uf?.valor ?? 0, edadTitular: op.perfil.edadTitular, codeudorIndependiente: op.perfil.codeudorIndependiente };
    return new Map(op.entidades.map((e) => [e.id, evaluarEntidad(e, s)]));
  }, [op, sim]);

  async function enviar() {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ resultados: { entidad: string; ok: boolean; error?: string }[]; adjuntos: number }>(`/api/operaciones/${id}/solicitudes`, {
        method: "POST", json: { envios: Object.entries(sel).map(([entidadId, ejecutivoId]) => ({ entidadId, ejecutivoId })) },
      });
      const ok = r.resultados.filter((x) => x.ok);
      const mal = r.resultados.filter((x) => !x.ok || x.error);
      setMsg({ ok: mal.length === 0, text: `${ok.length ? `Enviado a ${ok.map((x) => x.entidad).join(", ")} con ${r.adjuntos} adjunto(s).` : ""}${mal.length ? ` Revisar: ${mal.map((x) => `${x.entidad} (${x.error})`).join(", ")}.` : ""}` });
      setSel({});
      await load();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function cambiarEstado(sid: string, estado: string) {
    await api(`/api/solicitudes/${sid}`, { method: "PATCH", json: { estado } }).catch((e) => setMsg({ ok: false, text: e.message }));
    load();
  }

  if (!op) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const verificados = op.documentos.total > 0 && op.documentos.aprobados === op.documentos.total;
  const elegidas = op.entidades.filter((e) => e.id in sel);
  const previa = op.entidades.find((e) => e.id === (vista ?? elegidas[0]?.id)) ?? null;
  const ejPrevia = previa?.ejecutivos.find((x) => x.id === sel[previa.id]) ?? previa?.ejecutivos[0];
  const monto = sim ? Math.max(0, sim.valorUF - sim.pieUF) : 0;
  const parrafos = sim ? parrafosSolicitud({
    ejecutivo: ejPrevia?.nombre ?? null, cliente: op.cliente.name, rut: op.cliente.rut ? formatRut(op.cliente.rut) : null, unidad: op.unidad.label,
    proyecto: op.unidad.proyecto, valorUF: sim.valorUF, montoUF: monto, plazo: sim.plazo, piePct: sim.valorUF ? Math.round((sim.pieUF / sim.valorUF) * 100) : null,
    renta: sim.renta, codeudor: op.perfil.codeudorIndependiente, firma: "Tu nombre · Equipo MYV",
  }) : [];

  return (
    <div className="space-y-3">
      <div>
        <h1>Solicitud de crédito a entidades</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${sim ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{sim ? "✓ Análisis terminado" : "Falta la simulación"}</span>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${verificados ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{verificados ? "✓ Verificación final de documentos" : `Documentos ${op.documentos.aprobados}/${op.documentos.total} aprobados`}</span>
        <span className="text-slate-500">
          <Link href={`/admin/clientes/${op.cliente.id}`} className="font-semibold text-navy hover:text-brand">{op.cliente.name}</Link> · {op.unidad.label}
          {sim ? ` · Crédito ${fmtUF(monto)} · ${sim.plazo} años` : ""}{op.cliente.asesor ? ` · Asesor: ${op.cliente.asesor}` : ""}
        </span>
        <div className="flex-1" />
        <Link href={`/admin/operaciones/${id}/calculadora`} className="btn-outline border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50 inline-flex items-center">Calculadora</Link>
      </div>
      {msg && <p className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
      {!sim && <Alert>Primero guarda la simulación en la <Link href={`/admin/operaciones/${id}/calculadora`} className="underline">calculadora</Link> para definir monto y plazo.</Alert>}

      <div className="grid gap-4 items-start lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_400px]">
        <section className="bg-white rounded-xl border p-4 space-y-2.5">
          <h2 className="font-heading font-semibold text-navy text-[15px] px-1">Entidades a enviar</h2>
          {op.entidades.map((e) => {
            const on = e.id in sel;
            const ev = evals.get(e.id);
            return (
              <div key={e.id} className={`rounded-xl border px-3 py-2.5 transition ${on ? "border-brand bg-brand/5" : "border-slate-200"}`}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" className="w-4 h-4 accent-[#0b55a0]" checked={on} aria-label={e.nombre}
                    onChange={() => { const s = { ...sel }; if (on) delete s[e.id]; else s[e.id] = e.ejecutivos[0]?.id ?? ""; setSel(s); setVista(e.id); }} />
                  <button type="button" onClick={() => setVista(e.id)} className="font-semibold text-navy text-sm mr-auto text-left">{e.nombre}</button>
                  {ev && <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${RESULTADO_LABEL[ev.resultado].cls}`}>{ev.resultado === "OBSERVACIONES" ? "Con obs." : RESULTADO_LABEL[ev.resultado].label}</span>}
                </div>
                {e.ejecutivos.length ? (
                  <select value={sel[e.id] ?? e.ejecutivos[0].id} disabled={!on} onChange={(x) => setSel({ ...sel, [e.id]: x.target.value })}
                    className="pill-select mt-1.5 ml-6 h-7 pl-0 pr-6 text-xs text-slate-500 bg-transparent border-0 disabled:opacity-70" style={{ backgroundPosition: "right 4px center" }} aria-label={`Ejecutivo de ${e.nombre}`}>
                    {e.ejecutivos.map((x) => <option key={x.id} value={x.id}>Ejecutivo: {x.nombre}</option>)}
                  </select>
                ) : <p className="mt-1 ml-6 text-xs text-red-600">Sin ejecutivo: agrégalo en Entidades financieras.</p>}
              </div>
            );
          })}
          <p className="text-xs text-slate-400 px-1">Cada entidad tiene sus ejecutivos bancarios, administrados en Configuración.</p>
        </section>

        <section className="bg-white rounded-xl border p-5">
          <h2 className="font-heading font-semibold text-navy text-[15px]">Plantilla: Solicitud de crédito {previa?.tipo === "MUTUARIA" ? "a mutuaria" : "al banco"}</h2>
          <p className="text-[13px] text-slate-500 mt-2">Para: {ejPrevia?.email ?? "—"}{op.cliente.asesorEmail ? ` · CC: ${op.cliente.asesorEmail}` : ""}</p>
          <div className="mt-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 space-y-2 leading-relaxed">
            {parrafos.length ? parrafos.map((p, i) => <p key={i}><Negritas t={p} /></p>) : <p className="text-slate-400">Guarda la simulación para ver la solicitud.</p>}
          </div>
          <p className="text-[13px] text-slate-500 mt-3">Adjuntos ({op.documentos.nombres.length}): {op.documentos.nombres.join(" · ") || "sin documentos aprobados"}</p>
          <button type="button" disabled={busy || !sim || elegidas.length === 0 || !op.puede.mover} onClick={enviar}
            className="btn-brand w-full h-11 mt-4 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">
            {busy ? "Enviando…" : `Enviar a ${elegidas.length} entidad${elegidas.length === 1 ? "" : "es"}`}
          </button>
        </section>

        <section className="bg-white rounded-xl border lg:col-span-2 2xl:col-span-1">
          <h2 className="font-heading font-semibold text-navy text-[15px] px-5 pt-4 pb-3">Historial de envíos</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500 bg-slate-50"><th className="px-5 py-2.5 font-medium">Fecha</th><th className="px-3 py-2.5 font-medium">Entidad · ejecutivo</th><th className="px-5 py-2.5 font-medium">Estado</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {op.solicitudes.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{fecha(s.createdAt)}</td>
                  <td className="px-3 py-3">
                    <span className="block font-semibold text-navy">{s.entidad.nombre}</span>
                    <span className="block text-xs text-slate-400">{s.estado === "APROBADA" && s.aprobadoUF ? `Aprobado ${fmtUF(s.aprobadoUF)}${s.tasaAprobada ? ` · ${(s.tasaAprobada * 100).toLocaleString("es-CL")} %` : ""}` : `${s.ejecutivo?.nombre ?? s.para} · ${s.adjuntos} adjuntos`}</span>
                    {s.respuesta && <span className="block text-xs text-slate-500 mt-0.5">{s.respuesta}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${ESTADO_SOL[s.estado]?.cls}`}>{ESTADO_SOL[s.estado]?.label ?? s.estado}</span>
                    {op.puede.mover && (
                      <div className="flex flex-wrap gap-x-2 mt-1.5 text-[11px]">
                        {s.estado === "ENVIADA" && <button type="button" onClick={() => cambiarEstado(s.id, "RESPONDIDA")} className="text-slate-500 hover:text-brand">Respondió</button>}
                        {s.estado !== "APROBADA" && <Link href={`/admin/solicitudes/${s.id}/aprobacion`} className="text-green-700 hover:underline">Aprobó</Link>}
                        {s.estado !== "RECHAZADA" && s.estado !== "APROBADA" && <button type="button" onClick={() => cambiarEstado(s.id, "RECHAZADA")} className="text-red-600 hover:underline">Rechazó</button>}
                        {s.estado === "APROBADA" && <Link href={`/admin/solicitudes/${s.id}/aprobacion`} className="text-brand hover:underline">Aviso al cliente</Link>}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {op.solicitudes.length === 0 && <tr><td colSpan={3} className="px-5 py-8 text-center text-slate-400">Aún no hay envíos.</td></tr>}
            </tbody>
          </table>
          <p className="px-5 py-3 text-xs text-slate-400 border-t border-slate-100">Cada envío queda con fecha, destinatario, plantilla, adjuntos y respuestas.</p>
        </section>
      </div>
    </div>
  );
}
