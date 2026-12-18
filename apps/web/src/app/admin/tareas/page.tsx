"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { REMINDER_OPTIONS, reminderLabel, TASK_STATUS, type TaskStatusKey } from "@/lib/pipeline";

interface Task {
  id: string;
  title: string;
  note: string | null;
  dueAt: string;
  remindMinutes: number | null;
  notifyEmail: boolean;
  notifyPlatform: boolean;
  status: TaskStatusKey;
  assignedTo: { id: string; name: string };
  client: { id: string; user: { name: string } } | null;
  unidad: { id: string; name: string; unitNumber: string | null; type: string } | null;
}
interface Opciones {
  me: string;
  verEquipo: boolean;
  clients: { id: string; name: string; unidades: { id: string; name: string; unitNumber: string | null; type: string }[] }[];
  users: { id: string; name: string; perfil: string }[];
}

const TZ = "America/Santiago";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

function venceLabel(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const fecha = d.toLocaleDateString("es-CL", { timeZone: TZ, day: "2-digit", month: "2-digit", ...(sameYear ? {} : { year: "numeric" }) });
  const hora = d.toLocaleTimeString("es-CL", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return hora === "23:59" ? fecha : `${fecha} ${hora}`;
}

/** Estado que se muestra: "Vencida" y "Hoy" se calculan a partir de la fecha. */
function badge(t: Task) {
  if (t.status === "HECHA") return { label: "Hecha", cls: "bg-green-50 text-green-700" };
  const now = new Date();
  if (new Date(t.dueAt) < now) return { label: "Vencida", cls: "bg-red-50 text-red-600" };
  if (dayKey(new Date(t.dueAt)) === dayKey(now)) return { label: "Hoy", cls: "bg-amber-50 text-amber-700" };
  if (t.status === "EN_CURSO") return { label: "En curso", cls: "bg-blue-50 text-blue-700" };
  return { label: "Pendiente", cls: "bg-slate-100 text-slate-600" };
}

function unidadLabel(u: { name: string; unitNumber: string | null; type: string } | null) {
  if (!u) return "";
  return u.unitNumber ? `${u.type === "Casa" ? "Casa" : "Depto"} ${u.unitNumber}` : u.name;
}

/** Valor para <input type="datetime-local"> en hora local del navegador. */
function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function TareasPage() {
  return (
    <Suspense>
      <Tareas />
    </Suspense>
  );
}

function Tareas() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [opc, setOpc] = useState<Opciones | null>(null);
  const [loading, setLoading] = useState(true);
  const [asignada, setAsignada] = useState("todas");
  const [estado, setEstado] = useState("abiertas");
  const [vence, setVence] = useState("todas");
  // ?cliente=ID desde la ficha del cliente: filtra y deja el cliente elegido en el formulario.
  const searchParams = useSearchParams();
  const [cliente, setCliente] = useState(() => searchParams.get("cliente") ?? "");
  const [editing, setEditing] = useState<Task | null>(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (estado) qs.set("estado", estado);
    if (cliente) qs.set("clientId", cliente);
    fetch(`/api/tasks?${qs}`)
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setTasks(d))
      .finally(() => setLoading(false));
  }, [estado, cliente]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { fetch("/api/tasks/opciones").then((r) => r.json()).then((d) => d?.users && setOpc(d)); }, []);

  const visibles = useMemo(() => {
    const now = new Date();
    const finSemana = new Date(now); finSemana.setDate(now.getDate() + 7);
    return tasks.filter((t) => {
      if (asignada === "mias" && t.assignedTo.id !== opc?.me) return false;
      if (asignada !== "todas" && asignada !== "mias" && t.assignedTo.id !== asignada) return false;
      const d = new Date(t.dueAt);
      if (vence === "vencidas") return d < now && t.status !== "HECHA";
      if (vence === "hoy") return dayKey(d) === dayKey(now);
      if (vence === "semana") return d <= finSemana;
      return true;
    });
  }, [tasks, asignada, vence, opc?.me]);

  const abiertas = tasks.filter((t) => t.status !== "HECHA");
  const vencidas = abiertas.filter((t) => new Date(t.dueAt) < new Date()).length;
  const hoy = abiertas.filter((t) => new Date(t.dueAt) >= new Date() && dayKey(new Date(t.dueAt)) === dayKey(new Date())).length;

  async function patch(id: string, data: Record<string, unknown>) {
    const res = await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (res.ok) load();
  }

  const select = "pill-select font-medium h-9 pl-4 pr-9 rounded-full border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";

  return (
    <div className="space-y-5">
      <div>
        <h1>Gestor de tareas</h1>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={asignada} onChange={(e) => setAsignada(e.target.value)} className={select} aria-label="Asignada a">
          <option value="todas">Asignada a: todos</option>
          <option value="mias">Asignada a: mí</option>
          {opc?.verEquipo && opc.users.filter((u) => u.id !== opc.me).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={select} aria-label="Estado">
          <option value="abiertas">Estado: abiertas</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="EN_CURSO">En curso</option>
          <option value="HECHA">Hechas</option>
          <option value="">Todas</option>
        </select>
        <select value={vence} onChange={(e) => setVence(e.target.value)} className={select} aria-label="Vence">
          <option value="todas">Vence: cualquier fecha</option>
          <option value="vencidas">Vencidas</option>
          <option value="hoy">Vencen hoy</option>
          <option value="semana">Esta semana</option>
        </select>
        <select value={cliente} onChange={(e) => setCliente(e.target.value)} className={`${select} max-w-[220px]`} aria-label="Cliente">
          <option value="">Cliente: todos</option>
          {opc?.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex-1" />
        {vencidas > 0 && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-50 text-red-600">{vencidas} vencida{vencidas > 1 ? "s" : ""}</span>}
        {hoy > 0 && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">{hoy} vence{hoy > 1 ? "n" : ""} hoy</span>}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px] items-start">
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-32"><div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" /></div>
          ) : visibles.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-600">No hay tareas con estos filtros</p>
              <p className="text-xs text-slate-400 mt-1">Crea una con el formulario; quien la reciba verá el aviso en la campana y, si lo eliges, por correo.</p>
            </div>
          ) : (
            <table className="w-full text-sm [&_td]:px-3 [&_th]:px-3">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Tarea</th>
                  <th className="px-4 py-3 font-medium">Cliente · unidad</th>
                  <th className="px-4 py-3 font-medium">Asignada a</th>
                  <th className="px-4 py-3 font-medium">Vence</th>
                  <th className="px-4 py-3 font-medium">Recordatorio</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibles.map((t) => {
                  const b = badge(t);
                  const done = t.status === "HECHA";
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5 min-w-[150px]">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => patch(t.id, { status: done ? "PENDIENTE" : "HECHA" })}
                            className="mt-0.5 w-4 h-4 accent-[#0B55A0] flex-shrink-0"
                            aria-label={done ? "Marcar como pendiente" : "Marcar como hecha"}
                          />
                          <button onClick={() => setEditing(t)} className={`text-left font-semibold ${done ? "text-slate-400 line-through" : "text-[#192d50]"} hover:text-brand`}>
                            {t.title}
                            {t.note && <span className="block text-xs font-normal text-slate-400 line-clamp-1 no-underline">{t.note}</span>}
                          </button>
                          {t.title.startsWith("Reunión con") && (
                            <Link href={`/admin/reuniones/${t.id}`} className="ml-1 mt-0.5 px-2.5 py-0.5 rounded-full border border-brand/30 text-brand text-[11px] font-semibold whitespace-nowrap hover:bg-brand/5">
                              {done ? "Ver resumen" : "Registrar resumen"}
                            </Link>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {t.client ? (
                          <Link href={`/admin/clientes/${t.client.id}`} className="hover:text-brand block min-w-[120px]">
                            <span className="block leading-snug">{t.client.user.name}</span>
                            {t.unidad && <span className="block text-xs text-slate-400">{unidadLabel(t.unidad)}</span>}
                          </Link>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600 min-w-[96px]">{t.assignedTo.name}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{venceLabel(t.dueAt)}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap" title={t.notifyEmail ? "Aviso por correo y en la plataforma" : "Aviso en la plataforma"}>
                        {t.remindMinutes === null ? "—" : (
                          <>🔔 {reminderLabel(t.remindMinutes)}{t.notifyEmail && " ✉"}</>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {done ? (
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${b.cls}`}>{b.label}</span>
                        ) : (
                          <select
                            value={t.status}
                            onChange={(e) => patch(t.id, { status: e.target.value })}
                            className={`text-xs font-semibold px-2 py-1 rounded-full border-0 cursor-pointer ${b.cls}`}
                            title={b.label}
                            aria-label="Estado de la tarea"
                          >
                            <option value="PENDIENTE">{b.label === "Vencida" || b.label === "Hoy" ? b.label : TASK_STATUS.PENDIENTE.label}</option>
                            <option value="EN_CURSO">{TASK_STATUS.EN_CURSO.label}</option>
                            <option value="HECHA">{TASK_STATUS.HECHA.label}</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <p className="px-4 py-3 text-xs text-slate-400 border-t border-slate-100">
            También puedes crear tareas desde la ficha del cliente. Quien recibe una tarea ve el aviso en la campana y, si se eligió, por correo.
          </p>
        </section>

        <TaskForm key={(editing?.id ?? "nueva") + (opc ? "" : "-cargando") + cliente} opc={opc} task={editing} presetClientId={cliente || undefined} onDone={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
      </div>
    </div>
  );
}

function TaskForm({
  opc, task, onDone, onCancel, presetClientId,
}: {
  opc: Opciones | null;
  task: Task | null;
  onDone: () => void;
  onCancel?: () => void;
  presetClientId?: string;
}) {
  const defaultDue = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(13, 0, 0, 0); return toLocalInput(d); };
  const [f, setF] = useState(() => ({
    title: task?.title ?? "",
    target: task ? (task.unidad ? `u:${task.unidad.id}` : task.client ? `c:${task.client.id}` : "") : presetClientId ? `c:${presetClientId}` : "",
    assignedToId: task?.assignedTo.id ?? "",
    dueAt: task ? toLocalInput(new Date(task.dueAt)) : defaultDue(),
    remind: task ? (task.remindMinutes === null ? "" : String(task.remindMinutes)) : String(24 * 60),
    notifyEmail: task?.notifyEmail ?? true,
    notifyPlatform: task?.notifyPlatform ?? true,
    note: task?.note ?? "",
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const assignee = f.assignedToId || opc?.me || "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSaving(true);
    const [kind, id] = f.target.split(":");
    const body = {
      title: f.title,
      note: f.note,
      dueAt: new Date(f.dueAt).toISOString(),
      remindMinutes: f.remind === "" ? null : Number(f.remind),
      notifyEmail: f.notifyEmail,
      notifyPlatform: f.notifyPlatform,
      assignedToId: assignee,
      ...(task ? {} : { clientId: kind === "c" ? id : undefined, unidadId: kind === "u" ? id : undefined }),
    };
    try {
      const res = await fetch(task ? `/api/tasks/${task.id}` : "/api/tasks", {
        method: task ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const out = await res.json();
      if (!res.ok) { setError(out.error ?? "No se pudo guardar"); return; }
      if (!task) setF((s) => ({ ...s, title: "", note: "" }));
      onDone();
    } catch { setError("Error de conexión"); } finally { setSaving(false); }
  }

  async function remove() {
    if (!task) return;
    const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
    if (res.ok) onDone();
  }

  const input = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand";
  const label = "block text-xs font-medium text-slate-600 mb-1";

  return (
    <form onSubmit={submit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 xl:sticky xl:top-0">
      <h2 className="text-base font-semibold text-[#192d50]">{task ? "Editar tarea" : "Nueva tarea"}</h2>
      <div>
        <label className={label}>Tarea</label>
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={200} placeholder="Ej.: Pedir liquidación de noviembre" className={input} />
      </div>
      {!task && (
        <div>
          <label className={label}>Cliente y unidad</label>
          <select value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} className={input}>
            <option value="">Sin cliente</option>
            {opc?.clients.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={`c:${c.id}`}>{c.name} (sin unidad)</option>
                {c.unidades.map((u) => <option key={u.id} value={`u:${u.id}`}>{c.name} · {unidadLabel(u)}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={label}>Asignar a</label>
        <select value={assignee} onChange={(e) => setF({ ...f, assignedToId: e.target.value })} className={input} disabled={!opc?.verEquipo}>
          {opc?.users.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.perfil}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label}>Fecha límite</label>
          <input type="datetime-local" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} required className={input} />
        </div>
        <div>
          <label className={label}>Recordatorio</label>
          <select value={f.remind} onChange={(e) => setF({ ...f, remind: e.target.value })} className={input}>
            {REMINDER_OPTIONS.map((o) => <option key={o.label} value={o.value === null ? "" : String(o.value)}>{o.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <span className={label}>Avisar por</span>
        <div className="flex gap-2">
          {([["notifyEmail", "Correo"], ["notifyPlatform", "Plataforma"]] as const).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setF({ ...f, [k]: !f[k] })}
              aria-pressed={f[k]}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${f[k] ? "bg-brand/10 text-brand" : "bg-slate-100 text-slate-400 line-through"}`}
            >
              {f[k] ? "✓ " : ""}{l}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className={label}>Nota</label>
        <textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} rows={2} maxLength={2000} className={`${input} h-auto py-2 resize-y`} />
      </div>
      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      <button type="submit" disabled={saving} className="btn-brand w-full h-11 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60">
        {saving ? "Guardando…" : task ? "Guardar cambios" : "Crear tarea"}
      </button>
      {task && (
        <div className="flex justify-between text-xs">
          <button type="button" onClick={onCancel} className="text-slate-500 hover:text-slate-700">Cancelar</button>
          <button type="button" onClick={remove} className="text-red-500 hover:text-red-700">Eliminar tarea</button>
        </div>
      )}
    </form>
  );
}
