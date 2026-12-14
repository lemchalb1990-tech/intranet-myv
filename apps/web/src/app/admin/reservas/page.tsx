"use client";

import { useEffect, useState } from "react";
import { Alert, LinkBtn, PageHeader, Pill, Spinner, api } from "@/components/ui/kit";
import { RESERVATION_STATUS, fmtCLP, fmtDate } from "@/lib/catalogs";
import { usePermissions } from "@/hooks/usePermissions";
import { unitLabel, type ReservaFull } from "@/components/reservas/types";

export default function ReservasPage() {
  const { can } = usePermissions();
  const [rows, setRows] = useState<ReservaFull[] | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<ReservaFull[]>(`/api/reservas${status ? `?status=${status}` : ""}`).then(setRows).catch((e) => setError(e.message));
  }, [status]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Pre-reservas y reservas"
        subtitle="El asesor carga la pre-reserva; el operador registra la reserva en la inmobiliaria."
        actions={
          <>
            <LinkBtn href={`/api/reservas?format=csv${status ? `&status=${status}` : ""}`}>Exportar a Excel</LinkBtn>
            {can("reservations.manage") && <LinkBtn href="/admin/reservas/nueva" variant="primary">Nueva pre-reserva</LinkBtn>}
          </>
        }
      />

      <div className="flex flex-wrap gap-1 bg-slate-100 rounded-lg p-1 w-fit">
        {[["", "Todas"], ...Object.entries(RESERVATION_STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setStatus(k)}
            className={`px-3 py-1.5 rounded-md text-sm transition ${status === k ? "bg-white shadow-sm text-slate-800 font-medium" : "text-slate-500 hover:text-slate-700"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {error && <Alert>{error}</Alert>}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        {!rows ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-10">Sin reservas.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Proyecto / unidad</th>
                <th className="px-4 py-3">Asesor</th>
                <th className="px-4 py-3">Pre-reserva</th>
                <th className="px-4 py-3">Monto</th>
                <th className="px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const st = RESERVATION_STATUS[r.status];
                return (
                  <tr key={r.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => (location.href = `/admin/reservas/${r.id}`)}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{r.unidad.client.user.name}</p>
                      <p className="text-xs text-slate-400">{r.unidad.client.user.rut}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{r.unidad.proyecto?.name ?? r.unidad.name}</p>
                      <p className="text-xs text-slate-400">{r.unidad.proyecto?.inmobiliaria.name} · {unitLabel(r.unidad)}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.unidad.venta?.ejecutivo?.name ?? r.unidad.client.executive?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{fmtDate(r.preReservaAt)}</td>
                    <td className="px-4 py-3 text-slate-600">{fmtCLP(r.montoReservaCLP)}</td>
                    <td className="px-4 py-3"><Pill color={st.color}>{st.label}</Pill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
