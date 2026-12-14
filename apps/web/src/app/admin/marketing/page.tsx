"use client";

import { useEffect, useState } from "react";
import { Alert, Card, LinkBtn, PageHeader, Spinner, api, inputCls } from "@/components/ui/kit";
import { fmtDate } from "@/lib/catalogs";

interface Data {
  total: number;
  otorgadosMyv: number;
  porMedio: { label: string; value: number }[];
  porCampana: { label: string; value: number }[];
  rows: {
    id: string;
    cliente: string;
    proyecto: string;
    inmobiliaria: string;
    unidad: string;
    ejecutivo: string;
    medioLlegada: string;
    medioLlegadaDetalle: string;
    campana: string;
    clienteOtorgadoMyv: boolean;
    fechaIngresoEmpresa: string | null;
    fechaSolicitudReserva: string | null;
    fechaReservaInmobiliaria: string | null;
  }[];
}

function Bars({ items, total }: { items: { label: string; value: number }[]; total: number }) {
  if (items.length === 0) return <p className="text-sm text-slate-400">Sin datos.</p>;
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.label} className="text-sm">
          <div className="flex justify-between text-slate-700">
            <span>{it.label}</span>
            <span className="tabular-nums text-slate-500">{it.value} · {Math.round((it.value / Math.max(total, 1)) * 100)}%</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full mt-1">
            <div className="h-2 rounded-full bg-sky-600" style={{ width: `${(it.value / Math.max(total, 1)) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function MarketingPage() {
  const [data, setData] = useState<Data | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const qs = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();

  useEffect(() => {
    api<Data>(`/api/marketing${qs ? `?${qs}` : ""}`).then(setData).catch((e) => setError(e.message));
  }, [qs]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Origen de clientes cerrados"
        subtitle="Clientes con la reserva registrada en la inmobiliaria: de dónde llegaron, campaña y fechas."
        actions={<LinkBtn href={`/api/marketing?format=csv${qs ? `&${qs}` : ""}`} variant="primary">Exportar a Excel</LinkBtn>}
      />
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-slate-500">Desde<input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs text-slate-500">Hasta<input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {error && <Alert>{error}</Alert>}
      {!data ? <Spinner /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card><p className="text-xs text-slate-500">Clientes cerrados</p><p className="text-2xl font-semibold text-slate-800 tabular-nums">{data.total}</p></Card>
            <Card><p className="text-xs text-slate-500">Otorgados por M&amp;V</p><p className="text-2xl font-semibold text-slate-800 tabular-nums">{data.otorgadosMyv}</p></Card>
            <Card><p className="text-xs text-slate-500">Medio principal</p><p className="text-2xl font-semibold text-slate-800">{data.porMedio[0]?.label ?? "—"}</p></Card>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Por medio de llegada"><Bars items={data.porMedio} total={data.total} /></Card>
            <Card title="Por campaña"><Bars items={data.porCampana} total={data.total} /></Card>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3">Proyecto</th>
                  <th className="px-3 py-3">Medio de llegada</th>
                  <th className="px-3 py-3">Campaña</th>
                  <th className="px-3 py-3">Ingreso a la empresa</th>
                  <th className="px-3 py-3">Solicitud reserva</th>
                  <th className="px-3 py-3">Reserva inmobiliaria</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">{r.cliente}<p className="text-xs text-slate-400">{r.ejecutivo}</p></td>
                    <td className="px-3 py-2">{r.proyecto} {r.unidad}<p className="text-xs text-slate-400">{r.inmobiliaria}</p></td>
                    <td className="px-3 py-2">{r.medioLlegada}<p className="text-xs text-slate-400">{[r.medioLlegadaDetalle, r.clienteOtorgadoMyv ? "Otorgado por M&V" : ""].filter(Boolean).join(" · ")}</p></td>
                    <td className="px-3 py-2">{r.campana || "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.fechaIngresoEmpresa)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.fechaSolicitudReserva)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(r.fechaReservaInmobiliaria)}</td>
                  </tr>
                ))}
                {data.rows.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-slate-400 py-8">Sin clientes cerrados en el periodo.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
