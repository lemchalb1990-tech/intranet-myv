"use client";

import { useEffect, useState } from "react";
import { Alert, LinkBtn, PageHeader, Pill, Spinner, api, inputCls } from "@/components/ui/kit";
import { RESERVATION_STATUS, fmtCLP, fmtDate, fmtUF } from "@/lib/catalogs";

interface Venta {
  id: string;
  tipoVenta: string | null;
  medioLlegada: string | null;
  campana: string | null;
  clienteOtorgadoMyv: boolean;
  precioTotalUF: number | null;
  precioListaUF: number | null;
  fechaSolicitudReserva: string | null;
  ejecutivo: { name: string } | null;
  unidad: {
    id: string;
    name: string;
    unitNumber: string | null;
    precioListaUF: number | null;
    proyecto: { name: string; inmobiliaria: { name: string } } | null;
    reserva: { id: string; status: keyof typeof RESERVATION_STATUS; montoReservaCLP: number | null; fechaReservaInmobiliaria: string | null } | null;
    client: { id: string; user: { name: string; rut: string | null } };
  };
}

export default function VentasPage() {
  const [rows, setRows] = useState<Venta[] | null>(null);
  const [year, setYear] = useState("");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Venta[]>(`/api/ventas${year ? `?year=${year}` : ""}`).then(setRows).catch((e) => setError(e.message));
  }, [year]);

  const filtered = (rows ?? []).filter((v) => {
    if (!q) return true;
    const t = `${v.unidad.client.user.name} ${v.unidad.client.user.rut} ${v.unidad.proyecto?.name} ${v.ejecutivo?.name}`.toLowerCase();
    return t.includes(q.toLowerCase());
  });
  const years = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - i));

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Relación de ventas"
        subtitle="Cada pre-reserva crea su fila con los campos del formato de MYV. El Excel incluye todas las columnas."
        actions={<LinkBtn href={`/api/ventas?format=csv${year ? `&year=${year}` : ""}`} variant="primary">Exportar a Excel</LinkBtn>}
      />
      <div className="flex flex-wrap gap-2">
        <select className={`${inputCls} w-auto`} value={year} onChange={(e) => setYear(e.target.value)} aria-label="Año">
          <option value="">Todos los años</option>
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
        <input className={`${inputCls} max-w-xs`} placeholder="Buscar cliente, RUT, proyecto o ejecutivo" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        {!rows ? <Spinner /> : filtered.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-10">Sin ventas registradas.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                <th className="px-3 py-3">N°</th>
                <th className="px-3 py-3">Solicitud</th>
                <th className="px-3 py-3">Cliente</th>
                <th className="px-3 py-3">Proyecto / unidad</th>
                <th className="px-3 py-3">Ejecutivo</th>
                <th className="px-3 py-3">Origen</th>
                <th className="px-3 py-3">Precio</th>
                <th className="px-3 py-3">Reserva</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((v, i) => {
                const r = v.unidad.reserva;
                return (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-400">{i + 1}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(v.fechaSolicitudReserva)}</td>
                    <td className="px-3 py-2">
                      <a href={`/admin/clientes/${v.unidad.client.id}`} className="font-medium text-slate-800 hover:underline">{v.unidad.client.user.name}</a>
                      <p className="text-xs text-slate-400">{v.unidad.client.user.rut}</p>
                    </td>
                    <td className="px-3 py-2">
                      {v.unidad.proyecto?.name ?? v.unidad.name} {v.unidad.unitNumber}
                      <p className="text-xs text-slate-400">{v.unidad.proyecto?.inmobiliaria.name}</p>
                    </td>
                    <td className="px-3 py-2">{v.ejecutivo?.name ?? "—"}</td>
                    <td className="px-3 py-2">
                      {v.medioLlegada ?? "—"}
                      <p className="text-xs text-slate-400">{[v.campana, v.clienteOtorgadoMyv ? "Otorgado por M&V" : ""].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtUF(v.precioTotalUF ?? v.precioListaUF ?? v.unidad.precioListaUF)}</td>
                    <td className="px-3 py-2">
                      {r ? (
                        <a href={`/admin/reservas/${r.id}`} className="block">
                          <Pill color={RESERVATION_STATUS[r.status].color}>{RESERVATION_STATUS[r.status].label}</Pill>
                          <p className="text-xs text-slate-400 mt-0.5">{fmtCLP(r.montoReservaCLP)} · {fmtDate(r.fechaReservaInmobiliaria)}</p>
                        </a>
                      ) : "—"}
                    </td>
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
