"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { sumarDias } from "@/lib/reuniones";

interface Semana {
  semana: string; hoy: string; asesor: string | null;
  dias: { fecha: string; feriado: boolean; slots: { hora: string; estado: "libre" | "ocupado" | "pasado" }[] }[];
  unidades: { id: string; label: string }[];
  motivos: string[];
  proximas: { id: string; motivo: string; cuando: string }[];
}

const DIA = ["Lun", "Mar", "Mié", "Jue", "Vie"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIA_LARGO = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];
const dd = (f: string) => Number(f.slice(8));
const fechaCl = (f: string) => `${f.slice(8)}-${f.slice(5, 7)}-${f.slice(0, 4)}`;
const fin = (h: string) => `${h.slice(0, 2)}:30`;
const field = "w-full h-11 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand";

export default function AgendarReunion() {
  const [semana, setSemana] = useState<string | null>(null);
  const [d, setD] = useState<Semana | null>(null);
  const [sel, setSel] = useState<{ fecha: string; hora: string } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [unidadId, setUnidadId] = useState("");
  const [nota, setNota] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback((s: string | null) => {
    api<Semana>(`/api/portal/reuniones${s ? `?semana=${s}` : ""}`)
      .then((x) => { setD(x); setMotivo((m) => m || x.motivos[0]); setUnidadId((u) => u || x.unidades[0]?.id || ""); })
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, []);
  useEffect(() => { load(semana); }, [semana, load]);

  async function solicitar(e: React.FormEvent) {
    e.preventDefault();
    if (!sel) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ cuando: string }>("/api/portal/reuniones", { method: "POST", json: { ...sel, motivo, unidadId: unidadId || null, nota } });
      setMsg({ ok: true, text: `Listo: reunión solicitada para el ${r.cuando}. Tu asesor te enviará el link de la videollamada.` });
      setSel(null); setNota(""); load(d?.semana ?? null);
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); } finally { setBusy(false); }
  }

  if (!d) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const primero = d.dias[0].fecha, ultimo = d.dias[4].fecha;
  const titulo = `${MESES[Number(primero.slice(5, 7)) - 1]} ${primero.slice(0, 4)} · semana ${dd(primero)}–${dd(ultimo)}`;
  const esActual = d.semana <= d.hoy && d.hoy < sumarDias(d.semana, 7);
  const libres = d.dias.reduce((a, x) => a + x.slots.filter((s) => s.estado === "libre").length, 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Solicitar reunión</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {d.asesor ? `Horarios libres según el calendario de tu asesor, ${d.asesor}` : "Aún no tienes un asesor asignado"} · reuniones de 30 min
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
        <section className="bg-white rounded-xl border p-4 md:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-heading font-semibold text-navy text-[15px]">{titulo}</h2>
            <div className="flex gap-2">
              <button type="button" aria-label="Semana anterior" disabled={esActual} onClick={() => { setSel(null); setSemana(sumarDias(d.semana, -7)); }}
                className="w-8 h-8 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40">‹</button>
              <button type="button" aria-label="Semana siguiente" onClick={() => { setSel(null); setSemana(sumarDias(d.semana, 7)); }}
                className="w-8 h-8 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50">›</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-separate border-spacing-1 text-[13px]">
              <thead>
                <tr>
                  <th className="w-14" />
                  {d.dias.map((x, i) => (
                    <th key={x.fecha} className={`py-1.5 font-medium ${x.fecha === d.hoy ? "text-brand" : "text-slate-600"}`}>{DIA[i]} {dd(x.fecha)}{x.feriado && <span className="block text-[11px] font-normal text-slate-400">Feriado</span>}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.dias[0].slots.map((_, r) => (
                  <tr key={r}>
                    <td className="text-xs text-slate-400 align-top pt-2">{d.dias[0].slots[r].hora}</td>
                    {d.dias.map((x) => {
                      const s = x.slots[r];
                      const activo = sel?.fecha === x.fecha && sel.hora === s.hora;
                      if (s.estado === "libre")
                        return (
                          <td key={x.fecha}>
                            <button type="button" onClick={() => setSel({ fecha: x.fecha, hora: s.hora })} aria-pressed={activo}
                              className={`w-full h-10 rounded-md border font-semibold transition ${activo ? "bg-brand border-brand text-white" : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:border-emerald-400"}`}>
                              {s.hora}{activo ? " ✓" : ""}
                            </button>
                          </td>
                        );
                      return (
                        <td key={x.fecha}>
                          {s.estado === "ocupado" ? (
                            <div className="w-full h-10 rounded-md bg-slate-100 text-slate-400 grid place-items-center">Ocupado</div>
                          ) : <div className="w-full h-10" />}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {libres === 0 && <p className="text-sm text-slate-500 mt-3">No quedan horarios libres esta semana: revisa la siguiente.</p>}
        </section>

        <aside className="space-y-4">
          <form onSubmit={solicitar} className="bg-white rounded-xl border p-5 space-y-3">
            <h2 className="font-heading font-semibold text-navy">Confirmar reunión</h2>
            {d.unidades.length > 0 && (
              <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Departamento o propiedad</span>
                <select className={`${field} pill-select !w-full pr-9`} value={unidadId} onChange={(e) => setUnidadId(e.target.value)}>
                  {d.unidades.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
                  <option value="">Ninguna en particular</option>
                </select></label>
            )}
            <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Motivo</span>
              <select className={`${field} pill-select !w-full pr-9`} value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                {d.motivos.map((m) => <option key={m}>{m}</option>)}
              </select></label>
            <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Fecha y hora</span>
              <div className={`${field} flex items-center ${sel ? "" : "text-slate-400"}`}>
                {sel ? `${DIA_LARGO[d.dias.findIndex((x) => x.fecha === sel.fecha)]} ${fechaCl(sel.fecha)} · ${sel.hora} a ${fin(sel.hora)}` : "Elige un horario en el calendario"}
              </div></label>
            <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Comentario (opcional)</span>
              <textarea rows={2} maxLength={500} className={`${field} h-auto py-2`} value={nota} onChange={(e) => setNota(e.target.value)} /></label>
            <p className="text-[13px] text-brand bg-brand/5 rounded-lg px-3 py-2.5">Recibirás el link de la videollamada por correo. Avisaremos también a tu asesor.</p>
            {msg && <p className={`text-xs rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
            <button disabled={!sel || busy || !d.asesor} className="btn-brand w-full h-11 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">
              {busy ? "Enviando…" : "Solicitar reunión"}
            </button>
          </form>

          {d.proximas.length > 0 && (
            <section className="bg-white rounded-xl border p-5">
              <h2 className="font-heading font-semibold text-navy mb-2">Mis próximas reuniones</h2>
              <ul className="divide-y divide-slate-100">
                {d.proximas.map((p) => (
                  <li key={p.id} className="py-2">
                    <span className="block text-sm font-semibold text-navy">{p.motivo}</span>
                    <span className="block text-xs text-slate-500">{p.cuando}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
