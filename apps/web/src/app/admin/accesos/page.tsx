"use client";

import { useEffect, useState } from "react";
import { Alert, PageHeader, Spinner, api, inputCls, Pager, usePaged } from "@/components/ui/kit";
import { ROLE_LABELS, type AnyRole } from "@/lib/permissions";

interface Log {
  id: string;
  action: string;
  email: string | null;
  detail: string | null;
  ip: string | null;
  at: string;
  user: { name: string; email: string; role: AnyRole } | null;
}

const ACTIONS: Record<string, string> = {
  LOGIN: "Ingreso",
  LOGIN_FAILED: "Ingreso fallido",
  LOGOUT: "Salida",
  CONSENT: "Aceptó el uso de datos",
  ACTIVATION: "Activó su cuenta",
  ACTIVATION_LINK: "Envió link de activación",
  PASSWORD_RESET_LINK: "Envió link para nueva clave",
  PIPELINE_MOVE: "Movió operación en el pipeline",
  CREDIT_REQUEST_SENT: "Envió solicitud de crédito",
  CREDIT_REQUEST_UPDATED: "Actualizó solicitud de crédito",
  CREDIT_APPROVED_WHATSAPP: "Avisó aprobación por WhatsApp",
  DELIVERY_SAVED: "Guardó la entrega",
  ENTIDAD_UPDATED: "Editó una entidad financiera",
  MEETING_SUMMARY: "Registró resumen de reunión",
  VERIFICATION_APPROVED: "Aprobó la verificación",
  MEETING_REQUESTED: "Solicitó una reunión",
  PROFILE_UPDATED: "Actualizó su perfil",
  PASSWORD_CHANGED: "Cambió su clave",
  SESSIONS_CLOSED: "Cerró sus sesiones",
  DATA_EXPORT: "Descargó sus datos",
  ESTADO_INVITACION: "Envió invitación pública al Estado de Situación",
  ESTADO_PUBLIC_START: "Inició Estado de Situación (link público)",
  ESTADO_PUBLIC_DUPLICATE: "Intentó iniciar Estado de Situación con RUT ya registrado",
  USER_CREATED: "Creó usuario del equipo",
  USER_UPDATED: "Modificó usuario del equipo",
  USER_DELETED: "Eliminó usuario del equipo",
  VIEW_ESTADO_SITUACION: "Vio un Estado de Situación",
  OPEN_ESTADO_SITUACION_LINK: "Abrió link de Estado de Situación",
  SAVE_ESTADO_SITUACION_LINK: "Guardó Estado de Situación por link",
};

export default function AccesosPage() {
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [error, setError] = useState("");
  const paged = usePaged(logs ?? [], 25);

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams({ ...(q ? { q } : {}), ...(action ? { action } : {}) });
      api<Log[]>(`/api/access-logs?${p}`).then(setLogs).catch((e) => setError(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [q, action]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader title="Registro de accesos" subtitle="Ingresos, consentimientos y consultas de datos personales (últimos 500)." />
      <div className="flex flex-wrap gap-2">
        <input className={`${inputCls} max-w-xs`} placeholder="Buscar usuario, correo o detalle" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputCls} !w-auto max-w-xs`} value={action} onChange={(e) => setAction(e.target.value)} aria-label="Acción">
          <option value="">Todas las acciones</option>
          {Object.entries(ACTIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        {!logs ? <Spinner /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                <th className="px-3 py-3">Fecha</th>
                <th className="px-3 py-3">Usuario</th>
                <th className="px-3 py-3">Acción</th>
                <th className="px-3 py-3">Detalle</th>
                <th className="px-3 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.pageRows.map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-500">{new Date(l.at).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
                  <td className="px-3 py-2">
                    {l.user ? l.user.name : l.email ?? "—"}
                    {l.user && <p className="text-xs text-slate-400">{ROLE_LABELS[l.user.role] ?? l.user.role}</p>}
                  </td>
                  <td className={`px-3 py-2 ${l.action === "LOGIN_FAILED" ? "text-red-600" : ""}`}>{ACTIONS[l.action] ?? l.action}</td>
                  <td className="px-3 py-2 text-slate-500">{l.detail ?? ""}</td>
                  <td className="px-3 py-2 text-xs text-slate-400">{l.ip ?? ""}</td>
                </tr>
              ))}
              {logs.length === 0 && <tr><td colSpan={5} className="text-center text-slate-400 py-8">Sin registros.</td></tr>}
            </tbody>
          </table>
        )}
        {logs && <Pager {...paged} />}
      </div>
    </div>
  );
}
