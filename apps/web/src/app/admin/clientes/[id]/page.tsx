"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { formatRut, normalizeRut } from "@/lib/rut";
import { STAGE_LABEL, daysSince } from "@/lib/pipeline";
import { resumen, type EstadoData } from "@/lib/estado-situacion";
import { usePermissions } from "@/hooks/usePermissions";
import { BUYER_PROFILE_LABELS, RESERVATION_STATUS, SHARED_DOC_CATEGORIES } from "@/lib/catalogs";
import { Alert, Btn, Field, Modal, Pill, api, inputCls } from "@/components/ui/kit";
import { DocumentStatusBadge } from "@/components/ui/Badge";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface ClientDetail {
  id: string;
  user: { id: string; name: string; email: string; rut: string; isActive: boolean; activatedAt?: string | null; activationExpiresAt?: string | null; lastLoginAt?: string | null };
  executive: { id: string; name: string } | null;
  phone: string | null;
  projects: {
    id: string; name: string; type: string; deliveryDate: string | null;
    unitNumber: string | null; hasStorage: boolean; storageNumber: string | null;
    hasParking: boolean; parkingNumber: string | null;
    proyecto: { id: string; name: string; inmobiliaria: { name: string } } | null;
    status: { id: string; name: string; color: string };
    reserva: { id: string; status: keyof typeof RESERVATION_STATUS } | null;
    etapa?: string; etapaDesde?: string | null;
  }[];
  buyerProfile: keyof typeof BUYER_PROFILE_LABELS | null;
  createdAt?: string;
  documents: {
    id: string; title: string; status: string; requestNote: string | null;
    reviewNote: string | null; fileName: string | null; fileUrl: string | null;
    createdAt: string; uploadedAt: string | null; reviewedAt: string | null;
    requestedBy: { name: string }; reviewedBy: { name: string } | null;
    project: { name: string } | null;
    kind: "REQUESTED" | "SHARED";
    category: string | null;
    phase: number | null;
  }[];
}

interface EmailItem {
  id: string;
  to: string;
  subject: string;
  body: string;
  kind: string;
  status: string;
  error: string | null;
  sentByName: string | null;
  sentAt: string;
}

