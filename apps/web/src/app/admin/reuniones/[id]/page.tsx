"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Spinner, api } from "@/components/ui/kit";

interface Reunion {
  id: string; title: string; note: string | null; dueAt: string; status: string; motivo: string; cuando: string; desdePortal: boolean;
  assignedTo: { id: string; name: string };
  client: { id: string; user: { name: string; email: string } } | null;
  unidad: { id: string; name: string; unitNumber: string | null } | null;
}
interface Opciones { users: { id: string; name: string; perfil: string }[] }
interface Fila { titulo: string; responsable: string; vence: string }

const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const field = "w-full px-3 py-2 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";
function enDias(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

export default function ResumenReunion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [r, setR] = useState<Reunion | null>(null);
  const [users, setUsers] = useState<Opciones["users"]>([]);
  const [resumen, setResumen] = useState("");
  const [obs, setObs] = useState("");
  const [filas, setFilas] = useState<Fila[]>([]);
  const [crear, setCrear] = useState(true);
  const [enviar, setEnviar] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Reunion>(`/api/reuniones/${id}`).then((x) => {
      setR(x);
      setFilas([{ titulo: "", responsable: x.assignedTo.id, vence: enDias(2) }]);
    }).catch((e) => setMsg({ ok: false, text: e.message }));
    api<Opciones>("/api/tasks/opciones").then((o) => setUsers(o.users)).catch(() => {});
  }, [id]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const x = await api<{ tareas: number; emailError: string | null }>(`/api/reuniones/${id}`, {
        method: "POST",
        json: { resumen, observaciones: obs, tareas: filas.filter((f) => f.titulo.trim()), crearTareas: crear, enviarCliente: enviar },
      });
      setMsg({ ok: !x.emailError, text: `Resumen guardado${x.tareas ? `, ${x.tareas} tarea(s) creada(s)` : ""}${enviar ? (x.emailError ? `. El correo al cliente falló: ${x.emailError}` : " y enviado al cliente") : ""}.` });
      setR((y) => (y ? { ...y, status: "HECHA" } : y));
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); } finally { setBusy(false); }
  }

  if (!r) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const hecha = r.status === "HECHA";
  const resumenPrevio = r.note?.split("\n\n").filter((p) => p.startsWith("Resumen:") || p.startsWith("Observaciones:")) ?? [];
  const set = (i: number, k: keyof Fila, v: string) => setFilas(filas.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  const clienteNombre = r.client?.user.name ?? "Cliente";

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div>
        <h1>Resumen de reunión</h1>
      </div>

      <header className="bg-white rounded-xl border px-5 py-4 flex flex-wrap items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-brand text-white text-sm font-bold grid place-items-center">{ini(clienteNombre)}</span>
        <div className="min-w-0 mr-auto">
          {r.client ? <Link href={`/admin/clientes/${r.client.id}`} className="font-heading font-semibold text-navy text-[17px] hover:text-brand">{clienteNombre}</Link> : <p className="font-heading font-semibold text-navy text-[17px]">{clienteNombre}</p>}
          <p className="text-[13px] text-slate-500">{r.cuando}{r.desdePortal ? " · solicitada por el cliente desde el portal" : ""} · {r.assignedTo.name}</p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand/10 text-brand">Motivo: {r.motivo}</span>
        {r.unidad && <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{[r.unidad.unitNumber, r.unidad.name].filter(Boolean).join(" · ")}</span>}
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${hecha ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{hecha ? "Realizada" : "Agendada"}</span>
      </header>

      {msg && <p className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}

      <div className="grid gap-4 items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className="bg-white rounded-xl border p-5">
            <h2 className="font-heading font-semibold text-navy text-[15px] mb-2">Resumen de resultados</h2>
            {hecha && resumenPrevio.length > 0 ? (
              <div className="text-sm text-slate-700 whitespace-pre-line bg-slate-50 rounded-lg p-3">{resumenPrevio.join("\n\n")}</div>
            ) : (
              <textarea required rows={6} maxLength={4000} className={field} value={resumen} onChange={(e) => setResumen(e.target.value)}
                placeholder="Qué se revisó, qué se acordó y cuáles son los próximos pasos." />
            )}
          </section>
          {!hecha && (
            <section className="bg-white rounded-xl border p-5">
              <h2 className="font-heading font-semibold text-navy text-[15px] mb-2">Observaciones</h2>
              <textarea rows={3} maxLength={2000} className={field} value={obs} onChange={(e) => setObs(e.target.value)}
                placeholder="Notas internas: preferencias del cliente, antecedentes adicionales… (no se envían al cliente)" />
            </section>
          )}
        </div>

        {!hecha && (
          <div className="space-y-4">
            <section className="bg-white rounded-xl border">
              <div className="flex items-center justify-between px-5 pt-4 pb-2">
                <h2 className="font-heading font-semibold text-navy text-[15px]">Tareas acordadas</h2>
                <button type="button" onClick={() => setFilas([...filas, { titulo: "", responsable: r.assignedTo.id, vence: enDias(2) }])} className="text-sm text-brand hover:underline">+ Agregar</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-slate-500 bg-slate-50"><th className="px-5 py-2 font-medium">Tarea</th><th className="px-2 py-2 font-medium">Responsable</th><th className="px-2 py-2 font-medium">Vence</th><th /></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {filas.map((f, i) => (
                      <tr key={i}>
                        <td className="pl-5 pr-2 py-2"><input className={`${field} h-9 py-0`} value={f.titulo} onChange={(e) => set(i, "titulo", e.target.value)} placeholder="Ej.: subir liquidación de octubre" /></td>
                        <td className="px-2 py-2">
                          <select className={`${field} h-9 py-0 pill-select !w-full pr-8`} value={f.responsable} onChange={(e) => set(i, "responsable", e.target.value)}>
                            <option value="CLIENTE">{clienteNombre.split(" ")[0]} (cliente)</option>
                            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                          </select>
                        </td>
                        <td className="px-2 py-2"><input type="date" className={`${field} h-9 py-0`} value={f.vence} onChange={(e) => set(i, "vence", e.target.value)} /></td>
                        <td className="pr-3"><button type="button" aria-label="Quitar" onClick={() => setFilas(filas.filter((_, j) => j !== i))} className="w-7 h-7 rounded-full text-slate-400 hover:bg-slate-100">×</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-5 py-2.5 text-[11px] text-slate-400">Las tareas del cliente quedan como seguimiento para el asesor y van en el correo como sus compromisos.</p>
            </section>

            <section className="bg-white rounded-xl border p-5 space-y-2.5">
              <h2 className="font-heading font-semibold text-navy text-[15px]">Al guardar</h2>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-[#0b55a0]" checked={crear} onChange={(e) => setCrear(e.target.checked)} /> Crear las {filas.filter((f) => f.titulo.trim()).length} tareas con recordatorio</label>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-[#0b55a0]" checked={enviar} disabled={!r.client} onChange={(e) => setEnviar(e.target.checked)} /> Enviar el resumen al cliente por correo</label>
              <button disabled={busy} className="btn-brand w-full h-11 rounded-full text-sm font-semibold uppercase tracking-wide mt-2 disabled:opacity-60">{busy ? "Guardando…" : "Guardar resumen"}</button>
            </section>
          </div>
        )}
      </div>
    </form>
  );
}