interface Status { id: string; name: string; color: string }
interface EstadoChange { id: string; label: string; oldValue: string | null; newValue: string | null; changedByName: string; changedAt: string }
interface EstadoInfo { data: EstadoData; updatedAt: string; completedAt: string | null; changes: EstadoChange[] }
interface TaskItem { id: string; title: string; status: string; dueAt: string | null; createdAt: string; completedAt: string | null; assignedTo: { name: string } | null; createdBy: { name: string } | null }
type Tab = "historial" | "correos" | "documentos" | "tareas" | "estado";
const dt = (d: string) => new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("historial");
  const [histFilter, setHistFilter] = useState<"" | "correo" | "documento" | "tarea" | "estado">("");
  const [estado, setEstado] = useState<EstadoInfo | null>(null);
  const [tasks, setTasks] = useState<TaskItem[] | null>(null);
  const [emails, setEmails] = useState<EmailItem[] | null>(null);
  const [openEmail, setOpenEmail] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showDocModal, setShowDocModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [reviewDoc, setReviewDoc] = useState<ClientDetail["documents"][0] | null>(null);
  const [activation, setActivation] = useState<{ url?: string; emailStatus?: string; error?: string; sending?: boolean; copied?: boolean }>({});
  const { can } = usePermissions();

  function load() {
    Promise.all([
      fetch(`/api/clients/${id}`).then((r) => r.json()),
      fetch("/api/statuses").then((r) => r.json()),
    ]).then(([c, s]) => {
      setClient(c);
      setStatuses(s);
    }).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [id]);

  // Historial de gestiones: correos, documentos, tareas y cambios del Estado de Situación.
  useEffect(() => {
    api<EmailItem[]>(`/api/clients/${id}/emails`).then(setEmails).catch(() => setEmails([]));
    api<EstadoInfo>(`/api/clients/${id}/estado-situacion`).then(setEstado).catch(() => {});
    api<TaskItem[]>(`/api/tasks?clientId=${id}&estado=todas`).then(setTasks).catch(() => setTasks([]));
  }, [id]);

  async function sendActivation() {
    setActivation({ sending: true });
    try {
      const res = await fetch(`/api/clients/${id}/activacion`, { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setActivation({ error: d.error ?? "No se pudo generar el link" });
      else {
        setActivation({ url: d.url, emailStatus: d.emailStatus });
        load();
      }
    } catch {
      setActivation({ error: "Error de conexión" });
    }
  }

  async function copyActivation() {
    if (!activation.url) return;
    try {
      await navigator.clipboard.writeText(activation.url);
      setActivation((a) => ({ ...a, copied: true }));
    } catch {
      setActivation((a) => ({ ...a, error: "No se pudo copiar: selecciona el link y cópialo a mano" }));
    }
  }

  async function handleDeleteClient() {
    await fetch(`/api/clients/${id}`, { method: "DELETE" });
    router.push("/admin/clientes");
  }

  async function handleReview(docId: string, status: "APPROVED" | "REJECTED", reviewNote: string) {
    await fetch(`/api/documents/${docId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reviewNote }),
    });
    setReviewDoc(null);
    load();
  }

  async function handleProjectStatusChange(projectId: string, statusId: string) {
    await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statusId }),
    });
    load();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!client) return <p className="text-slate-500">Cliente no encontrado.</p>;

  const requested = client.documents.filter((d) => d.kind !== "SHARED");
  const aprobados = requested.filter((d) => d.status === "APPROVED").length;
  const porRevisar = requested.filter((d) => d.status === "UPLOADED").length;
  const observados = requested.filter((d) => d.status === "REJECTED").length;
  const reservadas = client.projects.filter((p) => p.reserva?.status === "RESERVADA").length;
  const initials = client.user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const desde = client.createdAt ? new Date(client.createdAt) : null;
  const tiles: { label: string; value: string; tone?: "alert" | "ok" }[] = [
    { label: "Departamentos", value: `${client.projects.length} en proceso` },
    { label: "Documentos", value: `${aprobados} de ${requested.length} aprobados` },
    { label: "Por revisar", value: `${porRevisar}`, tone: porRevisar > 0 ? "alert" : undefined },
    { label: "Observados", value: `${observados}`, tone: observados > 0 ? "alert" : undefined },
    { label: "Reserva", value: reservadas > 0 ? `${reservadas} reservada${reservadas > 1 ? "s" : ""}` : "Sin reservar", tone: reservadas > 0 ? "ok" : undefined },
  ];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[13px] text-slate-500">
          <Link href="/admin/clientes" className="hover:text-brand">Clientes</Link> / {formatRut(client.user.rut)}
        </p>
        <h1>{client.user.name}</h1>
      </div>

      {/* Ficha del cliente, como en la maqueta */}
      <div className="bg-white rounded-xl border px-5 py-5 flex flex-wrap items-center gap-5">
        <div className="w-12 h-12 rounded-full bg-brand flex items-center justify-center flex-shrink-0">
          <span className="text-white text-sm font-semibold">{initials}</span>
        </div>
        <div className="flex-1 min-w-[260px]">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-heading font-semibold text-navy text-lg">{client.user.name}</p>
            {desde && (
              <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand text-xs font-semibold">
                Cliente desde {String(desde.getMonth() + 1).padStart(2, "0")}-{desde.getFullYear()}
              </span>
            )}
            {!client.user.isActive && <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full font-semibold">Inactivo</span>}
          </div>
          <p className="text-[13px] text-slate-500 mt-0.5">
            RUT {formatRut(client.user.rut)} · {client.user.email}{client.phone ? ` · ${client.phone}` : ""}
          </p>
          <p className="text-[13px] text-slate-500">
            {client.buyerProfile ? BUYER_PROFILE_LABELS[client.buyerProfile] : "Perfil del comprador sin definir"}
            {" · "}Asesor: <span className="text-navy font-medium">{client.executive?.name ?? "sin asignar"}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {can("documents.request") && (
            <button onClick={() => setShowShareModal(true)} className="btn-outline border bg-white h-9 text-[13px] hover:bg-slate-50">
              Compartir promesa / oferta
            </button>
          )}
          {can("reservations.manage") && (
            <Link href={`/admin/reservas/nueva?clientId=${id}`} className="btn-outline inline-flex items-center border bg-white h-9 text-[13px] hover:bg-slate-50">
              Nueva pre-reserva
            </Link>
          )}
          {can("clients.edit") && (
            <button onClick={() => setShowEditModal(true)} className="btn-outline border bg-white h-9 text-[13px] hover:bg-slate-50">
              Editar
            </button>
          )}
          <Link href={`/admin/clientes/${id}/estado-situacion`} className="btn-brand inline-flex items-center h-9">
            Estado de Situación
          </Link>
          {can("clients.delete") && (
            <button
              onClick={() => setShowDeleteModal(true)}
              className="text-[13px] text-red-600 hover:text-red-700 px-2 py-1.5 rounded-lg hover:bg-red-50"
            >
              Eliminar
            </button>
          )}
        </div>
      </div>

      {/* Acceso al portal: link de activación (correo de bienvenida) */}
      {(() => {
        const u = client.user;
        const activado = !!(u.activatedAt || u.lastLoginAt);
        const vigente = u.activationExpiresAt && new Date(u.activationExpiresAt) > new Date();
        // Con el portal ya activado, el acceso se muestra en "Equipo asignado" (columna izquierda).
        if (activado && !activation.url && !activation.error) return null;
        return (
          <div className={`rounded-xl border px-5 py-3.5 flex flex-wrap items-center gap-3 ${activado ? "bg-white" : "bg-[#fdf8e7] border-[#f3d98b]"}`}>
            <div className="flex-1 min-w-[240px] text-[13px]">
              <p className="font-semibold text-navy">
                {activado ? "Portal activado" : vigente ? "Link de activación enviado, aún sin activar" : "El cliente aún no activa su cuenta del portal"}
              </p>
              <p className="text-slate-500">
                {activado
                  ? `Último ingreso: ${u.lastLoginAt ? format(new Date(u.lastLoginAt), "d MMM yyyy HH:mm", { locale: es }) : "—"}. Si olvidó su clave, envíale un link nuevo para crear otra.`
                  : vigente
                    ? `El link vence el ${format(new Date(u.activationExpiresAt!), "d MMM yyyy HH:mm", { locale: es })}.`
                    : "Envíale el correo de bienvenida con su link personal (vence en 72 horas)."}
              </p>
              {activation.url && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input readOnly value={activation.url} onFocus={(e) => e.target.select()} className="flex-1 min-w-[220px] h-8 px-2.5 rounded-md border border-[#cfd6e2] bg-white text-xs text-slate-600" />
                  <button onClick={copyActivation} className="btn-outline border bg-white h-8 text-xs hover:bg-slate-50">
                    {activation.copied ? "Copiado ✓" : "Copiar link"}
                  </button>
                </div>
              )}
              {activation.url && (
                <p className={`mt-1 text-xs ${activation.emailStatus === "SENT" ? "text-emerald-700" : "text-amber-800"}`}>
                  {activation.emailStatus === "SENT"
                    ? `Correo enviado a ${u.email}.`
                    : activation.emailStatus === "NOT_CONFIGURED"
                      ? "El correo de la plataforma no está configurado: copia el link y envíaselo por otro medio."
                      : "No se pudo enviar el correo: copia el link y envíaselo por otro medio."}
                </p>
              )}
              {activation.error && <p className="mt-1 text-xs text-red-600">{activation.error}</p>}
            </div>
            {can("clients.edit") && (
              <button onClick={sendActivation} disabled={activation.sending} className={`${activado ? "btn-outline border bg-white hover:bg-slate-50" : "btn-brand"} h-9 text-[13px] disabled:opacity-60`}>
                {activation.sending ? "Enviando..." : activado ? "Enviar link para nueva clave" : vigente ? "Reenviar link" : "Enviar link de activación"}
              </button>
            )}
          </div>
        );
      })()}

      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="bg-white rounded-xl border px-4 py-3">
            <p className="text-xs text-slate-500">{t.label}</p>
            <p className={`font-heading font-semibold text-[16px] ${t.tone === "alert" ? "text-red-700" : t.tone === "ok" ? "text-emerald-700" : "text-navy"}`}>
              {t.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)] items-start">
        <aside className="space-y-4">
          <section className="bg-white rounded-xl border p-4">
            <header className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-heading font-semibold text-navy">Unidades ({client.projects.length})</h2>
              {can("units.manage") && (
                <button onClick={() => setShowProjectModal(true)} className="btn-outline inline-flex items-center border bg-white h-8 px-3.5 rounded-full text-xs font-semibold text-brand hover:bg-slate-50 whitespace-nowrap">+ Agregar unidad</button>
              )}
            </header>
            {client.projects.length === 0 ? (
              <p className="text-sm text-slate-400">Sin unidades asignadas.</p>
            ) : (
              <div className="space-y-2">
                {client.projects.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 px-3.5 py-3">
                    <Link href={`/admin/projects/${p.id}`} className="block font-semibold text-sm text-navy hover:text-brand">
                      {p.unitNumber ? `${p.type === "Departamento" ? "Depto" : p.type} ${p.unitNumber}` : p.name}
                      {p.proyecto && <span className="font-semibold"> · {p.proyecto.name}</span>}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.proyecto?.inmobiliaria.name ?? p.type}
                      {p.deliveryDate ? ` · entrega ${format(new Date(p.deliveryDate), "MMM yyyy", { locale: es })}` : ""}
                      {p.hasStorage && p.storageNumber ? ` · B${p.storageNumber}` : ""}
                      {p.hasParking && p.parkingNumber ? ` · E${p.parkingNumber}` : ""}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {p.etapa && (
                        <span className="px-2.5 py-0.5 rounded-full bg-brand/10 text-brand text-[11px] font-semibold">
                          {STAGE_LABEL[p.etapa as keyof typeof STAGE_LABEL] ?? p.etapa}
                          {p.etapaDesde ? ` · día ${daysSince(p.etapaDesde)}` : ""}
                        </span>
                      )}
                      <select
                        value={p.status.id}
                        onChange={(e) => handleProjectStatusChange(p.id, e.target.value)}
                        aria-label="Estado de la unidad"
                        className="pill-select h-6 pl-2.5 pr-7 rounded-full border border-slate-200 bg-white text-[11px] text-slate-600"
                        style={{ backgroundPosition: "right 9px center" }}
                      >
                        {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                      {p.reserva && (
                        <Link href={`/admin/reservas/${p.reserva.id}`} title="Ver reserva">
                          <Pill color={RESERVATION_STATUS[p.reserva.status].color}>{RESERVATION_STATUS[p.reserva.status].label}</Pill>
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="bg-white rounded-xl border p-4">
            <header className="flex items-center justify-between mb-2">
              <h2 className="font-heading font-semibold text-navy">Estado de Situación</h2>
              <Link href={`/admin/clientes/${id}/estado-situacion`} className="text-xs font-semibold text-brand hover:underline">Abrir</Link>
            </header>
            {!estado ? (
              <p className="text-sm text-slate-400">Cargando…</p>
            ) : (() => {
              const r = resumen(estado.data ?? {});
              const last = estado.changes[0];
              return (
                <>
                  <p className="text-[13px] text-slate-600">
                    {client.projects.length > 1 ? `Compartido por los ${client.projects.length} departamentos` : "Uno para todas sus operaciones"}
                    {estado.completedAt ? " · enviado" : " · en curso"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {last ? `Editado por ${last.changedByName} el ${dt(last.changedAt)} · ${estado.changes.length} cambio${estado.changes.length === 1 ? "" : "s"}` : "Sin cambios todavía"}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                      Renta ${(r.ingresoTotal / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 2 })} M
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                      Carga {r.cargaSobreIngreso === null ? "—" : `${Math.round(r.cargaSobreIngreso * 100)}%`}
                    </span>
                  </div>
                </>
              );
            })()}
          </section>

          <section className="bg-white rounded-xl border p-4">
            <h2 className="font-heading font-semibold text-navy mb-2">Equipo asignado</h2>
            <p className="text-[13px] text-slate-600">Asesor(a): <span className="font-semibold text-navy">{client.executive?.name ?? "sin asignar"}</span></p>
            {(client.user.activatedAt || client.user.lastLoginAt) && (
              <div className="mt-3 pt-3 border-t border-slate-100">
                <p className="text-[13px] text-slate-600">
                  Portal: <span className="font-semibold text-emerald-700">activo</span>
                  {client.user.lastLoginAt && <span className="text-slate-500"> · último ingreso {dt(client.user.lastLoginAt)}</span>}
                </p>
                {can("clients.edit") && (
                  <button onClick={sendActivation} disabled={activation.sending} className="mt-1 text-xs font-semibold text-brand hover:underline disabled:opacity-60">
                    {activation.sending ? "Enviando…" : "Enviar link para nueva clave"}
                  </button>
                )}
              </div>
            )}
          </section>
        </aside>

        <section className="bg-white rounded-xl border p-4 sm:p-5 min-w-0">
          <nav className="flex gap-5 border-b border-slate-200 mb-4 overflow-x-auto" role="tablist">
            {([
              ["historial", "Historial de gestiones"],
              ["correos", `Correos${emails ? ` (${emails.length})` : ""}`],
              ["documentos", `Documentos (${client.documents.length})`],
              ["tareas", `Tareas${tasks ? ` (${tasks.filter((t) => t.status !== "HECHA").length})` : ""}`],
              ["estado", "Cambios E. de Situación"],
            ] as const).map(([k, l]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`pb-2.5 -mb-px border-b-2 text-sm whitespace-nowrap transition ${tab === k ? "border-brand text-brand font-semibold" : "border-transparent text-slate-500 hover:text-slate-700"}`}
              >
                {l}
              </button>
            ))}
          </nav>
      {tab === "historial" && (() => {
        type Ev = { id: string; at: string; kind: "correo" | "documento" | "tarea" | "estado"; icon: string; color: string; title: string; detail: string };
        const ev: Ev[] = [];
        for (const m of emails ?? []) ev.push({ id: `m${m.id}`, at: m.sentAt, kind: "correo", icon: "✉", color: "#0b55a0", title: `Correo enviado: "${m.subject}"`, detail: `Para ${m.to}${m.sentByName ? ` · ${m.sentByName}` : ""}${m.status !== "SENT" ? " · no salió (sin proveedor)" : ""}` });
        for (const d of client.documents) {
          ev.push({ id: `d${d.id}`, at: d.createdAt, kind: "documento", icon: d.kind === "SHARED" ? "⇪" : "☐", color: "#64748b", title: d.kind === "SHARED" ? `Documento compartido: ${d.title}` : `Documento solicitado: ${d.title}`, detail: `Por ${d.requestedBy.name}${d.requestNote ? ` · "${d.requestNote}"` : ""}` });
          if (d.uploadedAt) ev.push({ id: `du${d.id}`, at: d.uploadedAt, kind: "documento", icon: "↩", color: "#0b55a0", title: `El cliente subió: ${d.title}`, detail: d.fileName ?? "" });
          if (d.reviewedAt) ev.push({ id: `dr${d.id}`, at: d.reviewedAt, kind: "documento", icon: d.status === "APPROVED" ? "✓" : "!", color: d.status === "APPROVED" ? "#16a34a" : "#f59e0b", title: `${d.status === "APPROVED" ? "Aprobado" : "Observado"}: ${d.title}`, detail: `${d.reviewedBy?.name ?? ""}${d.reviewNote ? ` · "${d.reviewNote}"` : ""}` });
        }
        for (const t of tasks ?? []) {
          ev.push({ id: `t${t.id}`, at: t.createdAt, kind: "tarea", icon: "☑", color: "#192d50", title: `Tarea: ${t.title}`, detail: `${t.createdBy?.name ?? ""}${t.assignedTo ? ` → ${t.assignedTo.name}` : ""}${t.dueAt ? ` · vence ${dt(t.dueAt)}` : ""}` });
          if (t.completedAt) ev.push({ id: `tc${t.id}`, at: t.completedAt, kind: "tarea", icon: "✓", color: "#16a34a", title: `Tarea hecha: ${t.title}`, detail: t.assignedTo?.name ?? "" });
        }
        for (const c of estado?.changes ?? []) ev.push({ id: `e${c.id}`, at: c.changedAt, kind: "estado", icon: "⇄", color: "#f59e0b", title: `E. de Situación · ${c.label}: ${c.oldValue ?? "—"} → ${c.newValue ?? "—"}`, detail: c.changedByName });
        const list = ev.filter((e) => !histFilter || e.kind === histFilter).sort((a, b) => b.at.localeCompare(a.at));
        return (
          <div>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {([["", "Todo"], ["correo", "Correos"], ["documento", "Documentos"], ["tarea", "Tareas"], ["estado", "Estado de Situación"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setHistFilter(k)} className={`px-3 h-7 rounded-full text-xs transition ${histFilter === k ? "bg-brand/10 text-brand font-semibold" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{l}</button>
              ))}
            </div>
            {emails === null || tasks === null ? (
              <p className="text-sm text-slate-400 py-6 text-center">Cargando…</p>
            ) : list.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">Sin gestiones registradas.</p>
            ) : (
              <ol className="relative ml-2 border-l-2 border-slate-100 space-y-4">
                {list.slice(0, 60).map((e) => (
                  <li key={e.id} className="pl-5 relative">
                    <span className="absolute -left-[8px] top-0.5 w-3.5 h-3.5 rounded-full bg-white border-[3px]" style={{ borderColor: e.color }} />
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="text-sm font-semibold text-navy"><span className="mr-1 text-slate-400">{e.icon}</span>{e.title}</p>
                      <span className="text-xs text-slate-400 whitespace-nowrap">{dt(e.at)}</span>
                    </div>
                    {e.detail && <p className="text-xs text-slate-500 mt-0.5">{e.detail}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        );
      })()}
      {tab === "documentos" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            {can("documents.request") && <button
              onClick={() => setShowDocModal(true)}
              className="flex items-center gap-2 px-3 py-2 bg-slate-800 text-white text-sm rounded-lg hover:bg-slate-700 transition"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Solicitar documento
            </button>}
          </div>

          {client.documents.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 text-sm">
              Sin documentos solicitados
            </div>
          ) : (
            <div className="space-y-2">
              {client.documents.map((doc) => (
                <div key={doc.id} className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-slate-800 text-sm">
                        {doc.title}
                        {doc.kind === "SHARED" && <span className="ml-2 text-xs font-normal text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">Compartido con el cliente</span>}
                        {doc.phase && <span className="ml-2 text-xs font-normal text-slate-500">{doc.phase === 1 ? "1.ª" : "2.ª"} fase</span>}
                      </p>
                      {doc.kind === "SHARED" && doc.fileUrl && (
                        <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-700 underline">{doc.fileName}</a>
                      )}
                      {doc.requestNote && <p className="text-xs text-slate-400 mt-0.5">{doc.requestNote}</p>}
                      {doc.project && <p className="text-xs text-slate-400">Proyecto: {doc.project.name}</p>}
                      <p className="text-xs text-slate-300 mt-1">Solicitado el {format(new Date(doc.createdAt), "dd MMM yyyy", { locale: es })}</p>
                    </div>
                    {doc.kind !== "SHARED" && <DocumentStatusBadge status={doc.status} />}
                  </div>
                  {doc.kind !== "SHARED" && doc.status === "UPLOADED" && can("documents.review") && (
                    <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
                      {doc.fileUrl && (
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-slate-600 hover:text-slate-800 flex items-center gap-1"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          {doc.fileName}
                        </a>
                      )}
                      <button
                        onClick={() => setReviewDoc(doc)}
                        className="ml-auto text-xs px-3 py-1.5 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition"
                      >
                        Revisar
                      </button>
                    </div>
                  )}
                  {doc.reviewNote && (
                    <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
                      Observación: {doc.reviewNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "correos" && (
        <div className="divide-y divide-slate-100 -mx-1">
          {emails === null ? (
            <p className="text-sm text-slate-400 text-center py-8">Cargando…</p>
          ) : emails.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">Sin correos enviados.</p>
          ) : (
            emails.map((m) => (
              <div key={m.id} className="px-4 py-3">
                <button className="w-full text-left flex items-start justify-between gap-3" onClick={() => setOpenEmail(openEmail === m.id ? null : m.id)}>
                  <div>
                    <p className="text-sm font-medium text-slate-800">{m.subject}</p>
                    <p className="text-xs text-slate-400">
                      Para {m.to} · {new Date(m.sentAt).toLocaleString("es-CL")}{m.sentByName ? ` · ${m.sentByName}` : ""}
                    </p>
                  </div>
                  {m.status !== "SENT" && (
                    <span className={`text-xs px-2 py-0.5 rounded-full ${m.status === "FAILED" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-700"}`}>
                      {m.status === "FAILED" ? "No enviado" : "Sin proveedor de correo"}
                    </span>
                  )}
                </button>
                {openEmail === m.id && (
                  <iframe
                    title={m.subject}
                    sandbox=""
                    srcDoc={m.body}
                    className="w-full h-96 mt-3 border border-slate-100 rounded-lg"
                  />
                )}
              </div>
            ))
          )}
        </div>
      )}
      {tab === "tareas" && (
        <div>
          <div className="flex justify-end mb-3">
            <Link href={`/admin/tareas?cliente=${id}`} className="btn-brand inline-flex items-center h-9 text-[13px]">+ Nueva tarea</Link>
          </div>
          {!tasks || tasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Sin tareas para este cliente.</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-100"><th className="py-2">Tarea</th><th>Responsable</th><th>Vence</th><th>Estado</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2"><Link href={`/admin/tareas?cliente=${id}`} className="text-navy hover:text-brand">{t.title}</Link></td>
                    <td className="text-slate-600">{t.assignedTo?.name ?? "—"}</td>
                    <td className="text-slate-500 whitespace-nowrap">{t.dueAt ? dt(t.dueAt) : "—"}</td>
                    <td><Pill color={t.status === "HECHA" ? "#22c55e" : t.status === "EN_CURSO" ? "#0b55a0" : "#64748b"}>{t.status === "HECHA" ? "Hecha" : t.status === "EN_CURSO" ? "En curso" : "Pendiente"}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "estado" && (
        <div>
          {!estado || estado.changes.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Sin cambios en el Estado de Situación.</p>
          ) : (
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-500 border-b border-slate-100"><th className="py-2 pr-3">Fecha</th><th className="pr-3">Quién</th><th className="pr-3">Campo</th><th className="pr-3">Antes</th><th>Ahora</th></tr></thead>
              <tbody className="divide-y divide-slate-50">
                {estado.changes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 pr-3 whitespace-nowrap text-slate-500">{dt(c.changedAt)}</td>
                    <td className="pr-3">{c.changedByName}</td>
                    <td className="pr-3 text-slate-700">{c.label}</td>
                    <td className="pr-3 text-slate-400 line-through">{c.oldValue ?? "—"}</td>
                    <td className="text-slate-800">{c.newValue ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
        </section>
      </div>

      {showShareModal && (
        <ShareDocModal
          clientId={id}
          projects={client.projects}
          onClose={() => setShowShareModal(false)}
          onDone={() => { setShowShareModal(false); load(); }}
        />
      )}

      {showProjectModal && (
        <NewProjectModal
          clientId={id}
          statuses={statuses}
          onClose={() => setShowProjectModal(false)}
          onCreated={() => { setShowProjectModal(false); load(); }}
        />
      )}

      {showDocModal && (
        <NewDocModal
          clientId={id}
          projects={client.projects}
          onClose={() => setShowDocModal(false)}
          onCreated={() => { setShowDocModal(false); load(); }}
        />
      )}

      {reviewDoc && (
        <ReviewModal
          doc={reviewDoc}
          onClose={() => setReviewDoc(null)}
          onReview={handleReview}
        />
      )}

      {showEditModal && (
        <EditClientModal
          client={client}
          onClose={() => setShowEditModal(false)}
          onUpdated={() => { setShowEditModal(false); load(); }}
        />
      )}

      {showDeleteModal && (
        <DeleteClientModal
          rut={client.user.rut}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleDeleteClient}
        />
      )}
    </div>
  );
}

function EditClientModal({
  client,
  onClose,
  onUpdated,
}: {
  client: ClientDetail;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [form, setForm] = useState({
    name: client.user.name,
    email: client.user.email,
    phone: client.phone ?? "",
    rut: formatRut(client.user.rut),
    executiveId: client.executive?.id ?? "",
    buyerProfile: client.buyerProfile ?? "",
  });
  const [executives, setExecutives] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/executives")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setExecutives(data); })
      .catch(() => {});
  }, []);

  function handleRutChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9kK]/g, "");
    if (raw.length <= 9) {
      setForm((f) => ({ ...f, rut: raw.length > 1 ? formatRut(raw) : raw }));
    }
  }


  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone || null,
          rut: form.rut,
          executiveId: form.executiveId || null,
          buyerProfile: form.buyerProfile || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      onUpdated();
    } catch { setError("Error de conexión"); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Editar cliente</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre completo</label>
            <input type="text" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono (opcional)</label>
            <input type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">RUT</label>
            <input type="text" placeholder="12.345.678-9" value={form.rut} onChange={handleRutChange} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Perfil del comprador</label>
            <select value={form.buyerProfile} onChange={(e) => setForm((f) => ({ ...f, buyerProfile: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white">
              <option value="">Sin definir</option>
              {Object.entries(BUYER_PROFILE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          {executives.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Asesor asignado</label>
              <select value={form.executiveId} onChange={(e) => setForm((f) => ({ ...f, executiveId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white">
                <option value="">Sin asignar</option>
                {executives.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
            </div>
          )}
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-60">{loading ? "Guardando..." : "Guardar cambios"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewProjectModal({
  clientId, statuses, onClose, onCreated,
}: {
  clientId: string;
  statuses: Status[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    name: "", type: "Departamento", statusId: statuses[0]?.id ?? "",
    deliveryDate: "", notes: "",
    proyectoId: "", unitNumber: "",
    hasStorage: false, storageNumber: "",
    hasParking: false, parkingNumber: "",
  });
  const [proyectos, setProyectos] = useState<{ id: string; name: string; type: string; inmobiliaria: { name: string } }[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/proyectos")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setProyectos(data); })
      .catch(() => {});
  }, []);

  const isDepartamento = form.type === "Departamento";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.proyectoId ? "" : form.name,
          type: form.type,
          clientId,
          statusId: form.statusId,
          proyectoId: form.proyectoId || null,
          unitNumber: form.unitNumber || null,
          hasStorage: form.hasStorage,
          storageNumber: form.hasStorage ? (form.storageNumber || null) : null,
          hasParking: form.hasParking,
          parkingNumber: form.hasParking ? (form.parkingNumber || null) : null,
          deliveryDate: form.deliveryDate || null,
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      onCreated();
    } catch { setError("Error de conexión"); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Agregar unidad</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Proyecto (Inmobiliaria)</label>
            {proyectos.length === 0 ? (
              <p className="text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                No hay proyectos registrados.{" "}
                <a href="/admin/inmobiliarias" className="text-slate-600 underline hover:text-slate-800">
                  Crear en Inmobiliarias
                </a>
              </p>
            ) : (
              <select value={form.proyectoId} onChange={(e) => setForm((f) => ({ ...f, proyectoId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white">
                <option value="">Sin proyecto asignado</option>
                {proyectos.map((p) => (
                  <option key={p.id} value={p.id}>{p.inmobiliaria.name} · {p.name}</option>
                ))}
              </select>
            )}
          </div>
          {!form.proyectoId && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
              <input type="text" placeholder="Edificio Los Pinos" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required={!form.proyectoId} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
            <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value, hasStorage: false, hasParking: false }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white">
              {["Departamento", "Casa", "Oficina", "Local Comercial", "Otro"].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Número de {isDepartamento ? "departamento" : "unidad"}</label>
            <input type="text" placeholder={isDepartamento ? "302" : "Casa B"} value={form.unitNumber} onChange={(e) => setForm((f) => ({ ...f, unitNumber: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          {isDepartamento && (
            <div className="border border-slate-200 rounded-lg p-3 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.hasStorage} onChange={(e) => setForm((f) => ({ ...f, hasStorage: e.target.checked }))} className="w-4 h-4 rounded accent-slate-700" />
                <span className="text-sm font-medium text-slate-700">Incluye bodega</span>
              </label>
              {form.hasStorage && (
                <input type="text" placeholder="Número de bodega" value={form.storageNumber} onChange={(e) => setForm((f) => ({ ...f, storageNumber: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              )}
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.hasParking} onChange={(e) => setForm((f) => ({ ...f, hasParking: e.target.checked }))} className="w-4 h-4 rounded accent-slate-700" />
                <span className="text-sm font-medium text-slate-700">Incluye estacionamiento</span>
              </label>
              {form.hasParking && (
                <input type="text" placeholder="Número de estacionamiento" value={form.parkingNumber} onChange={(e) => setForm((f) => ({ ...f, parkingNumber: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              )}
            </div>
          )}
          {!form.proyectoId && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Estado inicial</label>
                <select value={form.statusId} onChange={(e) => setForm((f) => ({ ...f, statusId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white">
                  {statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Fecha estimada de entrega</label>
                <input type="date" value={form.deliveryDate} onChange={(e) => setForm((f) => ({ ...f, deliveryDate: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
            </>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notas internas</label>
            <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none" />
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-60">{loading ? "Guardando..." : "Agregar unidad"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewDocModal({
  clientId, projects, onClose, onCreated,
}: {
  clientId: string;
  projects: { id: string; name: string }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ title: "", projectId: "", requestNote: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, clientId, projectId: form.projectId || null }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      onCreated();
    } catch { setError("Error de conexión"); }
    finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Solicitar documento</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Documento requerido</label>
            <input type="text" placeholder="Cédula de identidad, Escritura, etc." value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          {projects.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Proyecto relacionado (opcional)</label>
              <select value={form.projectId} onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white">
                <option value="">Sin proyecto específico</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Instrucciones (opcional)</label>
            <textarea value={form.requestNote} onChange={(e) => setForm((f) => ({ ...f, requestNote: e.target.value }))} rows={2} placeholder="Indicaciones para el cliente..." className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none" />
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-60">{loading ? "Solicitando..." : "Solicitar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReviewModal({
  doc, onClose, onReview,
}: {
  doc: { id: string; title: string; fileUrl: string | null; fileName: string | null };
  onClose: () => void;
  onReview: (id: string, status: "APPROVED" | "REJECTED", note: string) => void;
}) {
  const [reviewNote, setReviewNote] = useState("");
  const [loading, setLoading] = useState(false);

  async function handle(status: "APPROVED" | "REJECTED") {
    setLoading(true);
    await onReview(doc.id, status, reviewNote);
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Revisar documento</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="px-5 py-4 space-y-3">
          <p className="text-sm font-medium text-slate-700">{doc.title}</p>
          {doc.fileUrl && (
            <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-800 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
              Ver archivo: {doc.fileName}
            </a>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Comentario (opcional)</label>
            <textarea value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={2} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none" />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={() => handle("REJECTED")} disabled={loading} className="flex-1 py-2 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50 disabled:opacity-60">Rechazar</button>
            <button onClick={() => handle("APPROVED")} disabled={loading} className="flex-1 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-60">Aprobar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeleteClientModal({
  rut,
  onClose,
  onConfirm,
}: {
  rut: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const expected = normalizeRut(rut);
  const match = normalizeRut(input.replace(/[^0-9kK]/g, "")) === expected;

  async function handleConfirm() {
    setLoading(true);
    await onConfirm();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl border border-slate-200 shadow-lg w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Eliminar cliente</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2.5">
            <p className="text-sm text-red-700 font-medium">Esta acción es irreversible.</p>
            <p className="text-xs text-red-500 mt-0.5">Se eliminarán todos los proyectos, documentos y datos del cliente.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Ingresa el RUT del cliente para confirmar
            </label>
            <input
              type="text"
              placeholder={formatRut(rut)}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-300"
              autoFocus
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50">
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={!match || loading}
              className="flex-1 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 disabled:opacity-40 transition"
            >
              {loading ? "Eliminando..." : "Eliminar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShareDocModal({ clientId, projects, onClose, onDone }: {
  clientId: string;
  projects: ClientDetail["projects"];
  onClose: () => void;
  onDone: () => void;
}) {
  const [category, setCategory] = useState("PROMESA");
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setError("Adjunta el archivo"); return; }
    setSaving(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("category", category);
    fd.append("title", title);
    if (projectId) fd.append("projectId", projectId);
    try {
      await api(`/api/clients/${clientId}/shared-documents`, { method: "POST", body: fd });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Compartir un documento con el cliente" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-xs text-slate-500">El cliente lo verá en &quot;Documentos de tu compra&quot; de su portal.</p>
        <Field label="Tipo">
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(SHARED_DOC_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Título (opcional)"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={SHARED_DOC_CATEGORIES[category as keyof typeof SHARED_DOC_CATEGORIES]} /></Field>
        {projects.length > 0 && (
          <Field label="Unidad">
            <select className={inputCls} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">General</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.proyecto?.name ?? p.name}{p.unitNumber ? ` ${p.unitNumber}` : ""}</option>)}
            </select>
          </Field>
        )}
        <Field label="Archivo (PDF o imagen, hasta 15 MB)">
          <input type="file" accept=".pdf,image/*" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn type="submit" disabled={saving}>{saving ? "Subiendo..." : "Compartir"}</Btn>
        </div>
      </form>
    </Modal>
  );
}
